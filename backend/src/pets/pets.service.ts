import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';
import {
  assertValidImage,
  contentTypeForKey,
  isKeyWithinPrefix,
  MAX_IMAGE_BYTES,
  UploadedImageFile,
} from '../common/image-upload';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

/** Campos que o cliente nunca pode definir direto no create/update do pet. */
const PROTECTED_PET_FIELDS = [
  'id',
  'clinicId',
  'photoKey',
  'createdAt',
  'updatedAt',
];

export function withHasPhoto<T extends { photoKey?: string | null }>(
  pet: T,
): T & { hasPhoto: boolean } {
  return { ...pet, hasPhoto: Boolean(pet.photoKey) };
}

@Injectable()
export class PetsService {
  constructor(
    private prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  private sanitize(data: any): any {
    const clean = { ...(data ?? {}) };
    for (const field of PROTECTED_PET_FIELDS) {
      delete clean[field];
    }
    return clean;
  }

  create(clinicId: string, data: any) {
    const allowedSpecies = ['DOG', 'CAT', 'OTHER'];
    if (!allowedSpecies.includes(data.species)) {
      throw new BadRequestException(
        'Espécie inválida. As espécies permitidas são DOG, CAT ou OTHER.',
      );
    }
    return this.prisma.pet
      .create({
        data: { ...this.sanitize(data), clinicId },
      })
      .then((pet) => withHasPhoto(pet));
  }

  async findAll(clinicId: string) {
    const pets = await this.prisma.pet.findMany({ where: { clinicId } });
    return pets.map((pet) => withHasPhoto(pet));
  }

  async findOne(clinicId: string, id: string) {
    const pet = await this.prisma.pet.findFirst({
      where: { id, clinicId },
      include: {
        client: true,
        appointments: {
          orderBy: { date: 'desc' },
        },
        allergies: {
          orderBy: { createdAt: 'desc' },
        },
        clinicalRecords: {
          orderBy: { date: 'desc' },
        },
        vaccineRecords: {
          include: {
            protocolDose: true,
          },
          orderBy: { date: 'desc' },
        },
        weightRecords: {
          orderBy: { date: 'desc' },
        },
        prescriptions: {
          orderBy: { createdAt: 'desc' },
        },
        consentTerms: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    return pet ? withHasPhoto(pet) : pet;
  }

  update(clinicId: string, id: string, data: any) {
    if (data.species) {
      const allowedSpecies = ['DOG', 'CAT', 'OTHER'];
      if (!allowedSpecies.includes(data.species)) {
        throw new BadRequestException(
          'Espécie inválida. As espécies permitidas são DOG, CAT ou OTHER.',
        );
      }
    }
    return this.prisma.pet.updateMany({
      where: { id, clinicId },
      data: this.sanitize(data),
    });
  }

  remove(clinicId: string, id: string) {
    return this.prisma.pet.deleteMany({
      where: { id, clinicId },
    });
  }

  // ─── Foto do animal ──────────────────────────────────────────────────────
  // Chave sempre gerada no servidor dentro da pasta da clínica/pet;
  // servir/apagar confere o prefixo da chave persistida (anti-traversal).

  private photoPrefix(clinicId: string, petId: string): string {
    return `clinics/${clinicId}/pets/${petId}/`;
  }

  private async requirePet(clinicId: string, petId: string) {
    const pet = await this.prisma.pet.findFirst({
      where: { id: petId, clinicId },
    });
    if (!pet) {
      throw new NotFoundException('Paciente não encontrado nesta clínica.');
    }
    return pet;
  }

  async uploadPhoto(clinicId: string, petId: string, file: UploadedImageFile) {
    const pet = await this.requirePet(clinicId, petId);
    const { extension } = assertValidImage(file, MAX_IMAGE_BYTES);
    const prefix = this.photoPrefix(clinicId, petId);
    const key = `${prefix}photo-${randomUUID()}.${extension}`;

    await this.storageService.save(key, file.buffer);
    let updated;
    try {
      updated = await this.prisma.pet.update({
        where: { id: pet.id },
        data: { photoKey: key },
      });
    } catch (error) {
      await this.storageService.delete(key).catch(() => undefined);
      throw error;
    }
    if (isKeyWithinPrefix(pet.photoKey, prefix)) {
      await this.storageService.delete(pet.photoKey).catch(() => undefined);
    }
    return withHasPhoto(updated);
  }

  async getPhotoStream(
    clinicId: string,
    petId: string,
  ): Promise<{ stream: Readable; contentType: string; etag: string }> {
    const pet = await this.requirePet(clinicId, petId);
    const key = pet.photoKey;
    if (!isKeyWithinPrefix(key, this.photoPrefix(clinicId, petId))) {
      throw new NotFoundException('Este paciente ainda não tem foto.');
    }
    const stream = await this.storageService.getFileStream(key);
    return {
      stream,
      contentType: contentTypeForKey(key),
      etag: `"${key.split('/').pop()}"`,
    };
  }

  async deletePhoto(clinicId: string, petId: string) {
    const pet = await this.requirePet(clinicId, petId);
    if (!pet.photoKey) {
      return withHasPhoto(pet);
    }
    const updated = await this.prisma.pet.update({
      where: { id: pet.id },
      data: { photoKey: null },
    });
    if (isKeyWithinPrefix(pet.photoKey, this.photoPrefix(clinicId, petId))) {
      await this.storageService.delete(pet.photoKey).catch(() => undefined);
    }
    return withHasPhoto(updated);
  }
}
