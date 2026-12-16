import { Test, TestingModule } from '@nestjs/testing';
import { Readable } from 'stream';
import { TutorPetsService } from './tutor-pets.service';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../../storage/storage.service';
import { NotFoundException } from '@nestjs/common';

describe('TutorPetsService', () => {
  let service: TutorPetsService;
  let prisma: any;
  let storage: any;

  beforeEach(async () => {
    prisma = {
      pet: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'pet-1',
            name: 'Max',
            species: 'DOG',
            breed: 'SRD',
            age: 3,
            photoKey: 'clinics/clinic-1/pets/pet-1/photo-a.jpg',
            clinic: {
              id: 'clinic-1',
              name: 'Clínica Alfa',
              logoKey: 'clinics/clinic-1/branding/logo-a.png',
            },
          },
        ]),
        findUnique: jest.fn().mockImplementation(({ where, select }: any) => {
          if (where.id !== 'pet-1') return Promise.resolve(null);
          if (select?.clinicId) {
            return Promise.resolve({
              clinicId: 'clinic-1',
              photoKey: 'clinics/clinic-1/pets/pet-1/photo-a.jpg',
            });
          }
          return Promise.resolve({
            id: 'pet-1',
            name: 'Max',
            species: 'DOG',
            breed: 'SRD',
            age: 3,
            photoKey: 'clinics/clinic-1/pets/pet-1/photo-a.jpg',
            createdAt: new Date(),
            clinic: {
              id: 'clinic-1',
              name: 'Clínica Alfa',
              phone: '11999999999',
              email: 'contato@alfa.com',
              website: null,
              address: 'Rua A, 1',
              city: 'São Paulo',
              state: 'SP',
              logoKey: 'clinics/clinic-1/branding/logo-a.png',
              openingHours: null,
              timezone: 'America/Sao_Paulo',
              dateFormat: 'DD/MM/YYYY',
            },
            client: { name: 'João' },
            allergies: [],
            weightRecords: [{ id: 'w-1', weight: 10, date: new Date() }],
            appointments: [],
          });
        }),
      },
      clinic: {
        findUnique: jest.fn().mockResolvedValue({
          logoKey: 'clinics/clinic-1/branding/logo-a.png',
        }),
      },
      clinicalAttachment: {
        findFirst: jest.fn(),
      },
    };
    storage = {
      getFileStream: jest.fn().mockResolvedValue(Readable.from(['img'])),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TutorPetsService,
        { provide: PrismaService, useValue: prisma },
        { provide: StorageService, useValue: storage },
      ],
    }).compile();

    service = module.get<TutorPetsService>(TutorPetsService);
  });

  it('lista apenas pets permitidos, com hasPhoto/hasLogo e sem chaves de storage', async () => {
    const pets: any[] = await service.getPets(['pet-1']);
    expect(pets.length).toBe(1);
    expect(pets[0].id).toBe('pet-1');
    expect(pets[0].hasPhoto).toBe(true);
    expect(pets[0].clinic).toEqual({
      id: 'clinic-1',
      name: 'Clínica Alfa',
      hasLogo: true,
    });
    expect(pets[0]).not.toHaveProperty('photoKey');
    expect(pets[0].clinic).not.toHaveProperty('logoKey');
    expect(prisma.pet.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ['pet-1'] } } }),
    );
  });

  it('retorna array vazio se allowedPetIds for vazio sem consultar banco', async () => {
    const pets = await service.getPets([]);
    expect(pets).toEqual([]);
    expect(prisma.pet.findMany).not.toHaveBeenCalled();
  });

  it('retorna detalhes whitelist do pet do tutor (sem photoKey/logoKey/clientId/clinicId)', async () => {
    const pet: any = await service.getPetDetails('pet-1', ['pet-1', 'pet-2']);
    expect(pet.id).toBe('pet-1');
    expect(pet.hasPhoto).toBe(true);
    expect(pet.clinic.hasLogo).toBe(true);
    expect(pet.clinic.timezone).toBe('America/Sao_Paulo');
    expect(pet).not.toHaveProperty('photoKey');
    expect(pet).not.toHaveProperty('clientId');
    expect(pet).not.toHaveProperty('clinicId');
    expect(pet.clinic).not.toHaveProperty('logoKey');
    expect(pet.clinic).not.toHaveProperty('reminderPreferences');
    // A query em si é whitelist (select), nunca include de tudo.
    const query = prisma.pet.findUnique.mock.calls[0][0];
    expect(query.select).toBeDefined();
    expect(query.include).toBeUndefined();
    expect(query.select.weightRecords.select).toEqual({
      id: true,
      weight: true,
      date: true,
    });
    expect(query.select.appointments.select).not.toHaveProperty('clientId');
    expect(query.select.appointments.select).not.toHaveProperty('clinicId');
  });

  it('bloqueia detalhe de pet de outro tutor (IDOR)', async () => {
    await expect(service.getPetDetails('pet-outro-tutor', ['pet-1'])).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.pet.findUnique).not.toHaveBeenCalled();
  });

  it('serve foto só do pet do tutor', async () => {
    const image = await service.getPetPhotoStream('pet-1', ['pet-1']);
    expect(image.contentType).toBe('image/jpeg');
    expect(storage.getFileStream).toHaveBeenCalledWith(
      'clinics/clinic-1/pets/pet-1/photo-a.jpg',
    );
    await expect(service.getPetPhotoStream('pet-1', ['pet-2'])).rejects.toThrow(
      NotFoundException,
    );
  });

  it('serve logo só de clínica vinculada ao tutor (IDOR de clínica)', async () => {
    const image = await service.getClinicLogoStream('clinic-1', ['clinic-1']);
    expect(image.contentType).toBe('image/png');
    await expect(service.getClinicLogoStream('clinic-2', ['clinic-1'])).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.clinic.findUnique).toHaveBeenCalledTimes(1);
  });

  it('baixa anexo apenas se visível ao tutor e do pet dele', async () => {
    prisma.clinicalAttachment.findFirst.mockResolvedValue({
      storagePath: 'clinics/clinic-1/pets/pet-1/exame.pdf',
      mimeType: 'application/pdf',
      originalFileName: 'exame.pdf',
      clinicId: 'clinic-1',
    });
    const file = await service.getAttachmentDownloadStream('pet-1', 'att-1', ['pet-1']);
    expect(file.originalFileName).toBe('exame.pdf');
    expect(prisma.clinicalAttachment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'att-1', petId: 'pet-1', visibleToTutor: true },
      }),
    );
  });

  it('bloqueia anexo de outro pet/tutor e anexo não visível (IDOR)', async () => {
    await expect(
      service.getAttachmentDownloadStream('pet-9', 'att-1', ['pet-1']),
    ).rejects.toThrow(NotFoundException);

    prisma.clinicalAttachment.findFirst.mockResolvedValue(null);
    await expect(
      service.getAttachmentDownloadStream('pet-1', 'att-de-outro-pet', ['pet-1']),
    ).rejects.toThrow(NotFoundException);
  });

  it('bloqueia anexo com storagePath fora da pasta clínica/pet', async () => {
    prisma.clinicalAttachment.findFirst.mockResolvedValue({
      storagePath: 'clinics/clinic-9/pets/pet-9/segredo.pdf',
      mimeType: 'application/pdf',
      originalFileName: 'segredo.pdf',
      clinicId: 'clinic-1',
    });
    await expect(
      service.getAttachmentDownloadStream('pet-1', 'att-1', ['pet-1']),
    ).rejects.toThrow(NotFoundException);
    expect(storage.getFileStream).not.toHaveBeenCalled();
  });
});
