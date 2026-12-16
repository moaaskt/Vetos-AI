import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { Readable } from 'stream';
import { SettingsService } from './settings.service';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(32),
]);

function clinicFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: 'clinic-1',
    name: 'Clínica Alfa',
    address: null,
    phone: null,
    email: null,
    website: null,
    logoKey: null,
    postalCode: null,
    street: null,
    number: null,
    complement: null,
    neighborhood: null,
    city: null,
    state: null,
    openingHours: null,
    timezone: 'America/Sao_Paulo',
    dateFormat: 'DD/MM/YYYY',
    reminderPreferences: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('SettingsService', () => {
  let service: SettingsService;
  const prisma = {
    clinic: { findUnique: jest.fn(), update: jest.fn() },
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
  };
  const storage = {
    save: jest.fn(),
    delete: jest.fn(),
    getFileStream: jest.fn(),
    exists: jest.fn(),
  };
  const billing = { assertCanAddStaff: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    storage.save.mockResolvedValue('key');
    storage.delete.mockResolvedValue(undefined);
    billing.assertCanAddStaff.mockResolvedValue(undefined);
    service = new SettingsService(
      prisma as any,
      storage as any,
      billing as any,
    );
  });

  describe('perfil', () => {
    it('devolve perfil com horários/lembretes padrão e hasLogo=false', async () => {
      prisma.clinic.findUnique.mockResolvedValue(clinicFixture());
      const profile = await service.getProfile('clinic-1');
      expect(profile.hasLogo).toBe(false);
      expect(profile.openingHours.monday).toEqual({
        open: true,
        opensAt: '08:00',
        closesAt: '18:00',
      });
      expect(profile.openingHours.sunday.open).toBe(false);
      expect(profile.reminderPreferences.appointmentReminderHours).toEqual([
        24, 2,
      ]);
    });

    it('bloqueia sessão sem clínica (SUPERADMIN sem impersonar)', async () => {
      await expect(service.getProfile('')).rejects.toThrow(ForbiddenException);
      await expect(service.getProfile(null as any)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('normaliza site/CEP/UF e recompõe o endereço legado', async () => {
      prisma.clinic.findUnique.mockResolvedValue(clinicFixture());
      prisma.clinic.update.mockImplementation(({ data }: any) =>
        Promise.resolve(clinicFixture(data)),
      );
      const profile = await service.updateProfile('clinic-1', {
        website: 'www.alfa.com.br',
        postalCode: '01310100',
        street: 'Av. Paulista',
        number: '1000',
        city: 'São Paulo',
        state: 'sp',
      } as any);
      const data = prisma.clinic.update.mock.calls[0][0].data;
      expect(data.website).toBe('https://www.alfa.com.br');
      expect(data.postalCode).toBe('01310-100');
      expect(data.state).toBe('SP');
      expect(data.address).toContain('Av. Paulista, 1000');
      expect(data.address).toContain('São Paulo/SP');
      expect(profile.website).toBe('https://www.alfa.com.br');
    });

    it('rejeita CEP, UF, site e horários inválidos', async () => {
      prisma.clinic.findUnique.mockResolvedValue(clinicFixture());
      await expect(
        service.updateProfile('clinic-1', { postalCode: '123' } as any),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.updateProfile('clinic-1', { state: 'SPP' } as any),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.updateProfile('clinic-1', { website: 'sem-dominio' } as any),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.updateProfile('clinic-1', {
          openingHours: {
            monday: { open: true, opensAt: '18:00', closesAt: '08:00' },
          },
        } as any),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.updateProfile('clinic-1', {
          openingHours: {
            monday: { open: true, opensAt: '25:00', closesAt: '26:00' },
          },
        } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('aceita dia fechado e completa os demais dias', async () => {
      prisma.clinic.findUnique.mockResolvedValue(clinicFixture());
      prisma.clinic.update.mockImplementation(({ data }: any) =>
        Promise.resolve(clinicFixture(data)),
      );
      const profile = await service.updateProfile('clinic-1', {
        openingHours: {
          saturday: { open: false, opensAt: '08:00', closesAt: '12:00' },
        },
      } as any);
      expect(profile.openingHours.saturday.open).toBe(false);
      expect(profile.openingHours.monday.open).toBe(true);
    });
  });

  describe('logo', () => {
    const file = {
      originalname: 'logo.exe',
      mimetype: 'image/png',
      size: PNG.length,
      buffer: PNG,
    };

    it('salva com chave do servidor (extensão do MIME) e apaga a logo anterior', async () => {
      prisma.clinic.findUnique.mockResolvedValue(
        clinicFixture({ logoKey: 'clinics/clinic-1/branding/logo-old.png' }),
      );
      prisma.clinic.update.mockImplementation(({ data }: any) =>
        Promise.resolve(clinicFixture(data)),
      );
      const profile = await service.uploadLogo('clinic-1', file);
      const savedKey = storage.save.mock.calls[0][0];
      expect(savedKey).toMatch(
        /^clinics\/clinic-1\/branding\/logo-[0-9a-f-]+\.png$/,
      );
      expect(storage.delete).toHaveBeenCalledWith(
        'clinics/clinic-1/branding/logo-old.png',
      );
      expect(profile.hasLogo).toBe(true);
    });

    it('rejeita MIME não-imagem, conteúdo disfarçado e arquivo grande', async () => {
      prisma.clinic.findUnique.mockResolvedValue(clinicFixture());
      await expect(
        service.uploadLogo('clinic-1', {
          ...file,
          mimetype: 'application/pdf',
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.uploadLogo('clinic-1', {
          ...file,
          buffer: Buffer.from('%PDF-1.7 conteudo falso......'),
          size: 30,
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.uploadLogo('clinic-1', {
          ...file,
          size: 6 * 1024 * 1024,
          buffer: Buffer.concat([PNG, Buffer.alloc(6 * 1024 * 1024)]),
        }),
      ).rejects.toThrow(BadRequestException);
      expect(storage.save).not.toHaveBeenCalled();
    });

    it('não serve chave fora do prefixo da clínica (path traversal)', async () => {
      prisma.clinic.findUnique.mockResolvedValue(
        clinicFixture({ logoKey: 'clinics/outra/branding/logo.png' }),
      );
      await expect(service.getLogoStream('clinic-1')).rejects.toThrow(
        NotFoundException,
      );
      prisma.clinic.findUnique.mockResolvedValue(
        clinicFixture({ logoKey: '../../etc/passwd' }),
      );
      await expect(service.getLogoStream('clinic-1')).rejects.toThrow(
        NotFoundException,
      );
      expect(storage.getFileStream).not.toHaveBeenCalled();
    });

    it('serve stream com content-type e etag da chave', async () => {
      prisma.clinic.findUnique.mockResolvedValue(
        clinicFixture({ logoKey: 'clinics/clinic-1/branding/logo-abc.webp' }),
      );
      storage.getFileStream.mockResolvedValue(Readable.from([PNG]));
      const result = await service.getLogoStream('clinic-1');
      expect(result.contentType).toBe('image/webp');
      expect(result.etag).toBe('"logo-abc.webp"');
    });
  });

  describe('equipe', () => {
    it('lista só a clínica do token e nunca seleciona password', async () => {
      prisma.clinic.findUnique.mockResolvedValue(clinicFixture());
      prisma.user.findMany.mockResolvedValue([]);
      await service.listTeam('clinic-1');
      const args = prisma.user.findMany.mock.calls[0][0];
      expect(args.where).toEqual({ clinicId: 'clinic-1' });
      expect(args.select.password).toBeUndefined();
    });

    it('convida respeitando assentos, com senha temporária uma vez e hash no banco', async () => {
      prisma.clinic.findUnique.mockResolvedValue(clinicFixture());
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockImplementation(({ data }: any) =>
        Promise.resolve({ id: 'user-2', ...data, password: undefined }),
      );
      const result = await service.inviteMember('clinic-1', {
        name: 'Maria',
        email: ' Maria@Alfa.com ',
        role: 'STAFF',
      });
      expect(billing.assertCanAddStaff).toHaveBeenCalledWith('clinic-1');
      expect(result.temporaryPassword).toHaveLength(16);
      const data = prisma.user.create.mock.calls[0][0].data;
      expect(data.email).toBe('maria@alfa.com');
      expect(data.clinicId).toBe('clinic-1');
      expect(data.mustChangePassword).toBe(true);
      expect(data.password).not.toBe(result.temporaryPassword);
      await expect(
        bcrypt.compare(result.temporaryPassword, data.password),
      ).resolves.toBe(true);
    });

    it('conflito claro se o e-mail já existe em qualquer clínica', async () => {
      prisma.clinic.findUnique.mockResolvedValue(clinicFixture());
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-9',
        clinicId: 'outra-clinica',
      });
      await expect(
        service.inviteMember('clinic-1', {
          name: 'Maria',
          email: 'maria@alfa.com',
          role: 'STAFF',
        }),
      ).rejects.toThrow(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('nunca convida como SUPERADMIN e propaga limite de assentos', async () => {
      prisma.clinic.findUnique.mockResolvedValue(clinicFixture());
      await expect(
        service.inviteMember('clinic-1', {
          name: 'Eve',
          email: 'eve@alfa.com',
          role: 'SUPERADMIN' as any,
        }),
      ).rejects.toThrow(BadRequestException);

      prisma.user.findUnique.mockResolvedValue(null);
      billing.assertCanAddStaff.mockRejectedValue(
        new ForbiddenException('Limite de profissionais'),
      );
      await expect(
        service.inviteMember('clinic-1', {
          name: 'Maria',
          email: 'maria@alfa.com',
          role: 'ADMIN',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('não altera membro de outra clínica (404) nem SUPERADMIN', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      await expect(
        service.updateMember('clinic-1', 'admin-1', 'user-de-outra', {
          isActive: false,
        }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.user.findFirst).toHaveBeenCalledWith({
        where: { id: 'user-de-outra', clinicId: 'clinic-1' },
      });

      prisma.user.findFirst.mockResolvedValue({
        id: 'root',
        role: Role.SUPERADMIN,
        isActive: true,
        clinicId: 'clinic-1',
      });
      await expect(
        service.updateMember('clinic-1', 'admin-1', 'root', {
          role: 'STAFF',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('protege o último ADMIN ativo contra rebaixamento e desativação', async () => {
      prisma.user.findFirst.mockResolvedValue({
        id: 'admin-1',
        role: Role.ADMIN,
        isActive: true,
        clinicId: 'clinic-1',
      });
      prisma.user.count.mockResolvedValue(1);
      await expect(
        service.updateMember('clinic-1', 'outro-admin', 'admin-1', {
          role: 'STAFF',
        }),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.updateMember('clinic-1', 'outro-admin', 'admin-1', {
          isActive: false,
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('bloqueia auto-desativação mesmo havendo outro admin', async () => {
      prisma.user.findFirst.mockResolvedValue({
        id: 'admin-1',
        role: Role.ADMIN,
        isActive: true,
        clinicId: 'clinic-1',
      });
      prisma.user.count.mockResolvedValue(2);
      await expect(
        service.updateMember('clinic-1', 'admin-1', 'admin-1', {
          isActive: false,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('rebaixa admin quando há outro admin ativo e promove staff', async () => {
      prisma.user.findFirst.mockResolvedValue({
        id: 'admin-2',
        role: Role.ADMIN,
        isActive: true,
        clinicId: 'clinic-1',
      });
      prisma.user.count.mockResolvedValue(2);
      prisma.user.update.mockResolvedValue({ id: 'admin-2', role: Role.STAFF });
      await service.updateMember('clinic-1', 'admin-1', 'admin-2', {
        role: 'STAFF',
      });
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { role: Role.STAFF } }),
      );
    });

    it('reset gera nova temporária e força troca no próximo login', async () => {
      prisma.user.findFirst.mockResolvedValue({
        id: 'user-2',
        role: Role.STAFF,
        isActive: true,
        clinicId: 'clinic-1',
      });
      prisma.user.update.mockResolvedValue({ id: 'user-2' });
      const result = await service.resetMemberPassword('clinic-1', 'user-2');
      expect(result.temporaryPassword).toHaveLength(16);
      const data = prisma.user.update.mock.calls[0][0].data;
      expect(data.mustChangePassword).toBe(true);
      expect(data.password).not.toBe(result.temporaryPassword);
    });
  });

  describe('preferências', () => {
    it('valida timezone IANA e formato de data fechado', async () => {
      prisma.clinic.findUnique.mockResolvedValue(clinicFixture());
      await expect(
        service.updatePreferences('clinic-1', { timezone: 'Marte/Olimpo' }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.updatePreferences('clinic-1', {
          dateFormat: 'DD-MM-YYYY' as any,
        }),
      ).rejects.toThrow(BadRequestException);

      prisma.clinic.update.mockImplementation(({ data }: any) =>
        Promise.resolve(clinicFixture(data)),
      );
      const prefs = await service.updatePreferences('clinic-1', {
        timezone: 'America/Manaus',
        dateFormat: 'YYYY-MM-DD',
      });
      expect(prefs.timezone).toBe('America/Manaus');
      expect(prefs.dateFormat).toBe('YYYY-MM-DD');
    });

    it('mescla lembretes aceitando alias do frontend e valida canais/valores', async () => {
      prisma.clinic.findUnique.mockResolvedValue(clinicFixture());
      prisma.clinic.update.mockImplementation(({ data }: any) =>
        Promise.resolve(clinicFixture(data)),
      );
      const prefs = await service.updatePreferences('clinic-1', {
        reminderPreferences: {
          enabled: true,
          channels: ['EMAIL'],
          appointmentAdvanceHours: 48,
          vaccineAdvanceDays: 14,
        },
      });
      expect(prefs.reminderPreferences).toEqual({
        enabled: true,
        channels: ['EMAIL'],
        appointmentReminderHours: [48],
        vaccineAdvanceDays: 14,
      });

      await expect(
        service.updatePreferences('clinic-1', {
          reminderPreferences: { channels: ['SMS'] },
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.updatePreferences('clinic-1', {
          reminderPreferences: { appointmentReminderHours: [-1] },
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.updatePreferences('clinic-1', {
          reminderPreferences: { vaccineAdvanceDays: 9999 },
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
