import { UnauthorizedException } from '@nestjs/common';
import { TutorPortalAuthGuard } from './tutor-portal-auth.guard';

describe('TutorPortalAuthGuard', () => {
  let guard: TutorPortalAuthGuard;
  let jwt: any;
  let prisma: any;

  const contextWith = (authorization?: string) => {
    const request: any = { headers: authorization ? { authorization } : {} };
    return {
      ctx: { switchToHttp: () => ({ getRequest: () => request }) } as any,
      request,
    };
  };

  beforeEach(() => {
    jwt = { verifyAsync: jest.fn() };
    prisma = {
      tutorIdentity: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'identity-1',
          publicId: 'ttr_abc',
          clients: [
            { id: 'client-1', clinicId: 'clinic-1', pets: [{ id: 'pet-1' }] },
            { id: 'client-2', clinicId: 'clinic-2', pets: [{ id: 'pet-2' }] },
          ],
        }),
      },
    };
    guard = new TutorPortalAuthGuard(jwt, prisma);
  });

  it('recusa requisição sem Bearer', async () => {
    const { ctx } = contextWith();
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('recusa token expirado/inválido', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));
    const { ctx } = contextWith('Bearer expirado');
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
    expect(prisma.tutorIdentity.findUnique).not.toHaveBeenCalled();
  });

  it('recusa token da sessão principal (sem tutorIdentityId)', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 'user-1', clinicId: 'clinic-1', role: 'ADMIN' });
    const { ctx } = contextWith('Bearer staff-token');
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('deriva o escopo do banco e ignora claims allowed* do JWT (stale/forjadas)', async () => {
    jwt.verifyAsync.mockResolvedValue({
      tutorIdentityId: 'identity-1',
      publicId: 'ttr_forjado',
      allowedClientIds: ['client-de-outro'],
      allowedClinicIds: ['clinic-de-outro'],
      allowedPetIds: ['pet-de-outro-tutor'],
    });
    const { ctx, request } = contextWith('Bearer tutor-token');

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.tutor).toEqual({
      tutorIdentityId: 'identity-1',
      publicId: 'ttr_abc',
      allowedClientIds: ['client-1', 'client-2'],
      allowedClinicIds: ['clinic-1', 'clinic-2'],
      allowedPetIds: ['pet-1', 'pet-2'],
    });
  });

  it('recusa quando a identidade não existe mais', async () => {
    jwt.verifyAsync.mockResolvedValue({ tutorIdentityId: 'identity-apagada' });
    prisma.tutorIdentity.findUnique.mockResolvedValue(null);
    const { ctx } = contextWith('Bearer tutor-token');
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });
});
