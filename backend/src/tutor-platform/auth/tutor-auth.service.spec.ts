import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import * as crypto from 'crypto';
import { TutorAuthService } from './tutor-auth.service';

const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');

describe('TutorAuthService', () => {
  let service: TutorAuthService;
  let prisma: any;
  let notifications: any;
  let jwt: any;

  beforeEach(() => {
    prisma = {
      client: {
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn().mockResolvedValue({}),
      },
      tutorIdentity: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      tutorPortalToken: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn(),
      },
      tutorSession: {
        create: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    notifications = { enqueueNotification: jest.fn().mockResolvedValue(undefined) };
    jwt = { signAsync: jest.fn().mockResolvedValue('access-token') };
    service = new TutorAuthService(prisma, notifications, jwt);
  });

  describe('requestMagicLink', () => {
    it('responde genérico e não envia e-mail para e-mail não cadastrado (anti-enumeração)', async () => {
      const result = await service.requestMagicLink('ninguem@exemplo.com');
      expect(result.success).toBe(true);
      expect(notifications.enqueueNotification).not.toHaveBeenCalled();
      expect(prisma.tutorPortalToken.create).not.toHaveBeenCalled();
    });

    it('busca e-mail sem diferenciar caixa (cadastro com caixa mista)', async () => {
      await service.requestMagicLink('  Tutor@Exemplo.COM ');
      expect(prisma.client.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { email: { equals: 'tutor@exemplo.com', mode: 'insensitive' } },
              { emailAlt: { equals: 'tutor@exemplo.com', mode: 'insensitive' } },
            ],
          },
        }),
      );
    });

    it('invalida links anteriores, escapa HTML do nome e guarda só o hash do token', async () => {
      prisma.client.findMany.mockResolvedValue([
        { id: 'client-1', name: '<script>alert(1)</script>', clinicId: 'clinic-1', tutorIdentityId: null },
      ]);
      prisma.tutorIdentity.create.mockResolvedValue({
        id: 'identity-1',
        publicId: 'ttr_abc',
        name: '<script>alert(1)</script>',
        primaryEmail: 'tutor@exemplo.com',
      });

      await service.requestMagicLink('tutor@exemplo.com');

      expect(prisma.tutorPortalToken.updateMany).toHaveBeenCalledWith({
        where: { tutorIdentityId: 'identity-1', usedAt: null },
        data: { usedAt: expect.any(Date) },
      });
      const created = prisma.tutorPortalToken.create.mock.calls[0][0].data;
      expect(created.tokenHash).toMatch(/^[a-f0-9]{64}$/);
      const email = notifications.enqueueNotification.mock.calls[0][0];
      expect(email.htmlBody).not.toContain('<script>alert(1)</script>');
      expect(email.htmlBody).toContain('&lt;script&gt;');
      // O token em claro do link corresponde ao hash persistido.
      const plain = email.body.match(/token=([a-f0-9]{64})/)[1];
      expect(sha256(plain)).toBe(created.tokenHash);
    });

    it('rejeita entrada não-string/vazia sem consultar o banco', async () => {
      await expect(service.requestMagicLink(undefined as any)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.requestMagicLink('   ')).rejects.toThrow(BadRequestException);
      expect(prisma.client.findMany).not.toHaveBeenCalled();
    });
  });

  describe('verifyMagicLink', () => {
    const identity = { id: 'identity-1', publicId: 'ttr_abc' };

    it('emite sessão de 15min + refresh de 30 dias e reivindica o token atomicamente', async () => {
      prisma.tutorPortalToken.findUnique.mockResolvedValue({
        id: 'token-1',
        tutorIdentityId: 'identity-1',
        tutorIdentity: identity,
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      });
      prisma.client.findMany.mockResolvedValue([
        { id: 'client-1', clinicId: 'clinic-1', pets: [{ id: 'pet-1' }] },
      ]);

      const result = await service.verifyMagicLink('plain-token');
      expect(result.accessToken).toBe('access-token');
      expect(result.expiresIn).toBe(900);
      expect(result.tutor).toEqual({ id: 'identity-1', publicId: 'ttr_abc' });
      expect(prisma.tutorPortalToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'token-1', usedAt: null }),
        }),
      );
      const session = prisma.tutorSession.create.mock.calls[0][0].data;
      expect(session.refreshTokenHash).toBe(sha256(result.refreshToken));
      const days = (session.expiresAt.getTime() - Date.now()) / 86_400_000;
      expect(days).toBeGreaterThan(29);
      expect(days).toBeLessThan(31);
    });

    it('recusa reuso quando outra requisição já reivindicou o link (corrida)', async () => {
      prisma.tutorPortalToken.findUnique.mockResolvedValue({
        id: 'token-1',
        tutorIdentityId: 'identity-1',
        tutorIdentity: identity,
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      });
      prisma.tutorPortalToken.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.verifyMagicLink('plain-token')).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.tutorSession.create).not.toHaveBeenCalled();
    });

    it('recusa link usado, expirado ou inexistente', async () => {
      prisma.tutorPortalToken.findUnique.mockResolvedValue(null);
      await expect(service.verifyMagicLink('x')).rejects.toThrow(BadRequestException);

      prisma.tutorPortalToken.findUnique.mockResolvedValue({
        id: 't', tutorIdentityId: 'i', tutorIdentity: identity,
        usedAt: new Date(), expiresAt: new Date(Date.now() + 60_000),
      });
      await expect(service.verifyMagicLink('x')).rejects.toThrow(BadRequestException);

      prisma.tutorPortalToken.findUnique.mockResolvedValue({
        id: 't', tutorIdentityId: 'i', tutorIdentity: identity,
        usedAt: null, expiresAt: new Date(Date.now() - 1000),
      });
      await expect(service.verifyMagicLink('x')).rejects.toThrow(BadRequestException);
    });
  });

  describe('refreshSession / logout', () => {
    const identity = { id: 'identity-1', publicId: 'ttr_abc' };

    it('rotaciona: revoga a sessão apresentada e emite refresh novo', async () => {
      prisma.tutorSession.findUnique.mockResolvedValue({
        id: 'session-1',
        tutorIdentityId: 'identity-1',
        tutorIdentity: identity,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      });
      prisma.client.findMany.mockResolvedValue([]);

      const result = await service.refreshSession('old-refresh');
      expect(result.refreshToken).not.toBe('old-refresh');
      expect(prisma.tutorSession.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'session-1', revokedAt: null }),
          data: expect.objectContaining({ revokedAt: expect.any(Date) }),
        }),
      );
    });

    it('recusa refresh revogado/expirado/inexistente e corrida de rotação', async () => {
      prisma.tutorSession.findUnique.mockResolvedValue(null);
      await expect(service.refreshSession('x')).rejects.toThrow(UnauthorizedException);

      prisma.tutorSession.findUnique.mockResolvedValue({
        id: 's', tutorIdentityId: 'i', tutorIdentity: identity,
        revokedAt: new Date(), expiresAt: new Date(Date.now() + 60_000),
      });
      await expect(service.refreshSession('x')).rejects.toThrow(UnauthorizedException);

      prisma.tutorSession.findUnique.mockResolvedValue({
        id: 's', tutorIdentityId: 'i', tutorIdentity: identity,
        revokedAt: null, expiresAt: new Date(Date.now() - 1000),
      });
      await expect(service.refreshSession('x')).rejects.toThrow(UnauthorizedException);

      prisma.tutorSession.findUnique.mockResolvedValue({
        id: 's', tutorIdentityId: 'i', tutorIdentity: identity,
        revokedAt: null, expiresAt: new Date(Date.now() + 60_000),
      });
      prisma.tutorSession.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.refreshSession('x')).rejects.toThrow(UnauthorizedException);
      expect(prisma.tutorSession.create).not.toHaveBeenCalled();
    });

    it('logout revoga pelo hash e é idempotente/genérico', async () => {
      await expect(service.logout('refresh-1')).resolves.toEqual({ success: true });
      expect(prisma.tutorSession.updateMany).toHaveBeenCalledWith({
        where: { refreshTokenHash: sha256('refresh-1'), revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      await expect(service.logout('' as any)).resolves.toEqual({ success: true });
    });
  });

  describe('createDemoSession', () => {
    const identity = { id: 'identity-demo', publicId: 'TUT-DEMO', primaryEmail: 'joao.silva@demo.com' };

    it('emite sessão só do tutor demo designado, com pets, sem parâmetro de escolha', async () => {
      prisma.tutorIdentity.findUnique.mockResolvedValue(identity);
      prisma.client.findMany
        .mockResolvedValueOnce([
          { id: 'client-demo', name: 'João Silva', tutorIdentityId: 'identity-demo' },
        ]) // cliente designado com pets
        .mockResolvedValueOnce([
          { id: 'client-demo', clinicId: 'clinic-alfa', pets: [{ id: 'pet-max' }, { id: 'pet-luna' }] },
        ]); // escopo da sessão

      const result = await service.createDemoSession();

      expect(prisma.client.findMany).toHaveBeenNthCalledWith(1, {
        where: {
          pets: { some: {} },
          OR: [
            { email: { equals: 'joao.silva@demo.com', mode: 'insensitive' } },
            { emailAlt: { equals: 'joao.silva@demo.com', mode: 'insensitive' } },
          ],
        },
        select: { id: true, name: true, tutorIdentityId: true },
        orderBy: { createdAt: 'asc' },
      });
      expect(prisma.tutorIdentity.findUnique).toHaveBeenCalledWith({
        where: { primaryEmail: 'joao.silva@demo.com' },
      });
      expect(prisma.client.update).not.toHaveBeenCalled();
      expect(result.tutor).toEqual({ id: 'identity-demo', publicId: 'TUT-DEMO' });
      expect(result.accessToken).toBeTruthy();
      expect(result.refreshToken).toBeTruthy();
      // Nunca gera magic link reutilizável.
      expect(prisma.tutorPortalToken.create).not.toHaveBeenCalled();
      expect(notifications.enqueueNotification).not.toHaveBeenCalled();
    });

    it('cria e vincula a identidade quando produção só tem o Client demo com pets', async () => {
      prisma.tutorIdentity.findUnique.mockResolvedValue(null);
      prisma.tutorIdentity.create.mockResolvedValue(identity);
      prisma.client.findMany
        .mockResolvedValueOnce([
          { id: 'client-demo', name: 'João Silva', tutorIdentityId: null },
        ])
        .mockResolvedValueOnce([
          { id: 'client-demo', clinicId: 'clinic-alfa', pets: [{ id: 'pet-max' }] },
        ]);

      const result = await service.createDemoSession();

      expect(prisma.tutorIdentity.create).toHaveBeenCalledWith({
        data: {
          publicId: expect.stringMatching(/^ttr_[a-f0-9]{16}$/),
          name: 'João Silva',
          primaryEmail: 'joao.silva@demo.com',
        },
      });
      expect(prisma.client.update).toHaveBeenCalledWith({
        where: { id: 'client-demo' },
        data: { tutorIdentityId: 'identity-demo' },
      });
      expect(result.tutor).toEqual({ id: 'identity-demo', publicId: 'TUT-DEMO' });
    });

    it('vincula cliente sem identidade à identidade demo já existente', async () => {
      prisma.tutorIdentity.findUnique.mockResolvedValue(identity);
      prisma.client.findMany
        .mockResolvedValueOnce([
          { id: 'client-demo', name: 'João Silva', tutorIdentityId: null },
        ])
        .mockResolvedValueOnce([
          { id: 'client-demo', clinicId: 'clinic-alfa', pets: [{ id: 'pet-luna' }] },
        ]);

      await service.createDemoSession();

      expect(prisma.tutorIdentity.create).not.toHaveBeenCalled();
      expect(prisma.client.update).toHaveBeenCalledWith({
        where: { id: 'client-demo' },
        data: { tutorIdentityId: 'identity-demo' },
      });
    });

    it('recusa sem cliente designado com pet e nunca rouba cliente de outra identidade', async () => {
      prisma.client.findMany.mockResolvedValueOnce([]);
      await expect(service.createDemoSession()).rejects.toThrow(NotFoundException);

      prisma.tutorIdentity.findUnique.mockResolvedValue(identity);
      prisma.client.findMany.mockResolvedValueOnce([
        { id: 'client-demo', name: 'João Silva', tutorIdentityId: 'outra-identidade' },
      ]);
      await expect(service.createDemoSession()).rejects.toThrow(NotFoundException);

      expect(prisma.tutorIdentity.create).not.toHaveBeenCalled();
      expect(prisma.client.update).not.toHaveBeenCalled();
      expect(prisma.tutorSession.create).not.toHaveBeenCalled();
    });
  });
});
