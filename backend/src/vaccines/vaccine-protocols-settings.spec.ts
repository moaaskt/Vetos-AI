import { BadRequestException, NotFoundException } from '@nestjs/common';
import { VaccinesService } from './vaccines.service';

describe('VaccinesService — protocolos (configurações)', () => {
  const prisma: any = {
    vaccineProtocol: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    vaccineProtocolDose: { deleteMany: jest.fn() },
    $transaction: jest.fn(),
  };
  let service: VaccinesService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (fn: any) => fn(prisma));
    service = new VaccinesService(prisma, {} as any);
  });

  const valid = {
    name: 'Protocolo Canino',
    species: 'DOG',
    doses: [
      { vaccineName: 'V10', doseOrder: 1, intervalDays: 0 },
      { vaccineName: 'V10', doseOrder: 2, intervalDays: 21 },
    ],
  };

  it('rejeita protocolo sem doses, ordem duplicada e intervalo inválido', async () => {
    await expect(
      service.createProtocol('clinic-1', { ...valid, doses: [] }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.createProtocol('clinic-1', {
        ...valid,
        doses: [
          { vaccineName: 'V10', doseOrder: 1, intervalDays: 0 },
          { vaccineName: 'V10', doseOrder: 1, intervalDays: 21 },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.createProtocol('clinic-1', {
        ...valid,
        doses: [{ vaccineName: 'V10', doseOrder: 1, intervalDays: -5 }],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.vaccineProtocol.create).not.toHaveBeenCalled();
  });

  it('update de protocolo de outra clínica é 404 e não apaga doses', async () => {
    prisma.vaccineProtocol.findFirst.mockResolvedValue(null);
    await expect(
      service.updateProtocol('clinic-1', 'proto-de-outra', valid),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.vaccineProtocol.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'proto-de-outra', clinicId: 'clinic-1' },
      }),
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.vaccineProtocolDose.deleteMany).not.toHaveBeenCalled();
  });

  it('update recria doses dentro de transação', async () => {
    prisma.vaccineProtocol.findFirst.mockResolvedValue({
      id: 'proto-1',
      clinicId: 'clinic-1',
      species: 'DOG',
      doses: [],
    });
    prisma.vaccineProtocolDose.deleteMany.mockResolvedValue({ count: 2 });
    prisma.vaccineProtocol.update.mockResolvedValue({
      id: 'proto-1',
      species: 'DOG',
      doses: valid.doses,
    });
    const result = await service.updateProtocol('clinic-1', 'proto-1', valid);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.vaccineProtocolDose.deleteMany).toHaveBeenCalledWith({
      where: { protocolId: 'proto-1' },
    });
    expect(result.species).toBe('DOG');
  });
});
