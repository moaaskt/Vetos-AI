import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Clinic, Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomInt, randomUUID } from 'crypto';
import { Readable } from 'stream';
import { BillingService } from '../billing/billing.service';
import {
  assertValidImage,
  contentTypeForKey,
  isKeyWithinPrefix,
  MAX_IMAGE_BYTES,
  UploadedImageFile,
} from '../common/image-upload';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import {
  OpeningHoursDto,
  UpdateClinicProfileDto,
} from './dto/update-clinic-profile.dto';
import {
  DATE_FORMATS,
  ReminderPreferencesDto,
  UpdatePreferencesDto,
} from './dto/update-preferences.dto';
import { InviteTeamMemberDto, UpdateTeamMemberDto } from './dto/team.dto';

/**
 * Configurações da clínica (Perfil / Equipe / Preferências).
 *
 * Decisões registradas:
 * - Os campos vivem na própria Clinic (sem tabela ClinicSettings): é uma
 *   relação 1:1 simples, evita join e a migração é só ADD COLUMN.
 * - Tudo é escopado pela clínica do token (user.clinicId). Nenhum método
 *   aceita clinicId do cliente.
 * - Leitura: ADMIN, STAFF e SUPERADMIN impersonando (com clinicId no token).
 *   Escrita: ADMIN e SUPERADMIN impersonando. SUPERADMIN sem clinicId no
 *   token é bloqueado aqui (não há clínica em escopo) — a impersonação já
 *   é auditada em ImpersonationLog.
 * - Logo/foto são servidas por stream autenticado (blob no frontend),
 *   sem URL pública/assinada: o storage é local e o isolamento é por clínica.
 */

export type DayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export interface DayHours {
  open: boolean;
  opensAt: string;
  closesAt: string;
}

export type OpeningHours = Record<DayKey, DayHours>;

export interface ReminderPreferences {
  enabled: boolean;
  channels: Array<'EMAIL' | 'WHATSAPP'>;
  appointmentReminderHours: number[];
  vaccineAdvanceDays: number;
}

