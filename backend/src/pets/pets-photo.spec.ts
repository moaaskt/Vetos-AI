import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Readable } from 'stream';
import { PetsService } from './pets.service';

const JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.alloc(32),
]);

describe('PetsService — foto do animal', () => {
  let service: PetsService;
  const prisma = {
    pet: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  const storage = {
    save: jest.fn(),
    delete: jest.fn(),
    getFileStream: jest.fn(),
    exists: jest.fn(),
  };
  const file = {
    originalname: 'rex.png',
    mimetype: 'image/jpeg',
    size: JPEG.length,
    buffer: JPEG,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    storage.save.mockResolvedValue('key');
    storage.delete.mockResolvedValue(undefined);
    service = new PetsService(prisma as any, storage as any);
  });

  it('sobe foto com chave do servidor na pasta da clínica/pet e apaga a anterior', async () => {
    prisma.pet.findFirst.mockResolvedValue({
      id: 'pet-1',
      clinicId: 'clinic-1',
      photoKey: 'clinics/clinic-1/pets/pet-1/photo-old.jpg',
    });
    prisma.pet.update.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'pet-1', clinicId: 'clinic-1', ...data }),
    );
    const result = await service.uploadPhoto('clinic-1', 'pet-1', file);
    const savedKey = storage.save.mock.calls[0][0];
    expect(savedKey).toMatch(
      /^clinics\/clinic-1\/pets\/pet-1\/photo-[0-9a-f-]+\.jpg$/,
    );
    expect(storage.delete).toHaveBeenCalledWith(
      'clinics/clinic-1/pets/pet-1/photo-old.jpg',
    );
    expect(result.hasPhoto).toBe(true);
    expect(result.photoKey).toBe(savedKey);
  });

  it('pet de outra clínica é 404 e nada é salvo', async () => {
    prisma.pet.findFirst.mockResolvedValue(null);
    await expect(
      service.uploadPhoto('clinic-1', 'pet-de-outra', file),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.pet.findFirst).toHaveBeenCalledWith({
      where: { id: 'pet-de-outra', clinicId: 'clinic-1' },
    });
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('rejeita imagem inválida/disfarçada', async () => {
    prisma.pet.findFirst.mockResolvedValue({
      id: 'pet-1',
      clinicId: 'clinic-1',
      photoKey: null,
    });
    await expect(
      service.uploadPhoto('clinic-1', 'pet-1', {
        ...file,
        mimetype: 'image/png',
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.uploadPhoto('clinic-1', 'pet-1', {
        ...file,
        mimetype: 'image/gif',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('não serve foto com chave fora do prefixo (traversal/outra clínica)', async () => {
    prisma.pet.findFirst.mockResolvedValue({
      id: 'pet-1',
      clinicId: 'clinic-1',
      photoKey: 'clinics/clinic-2/pets/pet-9/photo-x.jpg',
    });
    await expect(service.getPhotoStream('clinic-1', 'pet-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(storage.getFileStream).not.toHaveBeenCalled();
  });

  it('serve stream e remove foto de forma idempotente', async () => {
    prisma.pet.findFirst.mockResolvedValue({
      id: 'pet-1',
      clinicId: 'clinic-1',
      photoKey: 'clinics/clinic-1/pets/pet-1/photo-abc.jpg',
    });
    storage.getFileStream.mockResolvedValue(Readable.from([JPEG]));
    const result = await service.getPhotoStream('clinic-1', 'pet-1');
    expect(result.contentType).toBe('image/jpeg');
    expect(result.etag).toBe('"photo-abc.jpg"');

    prisma.pet.update.mockResolvedValue({
      id: 'pet-1',
      clinicId: 'clinic-1',
      photoKey: null,
    });
    const removed = await service.deletePhoto('clinic-1', 'pet-1');
    expect(removed.hasPhoto).toBe(false);
    expect(storage.delete).toHaveBeenCalledWith(
      'clinics/clinic-1/pets/pet-1/photo-abc.jpg',
    );

    prisma.pet.findFirst.mockResolvedValue({
      id: 'pet-1',
      clinicId: 'clinic-1',
      photoKey: null,
    });
    const again = await service.deletePhoto('clinic-1', 'pet-1');
    expect(again.hasPhoto).toBe(false);
  });

  it('listagem expõe photoKey/hasPhoto e create/update ignoram photoKey/clinicId do cliente', async () => {
    prisma.pet.findMany.mockResolvedValue([
      { id: 'pet-1', photoKey: 'clinics/clinic-1/pets/pet-1/photo-a.jpg' },
      { id: 'pet-2', photoKey: null },
    ]);
    const list = await service.findAll('clinic-1');
    expect(list[0].hasPhoto).toBe(true);
    expect(list[1].hasPhoto).toBe(false);

    prisma.pet.create.mockResolvedValue({ id: 'pet-3', photoKey: null });
    await service.create('clinic-1', {
      name: 'Rex',
      species: 'DOG',
      clientId: 'client-1',
      clinicId: 'clinic-invasora',
      photoKey: '../../etc/passwd',
    });
    expect(prisma.pet.create).toHaveBeenCalledWith({
      data: {
        name: 'Rex',
        species: 'DOG',
        clientId: 'client-1',
        clinicId: 'clinic-1',
      },
    });

    prisma.pet.updateMany.mockResolvedValue({ count: 1 });
    await service.update('clinic-1', 'pet-1', {
      name: 'Rex II',
      clinicId: 'clinic-invasora',
      photoKey: 'x',
    });
    expect(prisma.pet.updateMany).toHaveBeenCalledWith({
      where: { id: 'pet-1', clinicId: 'clinic-1' },
      data: { name: 'Rex II' },
    });
  });
});
