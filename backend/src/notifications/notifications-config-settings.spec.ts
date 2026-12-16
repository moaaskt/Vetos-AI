import { BadRequestException } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';

describe('NotificationsController — config/logs (configurações)', () => {
  const prisma: any = {
    notificationConfig: {
      findUnique: jest.fn(),
      create: jest.fn(),
      upsert: jest.fn(),
    },
    notificationLog: { findMany: jest.fn(), count: jest.fn() },
  };
  let controller: NotificationsController;
  const user = { clinicId: 'clinic-1', role: 'ADMIN' };

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new NotificationsController(
      prisma,
      {} as any,
      {} as any,
      { encrypt: jest.fn((v: string) => `enc:${v}`) } as any,
      {} as any,
    );
  });

  it('getConfig nunca vaza segredos (SMTP/Meta/Groq), só flags has*', async () => {
    prisma.notificationConfig.findUnique.mockResolvedValue({
      id: 'cfg-1',
      clinicId: 'clinic-1',
      emailEnabled: true,
      smtpPasswordEncrypted: 'segredo-smtp',
      metaAccessTokenEncrypted: 'segredo-meta',
      groqApiKeyEncrypted: 'segredo-groq',
      metaPhoneNumberId: '123',
    });
    const result: any = await controller.getConfig(user);
    expect(result.smtpPasswordEncrypted).toBeUndefined();
    expect(result.metaAccessTokenEncrypted).toBeUndefined();
    expect(result.groqApiKeyEncrypted).toBeUndefined();
    expect(result.hasSmtpPassword).toBe(true);
    expect(result.hasMetaAccessToken).toBe(true);
    expect(result.hasGroqApiKey).toBe(true);
    expect(JSON.stringify(result)).not.toContain('segredo');
  });

  it('logs valida enums e limita paginação', async () => {
    await expect(controller.getLogs(user, 1, 10, 'INVALIDO')).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      controller.getLogs(user, 1, 10, undefined, 'SMS'),
    ).rejects.toThrow(BadRequestException);

    prisma.notificationLog.findMany.mockResolvedValue([]);
    prisma.notificationLog.count.mockResolvedValue(0);
    const result = await controller.getLogs(user, -3, 99999);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(100);
    const args = prisma.notificationLog.findMany.mock.calls[0][0];
    expect(args.where.clinicId).toBe('clinic-1');
    expect(args.take).toBe(100);
    expect(args.skip).toBe(0);
  });
});