const DAY_KEYS: DayKey[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

/** Padrão coerente com a tela: seg–sex 08–18, sáb 08–12, dom fechado. */
export function defaultOpeningHours(): OpeningHours {
  const weekday: DayHours = { open: true, opensAt: '08:00', closesAt: '18:00' };
  return {
    monday: { ...weekday },
    tuesday: { ...weekday },
    wednesday: { ...weekday },
    thursday: { ...weekday },
    friday: { ...weekday },
    saturday: { open: true, opensAt: '08:00', closesAt: '12:00' },
    sunday: { open: false, opensAt: '08:00', closesAt: '12:00' },
  };
}

/**
 * Padrão coerente com o motor atual de notificações: lembrete de consulta
 * 24h e 2h antes (APPOINTMENT_REMINDER_24H/2H) e vacina com 7 dias de
 * antecedência (janela D-7/D-1/D0 do scheduler). As preferências são
 * persistidas/expostas aqui; o motor continua com os marcos atuais até
 * ser ligado a elas (sem mudança de comportamento nesta entrega).
 */
export function defaultReminderPreferences(): ReminderPreferences {
  return {
    enabled: true,
    channels: ['EMAIL', 'WHATSAPP'],
    appointmentReminderHours: [24, 2],
    vaccineAdvanceDays: 7,
  };
}

const TEAM_MEMBER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  mustChangePassword: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly billingService: BillingService,
  ) {}

  // ─── Perfil da clínica ───────────────────────────────────────────────────

  async getProfile(clinicId: string) {
    const clinic = await this.requireClinic(clinicId);
    return this.toProfile(clinic);
  }

  async updateProfile(clinicId: string, dto: UpdateClinicProfileDto) {
    await this.requireClinic(clinicId);
    const data: Prisma.ClinicUpdateInput = {};

    if (dto.name !== undefined) {
      const name = dto.name?.trim();
      if (!name) {
        throw new BadRequestException(
          'O nome da clínica não pode ficar vazio.',
        );
      }
      data.name = name;
    }
    if (dto.email !== undefined) {
      data.email = dto.email ? dto.email.trim().toLowerCase() : null;
    }
    if (dto.phone !== undefined) data.phone = this.cleanOrNull(dto.phone);
    if (dto.website !== undefined) {
      data.website = dto.website ? this.normalizeWebsite(dto.website) : null;
    }
    if (dto.postalCode !== undefined) {
      data.postalCode = dto.postalCode
        ? this.normalizePostalCode(dto.postalCode)
        : null;
    }
    if (dto.street !== undefined) data.street = this.cleanOrNull(dto.street);
    if (dto.number !== undefined) data.number = this.cleanOrNull(dto.number);
    if (dto.complement !== undefined) {
      data.complement = this.cleanOrNull(dto.complement);
    }
    if (dto.neighborhood !== undefined) {
      data.neighborhood = this.cleanOrNull(dto.neighborhood);
    }
    if (dto.city !== undefined) data.city = this.cleanOrNull(dto.city);
    if (dto.state !== undefined) {
      data.state = dto.state ? this.normalizeState(dto.state) : null;
    }
    if (dto.openingHours !== undefined) {
      data.openingHours =
        dto.openingHours === null
          ? Prisma.DbNull
          : (this.validateOpeningHours(
              dto.openingHours,
            ) as unknown as Prisma.InputJsonValue);
    }

    // Endereço legado (linha única usada em documentos): se o cliente
    // mandou `address`, respeita; senão, recompõe a partir do estruturado
    // quando algum campo estruturado mudou, para não dessincronizar.
    if (dto.address !== undefined) {
      data.address = this.cleanOrNull(dto.address);
    } else if (
      dto.street !== undefined ||
      dto.number !== undefined ||
      dto.complement !== undefined ||
      dto.neighborhood !== undefined ||
      dto.city !== undefined ||
      dto.state !== undefined ||
      dto.postalCode !== undefined
    ) {
      const current = await this.requireClinic(clinicId);
      data.address = this.composeAddress({
        street: this.pick(dto.street, current.street),
        number: this.pick(dto.number, current.number),
        complement: this.pick(dto.complement, current.complement),
        neighborhood: this.pick(dto.neighborhood, current.neighborhood),
        city: this.pick(dto.city, current.city),
        state:
          dto.state !== undefined
            ? dto.state
              ? this.normalizeState(dto.state)
              : null
            : current.state,
        postalCode:
          dto.postalCode !== undefined
            ? dto.postalCode
              ? this.normalizePostalCode(dto.postalCode)
              : null
            : current.postalCode,
      });
    }

    const updated = await this.prisma.clinic.update({
      where: { id: clinicId },
      data,
    });
    return this.toProfile(updated);
  }

  // ─── Logo da clínica ─────────────────────────────────────────────────────

  async uploadLogo(clinicId: string, file: UploadedImageFile) {
    const clinic = await this.requireClinic(clinicId);
    const { extension } = assertValidImage(file, MAX_IMAGE_BYTES);
    const prefix = this.logoPrefix(clinicId);
    const key = `${prefix}logo-${randomUUID()}.${extension}`;

    await this.storageService.save(key, file.buffer);
    let updated: Clinic;
    try {
      updated = await this.prisma.clinic.update({
        where: { id: clinicId },
        data: { logoKey: key },
      });
    } catch (error) {
      // Não deixa arquivo órfão se o banco falhar.
      await this.storageService.delete(key).catch(() => undefined);
      throw error;
    }
    await this.deleteStoredImage(clinic.logoKey, prefix);
    return this.toProfile(updated);
  }

  async getLogoStream(
    clinicId: string,
  ): Promise<{ stream: Readable; contentType: string; etag: string }> {
    const clinic = await this.requireClinic(clinicId);
    const key = clinic.logoKey;
    if (!isKeyWithinPrefix(key, this.logoPrefix(clinicId))) {
      throw new NotFoundException('A clínica ainda não tem logo.');
    }
    const stream = await this.storageService.getFileStream(key);
    return {
      stream,
      contentType: contentTypeForKey(key),
      etag: `"${key.split('/').pop()}"`,
    };
  }

  async deleteLogo(clinicId: string) {
    const clinic = await this.requireClinic(clinicId);
    if (clinic.logoKey) {
      const updated = await this.prisma.clinic.update({
        where: { id: clinicId },
        data: { logoKey: null },
      });
      await this.deleteStoredImage(clinic.logoKey, this.logoPrefix(clinicId));
      return this.toProfile(updated);
    }
    return this.toProfile(clinic);
  }

  // ─── Equipe ──────────────────────────────────────────────────────────────

  async listTeam(clinicId: string) {
    await this.requireClinic(clinicId);
    return this.prisma.user.findMany({
      where: { clinicId },
      select: TEAM_MEMBER_SELECT,
      orderBy: { createdAt: 'asc' },
    });
  }

  async inviteMember(clinicId: string, dto: InviteTeamMemberDto) {
    await this.requireClinic(clinicId);
    const email = dto.email.trim().toLowerCase();
    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException('Informe o nome do membro da equipe.');
    }
    if (dto.role !== Role.ADMIN && dto.role !== Role.STAFF) {
      throw new BadRequestException('Papel inválido. Use ADMIN ou STAFF.');
    }

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException(
        'Já existe um usuário com este e-mail. Use outro e-mail para o convite.',
      );
    }

    // Limite de assentos do plano (conta apenas usuários ativos).
    await this.billingService.assertCanAddStaff(clinicId);

    const temporaryPassword = this.generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);
    try {
      const user = await this.prisma.user.create({
        data: {
          name,
          email,
          password: passwordHash,
          role: dto.role,
          clinicId,
          isActive: true,
          mustChangePassword: true,
        },
        select: TEAM_MEMBER_SELECT,
      });
      // A senha temporária é devolvida UMA vez e nunca é logada/persistida
      // em claro — só o hash bcrypt fica no banco.
      return { user, member: user, temporaryPassword };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Já existe um usuário com este e-mail. Use outro e-mail para o convite.',
        );
      }
      throw error;
    }
  }

  async updateMember(
    clinicId: string,
    actorUserId: string,
    memberId: string,
    dto: UpdateTeamMemberDto,
  ) {
    const target = await this.requireTeamMember(clinicId, memberId);
    const data: Prisma.UserUpdateInput = {};

    if (dto.name !== undefined) {
      const name = dto.name?.trim();
      if (!name) {
        throw new BadRequestException('O nome não pode ficar vazio.');
      }
      data.name = name;
    }

    const demoting =
      dto.role !== undefined &&
      dto.role !== target.role &&
      dto.role === Role.STAFF;
    const deactivating = dto.isActive === false && target.isActive;

    if (dto.role !== undefined) {
      if (dto.role !== Role.ADMIN && dto.role !== Role.STAFF) {
        throw new BadRequestException('Papel inválido. Use ADMIN ou STAFF.');
      }
      data.role = dto.role;
    }
    if (dto.isActive !== undefined) {
      data.isActive = dto.isActive;
    }

    if (actorUserId === target.id && deactivating) {
      throw new ForbiddenException(
        'Você não pode desativar a própria conta. Peça para outro administrador fazer isso.',
      );
    }

    // Nunca deixar a clínica sem administrador ativo.
    if (
      target.role === Role.ADMIN &&
      target.isActive &&
      (demoting || deactivating)
    ) {
      const activeAdmins = await this.prisma.user.count({
        where: { clinicId, role: Role.ADMIN, isActive: true },
      });
      if (activeAdmins <= 1) {
        throw new ForbiddenException(
          'A clínica precisa de pelo menos um administrador ativo. Promova outra pessoa a ADMIN antes de rebaixar ou desativar o último administrador.',
        );
      }
    }

    return this.prisma.user.update({
      where: { id: target.id },
      data,
      select: TEAM_MEMBER_SELECT,
    });
  }

  async resetMemberPassword(clinicId: string, memberId: string) {
    const target = await this.requireTeamMember(clinicId, memberId);
    const temporaryPassword = this.generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);
    const user = await this.prisma.user.update({
      where: { id: target.id },
      data: { password: passwordHash, mustChangePassword: true },
      select: TEAM_MEMBER_SELECT,
    });
    return { user, member: user, temporaryPassword };
  }

  // ─── Preferências ────────────────────────────────────────────────────────

  async getPreferences(clinicId: string) {
    const clinic = await this.requireClinic(clinicId);
    return this.toPreferences(clinic);
  }

  async updatePreferences(clinicId: string, dto: UpdatePreferencesDto) {
    const clinic = await this.requireClinic(clinicId);
    const data: Prisma.ClinicUpdateInput = {};

    if (dto.timezone !== undefined) {
      data.timezone = this.validateTimezone(dto.timezone);
    }
    if (dto.dateFormat !== undefined) {
      if (!DATE_FORMATS.includes(dto.dateFormat)) {
        throw new BadRequestException(
          'Formato de data inválido. Use DD/MM/YYYY, MM/DD/YYYY ou YYYY-MM-DD.',
        );
      }
      data.dateFormat = dto.dateFormat;
    }
    if (dto.reminderPreferences !== undefined) {
      const current = this.normalizeReminderPreferences(
        clinic.reminderPreferences,
      );
      data.reminderPreferences = this.mergeReminderPreferences(
        current,
        dto.reminderPreferences,
      ) as unknown as Prisma.InputJsonValue;
    }

    const updated = await this.prisma.clinic.update({
      where: { id: clinicId },
      data,
    });
    return this.toPreferences(updated);
  }

  // ─── Internos ────────────────────────────────────────────────────────────

  private async requireClinic(clinicId: string): Promise<Clinic> {
    if (!clinicId) {
      throw new ForbiddenException(
        'Sua sessão não está vinculada a uma clínica. Entre com uma conta da clínica ou acesse a clínica pelo painel do super admin.',
      );
    }
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
    });
    if (!clinic) {
      throw new NotFoundException('Clínica não encontrada.');
    }
    return clinic;
  }

  private async requireTeamMember(clinicId: string, memberId: string) {
    const member = await this.prisma.user.findFirst({
      where: { id: memberId, clinicId },
    });
    if (!member) {
      throw new NotFoundException(
        'Membro da equipe não encontrado nesta clínica.',
      );
    }
    if (member.role === Role.SUPERADMIN) {
      throw new ForbiddenException(
        'Contas de super admin não podem ser alteradas pela tela de Equipe.',
      );
    }
    return member;
  }

  private logoPrefix(clinicId: string): string {
    return `clinics/${clinicId}/branding/`;
  }

  private async deleteStoredImage(
    key: string | null,
    prefix: string,
  ): Promise<void> {
    if (isKeyWithinPrefix(key, prefix)) {
      await this.storageService.delete(key).catch(() => undefined);
    }
  }

  private toProfile(clinic: Clinic) {
    return {
      id: clinic.id,
      name: clinic.name,
      email: clinic.email,
      phone: clinic.phone,
      website: clinic.website,
      address: clinic.address,
      postalCode: clinic.postalCode,
      street: clinic.street,
      number: clinic.number,
      complement: clinic.complement,
      neighborhood: clinic.neighborhood,
      city: clinic.city,
      state: clinic.state,
      openingHours: this.normalizeOpeningHours(clinic.openingHours),
      logoKey: clinic.logoKey,
      hasLogo: Boolean(clinic.logoKey),
      timezone: clinic.timezone,
      dateFormat: clinic.dateFormat,
      reminderPreferences: this.normalizeReminderPreferences(
        clinic.reminderPreferences,
      ),
      createdAt: clinic.createdAt,
      updatedAt: clinic.updatedAt,
    };
  }

  private toPreferences(clinic: Clinic) {
    return {
      timezone: clinic.timezone,
      dateFormat: clinic.dateFormat,
      reminderPreferences: this.normalizeReminderPreferences(
        clinic.reminderPreferences,
      ),
    };
  }

  private cleanOrNull(value: string | null | undefined): string | null {
    if (value === null || value === undefined) return null;
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }

  private pick(
    incoming: string | null | undefined,
    current: string | null,
  ): string | null {
    return incoming !== undefined ? this.cleanOrNull(incoming) : current;
  }

  private normalizeWebsite(raw: string): string {
    const trimmed = raw.trim();
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    let url: URL;
    try {
      url = new URL(withProtocol);
    } catch {
      throw new BadRequestException(
        'Site inválido. Confira o endereço informado.',
      );
    }
    if (!url.hostname.includes('.')) {
      throw new BadRequestException(
        'Site inválido. Confira o endereço informado.',
      );
    }
    return url.toString().replace(/\/$/, '');
  }

  private normalizePostalCode(raw: string): string {
    const digits = raw.replace(/\D/g, '');
    if (digits.length !== 8) {
      throw new BadRequestException(
        'CEP inválido. Informe os 8 dígitos do CEP.',
      );
    }
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }

  private normalizeState(raw: string): string {
    const state = raw.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(state)) {
      throw new BadRequestException(
        'UF inválida. Informe a sigla do estado (ex.: SP).',
      );
    }
    return state;
  }

  private composeAddress(parts: {
    street: string | null;
    number: string | null;
    complement: string | null;
    neighborhood: string | null;
    city: string | null;
    state: string | null;
    postalCode: string | null;
  }): string | null {
    const line1 = [parts.street, parts.number].filter(Boolean).join(', ');
    const segments = [
      line1 || null,
      parts.complement,
      parts.neighborhood,
      [parts.city, parts.state].filter(Boolean).join('/') || null,
      parts.postalCode ? `CEP ${parts.postalCode}` : null,
    ].filter(Boolean);
    return segments.length ? segments.join(' - ') : null;
  }

  /** Valida e completa os 7 dias; dia aberto exige abre < fecha. */
  validateOpeningHours(dto: OpeningHoursDto): OpeningHours {
    const result = defaultOpeningHours();
    for (const day of DAY_KEYS) {
      const value = dto[day];
      if (value === undefined) continue;
      if (typeof value.open !== 'boolean') {
        throw new BadRequestException(
          'Horários inválidos: informe se a clínica abre em cada dia.',
        );
      }
      const opensAt = value.opensAt ?? result[day].opensAt;
      const closesAt = value.closesAt ?? result[day].closesAt;
      const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
      if (!timePattern.test(opensAt) || !timePattern.test(closesAt)) {
        throw new BadRequestException(
          'Horários inválidos: use o formato HH:mm (ex.: 08:00).',
        );
      }
      if (value.open && opensAt >= closesAt) {
        throw new BadRequestException(
          'Horários inválidos: o horário de abertura precisa ser antes do fechamento.',
        );
      }
      result[day] = { open: value.open, opensAt, closesAt };
    }
    return result;
  }

  private normalizeOpeningHours(raw: unknown): OpeningHours {
    const result = defaultOpeningHours();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
    const source = raw as Record<string, unknown>;
    for (const day of DAY_KEYS) {
      const value = source[day] as Partial<DayHours> | undefined;
      if (!value || typeof value !== 'object') continue;
      result[day] = {
        open: typeof value.open === 'boolean' ? value.open : result[day].open,
        opensAt:
          typeof value.opensAt === 'string'
            ? value.opensAt
            : result[day].opensAt,
        closesAt:
          typeof value.closesAt === 'string'
            ? value.closesAt
            : result[day].closesAt,
      };
    }
    return result;
  }

  validateTimezone(timezone: string): string {
    const value = timezone?.trim();
    if (!value) {
      throw new BadRequestException('Informe o fuso horário da clínica.');
    }
    const supported =
      typeof Intl.supportedValuesOf === 'function'
        ? Intl.supportedValuesOf('timeZone')
        : null;
    if (supported && !supported.includes(value) && value !== 'UTC') {
      throw new BadRequestException(
        'Fuso horário inválido. Use um fuso IANA (ex.: America/Sao_Paulo).',
      );
    }
    try {
      new Intl.DateTimeFormat('pt-BR', { timeZone: value });
    } catch {
      throw new BadRequestException(
        'Fuso horário inválido. Use um fuso IANA (ex.: America/Sao_Paulo).',
      );
    }
    return value;
  }

  normalizeReminderPreferences(raw: unknown): ReminderPreferences {
    const defaults = defaultReminderPreferences();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaults;
    const source = raw as Record<string, unknown>;
    try {
      return this.mergeReminderPreferences(
        defaults,
        source as ReminderPreferencesDto,
      );
    } catch {
      // Valor antigo/adulterado no banco não pode derrubar a leitura.
      return defaults;
    }
  }

  mergeReminderPreferences(
    current: ReminderPreferences,
    patch: ReminderPreferencesDto,
  ): ReminderPreferences {
    const result: ReminderPreferences = {
      enabled: current.enabled,
      channels: [...current.channels],
      appointmentReminderHours: [...current.appointmentReminderHours],
      vaccineAdvanceDays: current.vaccineAdvanceDays,
    };

    const enabled = patch.enabled ?? patch.remindersEnabled;
    if (enabled !== undefined) {
      if (typeof enabled !== 'boolean') {
        throw new BadRequestException(
          'Preferência de lembretes inválida (enabled).',
        );
      }
      result.enabled = enabled;
    }

    if (patch.channels !== undefined) {
      result.channels = this.validateChannels(patch.channels);
    }
    if (
      patch.emailEnabled !== undefined ||
      patch.whatsappEnabled !== undefined
    ) {
      const channels = new Set(result.channels);
      if (patch.emailEnabled !== undefined) {
        if (typeof patch.emailEnabled !== 'boolean') {
          throw new BadRequestException(
            'Preferência de lembretes inválida (emailEnabled).',
          );
        }
        if (patch.emailEnabled) channels.add('EMAIL');
        else channels.delete('EMAIL');
      }
      if (patch.whatsappEnabled !== undefined) {
        if (typeof patch.whatsappEnabled !== 'boolean') {
          throw new BadRequestException(
            'Preferência de lembretes inválida (whatsappEnabled).',
          );
        }
        if (patch.whatsappEnabled) channels.add('WHATSAPP');
        else channels.delete('WHATSAPP');
      }
      result.channels = (['EMAIL', 'WHATSAPP'] as const).filter((c) =>
        channels.has(c),
      );
    }

    const hours =
      patch.appointmentReminderHours ?? patch.appointmentAdvanceHours;
    if (hours !== undefined) {
      result.appointmentReminderHours = this.validateAdvanceList(
        hours,
        0,
        720,
        'antecedência do lembrete de consulta (em horas)',
      );
    }

    const vaccineDays = patch.vaccineAdvanceDays ?? patch.vaccineReminderDays;
    if (vaccineDays !== undefined) {
      const list = this.validateAdvanceList(
        vaccineDays,
        0,
        365,
        'antecedência do lembrete de vacina (em dias)',
      );
      result.vaccineAdvanceDays = list[0];
    }

    return result;
  }

  private validateChannels(raw: unknown): Array<'EMAIL' | 'WHATSAPP'> {
    if (!Array.isArray(raw)) {
      throw new BadRequestException(
        'Canais de lembrete inválidos. Use EMAIL e/ou WHATSAPP.',
      );
    }
    const channels = new Set<'EMAIL' | 'WHATSAPP'>();
    for (const item of raw) {
      const channel = String(item).toUpperCase();
      if (channel !== 'EMAIL' && channel !== 'WHATSAPP') {
        throw new BadRequestException(
          'Canais de lembrete inválidos. Use EMAIL e/ou WHATSAPP.',
        );
      }
      channels.add(channel);
    }
    return (['EMAIL', 'WHATSAPP'] as const).filter((c) => channels.has(c));
  }

  private validateAdvanceList(
    raw: number | number[],
    min: number,
    max: number,
    label: string,
  ): number[] {
    const list = Array.isArray(raw) ? raw : [raw];
    if (list.length === 0 || list.length > 5) {
      throw new BadRequestException(`Informe de 1 a 5 valores de ${label}.`);
    }
    for (const value of list) {
      if (!Number.isInteger(value) || value < min || value > max) {
        throw new BadRequestException(
          `Valor inválido para ${label}: use números inteiros entre ${min} e ${max}.`,
        );
      }
    }
    return [...new Set(list)].sort((a, b) => b - a);
  }

  /** Senha temporária forte (16 chars, sem caracteres ambíguos). */
  generateTemporaryPassword(): string {
    const groups = [
      'ABCDEFGHJKLMNPQRSTUVWXYZ',
      'abcdefghijkmnpqrstuvwxyz',
      '23456789',
      '!@#$%&*?',
    ];
    const all = groups.join('');
    const chars: string[] = groups.map(
      (group) => group[randomInt(group.length)],
    );
    while (chars.length < 16) {
      chars.push(all[randomInt(all.length)]);
    }
    // Fisher–Yates com crypto para não deixar as classes em posição fixa.
    for (let i = chars.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
  }
}
