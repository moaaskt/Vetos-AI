import { Injectable, NotFoundException } from '@nestjs/common';
import { Readable } from 'stream';
import { contentTypeForKey, isKeyWithinPrefix } from '../../common/image-upload';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../../storage/storage.service';

/**
 * Leituras da área do tutor, sempre com select explícito (whitelist):
 * nunca vaza photoKey/logoKey (caminho interno de storage), ids internos
 * de vínculo (clientId/clinicId do pet) nem campos internos da clínica
 * (reminderPreferences, assinatura etc.). Foto/logo são expostos só como
 * hasPhoto/hasLogo + stream autenticado e escopado abaixo.
 */
@Injectable()
export class TutorPetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  async getPets(allowedPetIds: string[]) {
    if (allowedPetIds.length === 0) return [];

    const pets = await this.prisma.pet.findMany({
      where: { id: { in: allowedPetIds } },
      select: {
        id: true,
        name: true,
        species: true,
        breed: true,
        age: true,
        photoKey: true,
        clinic: {
          select: {
            id: true,
            name: true,
            logoKey: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    return pets.map(({ photoKey, clinic, ...pet }) => ({
      ...pet,
      hasPhoto: Boolean(photoKey),
      clinic: {
        id: clinic.id,
        name: clinic.name,
        hasLogo: Boolean(clinic.logoKey),
      },
    }));
  }

  async getPetDetails(petId: string, allowedPetIds: string[]) {
    this.assertPetAllowed(petId, allowedPetIds);

    const pet = await this.prisma.pet.findUnique({
      where: { id: petId },
      select: {
        id: true,
        name: true,
        species: true,
        breed: true,
        age: true,
        photoKey: true,
        createdAt: true,
        clinic: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            website: true,
            address: true,
            city: true,
            state: true,
            logoKey: true,
            openingHours: true,
            timezone: true,
            dateFormat: true,
          },
        },
        client: {
          select: {
            name: true,
          },
        },
        allergies: {
          select: {
            id: true,
            name: true,
          },
        },
        weightRecords: {
          select: {
            id: true,
            weight: true,
            date: true,
          },
          orderBy: {
            date: 'desc',
          },
          take: 1,
        },
        appointments: {
          where: {
            status: 'SCHEDULED',
            date: {
              gte: new Date(),
            },
          },
          select: {
            id: true,
            date: true,
            reason: true,
            status: true,
          },
          orderBy: {
            date: 'asc',
          },
          take: 1,
        },
      },
    });

    if (!pet) {
      throw new NotFoundException('Pet não encontrado.');
    }

    const { photoKey, clinic, ...rest } = pet;
    const { logoKey, ...clinicRest } = clinic;
    return {
      ...rest,
      hasPhoto: Boolean(photoKey),
      clinic: { ...clinicRest, hasLogo: Boolean(logoKey) },
    };
  }

  /** Foto do pet (stream autenticado, só pet do próprio tutor). */
  async getPetPhotoStream(
    petId: string,
    allowedPetIds: string[],
  ): Promise<{ stream: Readable; contentType: string; etag: string }> {
    this.assertPetAllowed(petId, allowedPetIds);

    const pet = await this.prisma.pet.findUnique({
      where: { id: petId },
      select: { clinicId: true, photoKey: true },
    });
    const key = pet?.photoKey;
    if (!pet || !isKeyWithinPrefix(key, `clinics/${pet.clinicId}/pets/${petId}/`)) {
      throw new NotFoundException('Este paciente ainda não tem foto.');
    }
    const stream = await this.storageService.getFileStream(key);
    return {
      stream,
      contentType: contentTypeForKey(key),
      etag: `"${key.split('/').pop()}"`,
    };
  }

  /** Logo da clínica (stream autenticado, só clínica vinculada ao tutor). */
  async getClinicLogoStream(
    clinicId: string,
    allowedClinicIds: string[],
  ): Promise<{ stream: Readable; contentType: string; etag: string }> {
    if (!allowedClinicIds.includes(clinicId)) {
      throw new NotFoundException('Clínica não encontrada ou acesso não autorizado.');
    }

    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { logoKey: true },
    });
    const key = clinic?.logoKey;
    if (!clinic || !isKeyWithinPrefix(key, `clinics/${clinicId}/branding/`)) {
      throw new NotFoundException('A clínica ainda não tem logo.');
    }
    const stream = await this.storageService.getFileStream(key);
    return {
      stream,
      contentType: contentTypeForKey(key),
      etag: `"${key.split('/').pop()}"`,
    };
  }

  /**
   * Download de anexo/exame marcado como visível ao tutor.
   * Exige pet do tutor + anexo daquele pet + visibleToTutor.
   */
  async getAttachmentDownloadStream(
    petId: string,
    attachmentId: string,
    allowedPetIds: string[],
  ): Promise<{ stream: Readable; mimeType: string; originalFileName: string }> {
    this.assertPetAllowed(petId, allowedPetIds);

    const attachment = await this.prisma.clinicalAttachment.findFirst({
      where: { id: attachmentId, petId, visibleToTutor: true },
      select: {
        storagePath: true,
        mimeType: true,
        originalFileName: true,
        clinicId: true,
      },
    });
    if (!attachment) {
      throw new NotFoundException('Anexo não encontrado ou acesso não autorizado.');
    }
    // Defesa extra: a chave persistida precisa estar na pasta clínica/pet.
    if (
      !isKeyWithinPrefix(
        attachment.storagePath,
        `clinics/${attachment.clinicId}/pets/${petId}/`,
      )
    ) {
      throw new NotFoundException('Anexo não encontrado ou acesso não autorizado.');
    }
    const stream = await this.storageService.getFileStream(attachment.storagePath);
    return {
      stream,
      mimeType: attachment.mimeType,
      originalFileName: attachment.originalFileName,
    };
  }

  private assertPetAllowed(petId: string, allowedPetIds: string[]) {
    if (!allowedPetIds.includes(petId)) {
      throw new NotFoundException('Pet não encontrado ou acesso não autorizado.');
    }
  }
}
