import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';

describe('Auth — conta desativada, mustChangePassword e troca de senha', () => {
  const usersService = { findByEmail: jest.fn() };
  const prisma = {
    user: { findUnique: jest.fn(), update: jest.fn() },
  };
  const jwtService = { sign: jest.fn(() => 'token-assinado') };
  let service: AuthService;
  let passwordHash: string;

  beforeAll(async () => {
    passwordHash = await bcrypt.hash('SenhaForte1', 10);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    jwtService.sign.mockReturnValue('token-assinado');
    service = new AuthService(
      usersService as any,
      prisma as any,
      jwtService as any,
    );
  });

  function userFixture(overrides: Record<string, unknown> = {}) {
    return {
      id: 'user-1',
      name: 'Maria',
      email: 'maria@alfa.com',
      password: passwordHash,
      role: Role.STAFF,
      clinicId: 'clinic-1',
      isActive: true,
      mustChangePassword: true,
      ...overrides,
    };
  }

  it('login de usuário desativado falha como credencial inválida', async () => {
    usersService.findByEmail.mockResolvedValue(
      userFixture({ isActive: false }),
    );
    await expect(
      service.login({ email: 'maria@alfa.com', password: 'SenhaForte1' }),
    ).rejects.toThrow(new UnauthorizedException('Invalid credentials'));
  });

  it('login expõe name/mustChangePassword na resposta e no JWT, sem password', async () => {
    usersService.findByEmail.mockResolvedValue(userFixture());
    const result = await service.login({
      email: 'maria@alfa.com',
      password: 'SenhaForte1',
    });
    expect(result.user).toEqual({
      id: 'user-1',
      name: 'Maria',
      email: 'maria@alfa.com',
      role: Role.STAFF,
      clinicId: 'clinic-1',
      mustChangePassword: true,
    });
    expect((result as any).password).toBeUndefined();
    const payload = jwtService.sign.mock.calls[0][0];
    expect(payload.mustChangePassword).toBe(true);
    expect(payload.name).toBe('Maria');
  });

  it('change-password exige senha atual correta e diferente da nova', async () => {
    prisma.user.findUnique.mockResolvedValue(userFixture());
    await expect(
      service.changePassword('user-1', {
        currentPassword: 'errada',
        newPassword: 'NovaSenha2',
      }),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      service.changePassword('user-1', {
        currentPassword: 'SenhaForte1',
        newPassword: 'SenhaForte1',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('change-password grava hash novo e limpa mustChangePassword', async () => {
    prisma.user.findUnique.mockResolvedValue(userFixture());
    prisma.user.update.mockResolvedValue({});
    const result = await service.changePassword('user-1', {
      currentPassword: 'SenhaForte1',
      newPassword: 'NovaSenha2',
    });
    expect(result).toEqual({ success: true, mustChangePassword: false });
    const data = prisma.user.update.mock.calls[0][0].data;
    expect(data.mustChangePassword).toBe(false);
    await expect(bcrypt.compare('NovaSenha2', data.password)).resolves.toBe(
      true,
    );
  });

  describe('JwtStrategy', () => {
    it('rejeita token de usuário desativado/removido', async () => {
      prisma.user.findUnique.mockResolvedValue(
        userFixture({ isActive: false }),
      );
      const strategy = new JwtStrategy(prisma as any);
      await expect(strategy.validate({ sub: 'user-1' })).rejects.toThrow(
        UnauthorizedException,
      );
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(strategy.validate({ sub: 'user-1' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('papel/clínica vêm do banco; impersonação mantém clínica do token', async () => {
      const strategy = new JwtStrategy(prisma as any);
      prisma.user.findUnique.mockResolvedValue(
        userFixture({ role: Role.STAFF, clinicId: 'clinic-1' }),
      );
      // Token antigo dizia ADMIN/clinic-9: vale o estado atual.
      const normal = await strategy.validate({
        sub: 'user-1',
        role: Role.ADMIN,
        clinicId: 'clinic-9',
      });
      expect(normal.role).toBe(Role.STAFF);
      expect(normal.clinicId).toBe('clinic-1');
      expect(normal.userId).toBe('user-1');

      prisma.user.findUnique.mockResolvedValue(
        userFixture({ role: Role.SUPERADMIN, clinicId: null }),
      );
      const impersonating = await strategy.validate({
        sub: 'user-1',
        clinicId: 'clinic-alvo',
        isImpersonating: true,
      });
      expect(impersonating.role).toBe(Role.SUPERADMIN);
      expect(impersonating.clinicId).toBe('clinic-alvo');
      expect(impersonating.isImpersonating).toBe(true);
    });
  });
});
