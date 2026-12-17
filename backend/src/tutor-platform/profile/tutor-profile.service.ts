import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TutorProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(tutorIdentityId: string) {
    const identity = await this.prisma.tutorIdentity.findUnique({
      where: { id: tutorIdentityId },
      select: {
        publicId: true,
        name: true,
        primaryEmail: true,
        primaryWhatsapp: true,
        preferredChannel: true,
        locale: true,
        timezone: true,
        cpf: true,
      },
    });

    if (!identity) {
      throw new NotFoundException('TutorIdentity não encontrada.');
    }

    let maskedCpf = undefined;
    const cpfDigits = identity.cpf?.replace(/\D/g, '');
    if (cpfDigits && cpfDigits.length === 11) {
      maskedCpf = `***.${cpfDigits.substring(3, 6)}.${cpfDigits.substring(6, 9)}-**`;
    }

    return {
      id: identity.publicId,
      name: identity.name,
      primaryEmail: identity.primaryEmail,
      primaryWhatsapp: identity.primaryWhatsapp,
      preferredChannel: identity.preferredChannel,
      locale: identity.locale,
      timezone: identity.timezone,
      cpf: maskedCpf,
    };
  }
}
