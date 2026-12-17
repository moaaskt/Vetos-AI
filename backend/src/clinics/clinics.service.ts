import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Readable } from 'stream';
import { contentTypeForKey, isKeyWithinPrefix } from '../common/image-upload';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

/**
 * Gestão de clínicas pelo SUPERADMIN (listagem/detalhe do painel).
 * Expõe nome/logo/contato/equipe (contagens) sem dados sensíveis:
 * nada de usuários individuais, credenciais ou dados clínicos.
 * A clínica do usuário comum é acessada por /settings/profile.
 */
const CLINIC_SUMMARY_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  website: true,
  address: true,
  city: true,
  state: true,
  logoKey: true,
  timezone: true,
  createdAt: true,
  updatedAt: true,
  subscription: {
    select: { plan: { select: { id: true, name: true } } },
  },
  _count: {
    select: { users: true, clients: true, pets: true, appointments: true },
  },
} satisfies Prisma.ClinicSelect;

type ClinicSummary = Prisma.ClinicGetPayload<{
  select: typeof CLINIC_SUMMARY_SELECT;
}>;

const EDITABLE_CLINIC_FIELDS = [
  'name',
  'address',
  'phone',
  'email',
  'website',
  'postalCode',
  'street',
  'number',
  'complement',
  'neighborhood',
  'city',
  'state',
] as const;

@Injectable()
export class ClinicsService {
  constructor(
    private prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  private toSummary(clinic: ClinicSummary, activeTeamCount?: number) {
    const { _count, subscription, ...rest } = clinic;
    return {
      ...rest,
      hasLogo: Boolean(clinic.logoKey),
      plan: subscription?.plan ?? null,
      teamCount: _count.users,
      activeTeamCount: activeTeamCount ?? _count.users,
      clientsCount: _count.clients,
      petsCount: _count.pets,
      appointmentsCount: _count.appointments,
    };
  }

  async create(data: any) {
    const name = typeof data?.name === 'string' ? data.name.trim() : '';
    if (!name) {
      throw new BadRequestException('Informe o nome da clínica.');
    }
    const clinic = await this.prisma.clinic.create({
      data: { ...this.pickEditable(data), name },
      select: CLINIC_SUMMARY_SELECT,
    });
    return this.toSummary(clinic, 0);
  }

  async findAll() {
    const [clinics, activeCounts] = await Promise.all([
      this.prisma.clinic.findMany({
        select: CLINIC_SUMMARY_SELECT,
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.user.groupBy({
        by: ['clinicId'],
        where: { isActive: true, clinicId: { not: null } },
        _count: { _all: true },
      }),
    ]);
    const activeByClinic = new Map(
      activeCounts.map((row) => [row.clinicId, row._count._all]),
    );
    return clinics.map((clinic) =>
      this.toSummary(clinic, activeByClinic.get(clinic.id) ?? 0),
    );
  }

  async findOne(id: string) {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id },
      select: CLINIC_SUMMARY_SELECT,
    });
    if (!clinic) {
      throw new NotFoundException('Clínica não encontrada.');
    }
    const activeTeamCount = await this.prisma.user.count({
      where: { clinicId: id, isActive: true },
    });
    return this.toSummary(clinic, activeTeamCount);
  }

  async update(id: string, data: any) {
    await this.findOne(id);
    const editable = this.pickEditable(data);
    if (editable.name !== undefined && !String(editable.name).trim()) {
      throw new BadRequestException('O nome da clínica não pode ficar vazio.');
    }
    const clinic = await this.prisma.clinic.update({
      where: { id },
      data: editable,
      select: CLINIC_SUMMARY_SELECT,
    });
    const activeTeamCount = await this.prisma.user.count({
      where: { clinicId: id, isActive: true },
    });
    return this.toSummary(clinic, activeTeamCount);
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.clinic.delete({ where: { id } });
  }

  /** Logo de uma clínica para o painel do super admin (stream autenticado). */
  async getLogoStream(
    id: string,
  ): Promise<{ stream: Readable; contentType: string; etag: string }> {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id },
      select: { logoKey: true },
    });
    if (!clinic) {
      throw new NotFoundException('Clínica não encontrada.');
    }
    const key = clinic.logoKey;
    if (!isKeyWithinPrefix(key, `clinics/${id}/branding/`)) {
      throw new NotFoundException('A clínica ainda não tem logo.');
    }
    const stream = await this.storageService.getFileStream(key);
    return {
      stream,
      contentType: contentTypeForKey(key),
      etag: `"${key.split('/').pop()}"`,
    };
  }

  private pickEditable(data: any): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const field of EDITABLE_CLINIC_FIELDS) {
      if (data && data[field] !== undefined) {
        result[field] = data[field];
      }
    }
    return result;
  }
}
