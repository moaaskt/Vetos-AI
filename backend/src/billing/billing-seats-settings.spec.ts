import { BillingService } from './billing.service';

describe('BillingService — assentos contam só usuários ativos', () => {
  it('assertCanAddStaff ignora desativados (desativar libera a vaga)', async () => {
    const prisma: any = {
      clinicSubscription: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'sub-1',
          clinicId: 'clinic-1',
          customMaxStaffSeats: null,
          plan: { maxStaffSeats: 3 },
        }),
      },
      user: { count: jest.fn().mockResolvedValue(2) },
    };
    const service = new BillingService(prisma);
    await expect(
      service.assertCanAddStaff('clinic-1'),
    ).resolves.toBeUndefined();
    expect(prisma.user.count).toHaveBeenCalledWith({
      where: { clinicId: 'clinic-1', isActive: true },
    });
  });
});
