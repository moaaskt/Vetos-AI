import { Controller, Get, Post, Param, Body, Ip, Headers, Req, NotFoundException, BadRequestException } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentStatus } from '@prisma/client';
import { ConsentTermsService } from '../consent-terms/consent-terms.service';

/**
 * Documento público por hash (link compartilhado com o tutor).
 * O hash é a credencial de leitura, então as respostas usam select
 * explícito (whitelist): nada de client completo (CPF/RG/endereço/
 * contatos), clínica completa (preferências/assinatura) nem ids internos
 * de vínculo. Os campos de auditoria da assinatura do tutor
 * (nome/CPF/IP/user-agent) são mantidos de propósito: são o comprovante
 * exibido na página pública do termo.
 */
const PUBLIC_CLINIC_SELECT = {
  select: {
    name: true,
    phone: true,
    email: true,
    website: true,
    address: true,
    city: true,
    state: true,
  },
} as const;

@Controller('verify')
export class VerificationController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly consentTermsService: ConsentTermsService,
  ) {}

  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Get(':hash')
  async verify(@Param('hash') hash: string) {
    // 1. Busca primeiro em receitas médicas assinadas
    const prescription = await this.prisma.prescription.findFirst({
      where: {
        documentHash: hash,
        status: DocumentStatus.SIGNED,
      },
      select: {
        signedAt: true,
        pet: { select: { name: true } },
        clinic: { select: { name: true } },
      },
    });

    if (prescription) {
      return {
        verified: true,
        documentType: 'RECEITA_MEDICA',
        clinicName: prescription.clinic.name,
        petName: prescription.pet.name,
        signedAt: prescription.signedAt,
        status: 'SIGNED',
      };
    }

    // 2. Busca em termos de consentimento assinados
    const consentTerm = await this.prisma.consentTerm.findFirst({
      where: {
        documentHash: hash,
        status: DocumentStatus.SIGNED,
      },
      select: {
        signedAt: true,
        pet: { select: { name: true } },
        clinic: { select: { name: true } },
      },
    });

    if (consentTerm) {
      return {
        verified: true,
        documentType: 'TERMO_DE_CONSENTIMENTO',
        clinicName: consentTerm.clinic.name,
        petName: consentTerm.pet.name,
        signedAt: consentTerm.signedAt,
        status: 'SIGNED',
      };
    }

    // 3. Caso não encontre em nenhuma tabela
    throw new NotFoundException('Documento não encontrado ou inválido.');
  }

  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Get(':hash/details')
  async getDetails(@Param('hash') hash: string) {
    // 1. Busca em receitas médicas assinadas
    const prescription = await this.prisma.prescription.findFirst({
      where: {
        documentHash: hash,
        status: DocumentStatus.SIGNED,
      },
      select: {
        id: true,
        medicamento: true,
        dosagem: true,
        frequencia: true,
        duracao: true,
        viaAdministracao: true,
        observacoes: true,
        status: true,
        documentHash: true,
        signedAt: true,
        verificationUrl: true,
        verificationQrCode: true,
        petId: true,
        pet: {
          select: {
            name: true,
            species: true,
            breed: true,
            client: { select: { name: true } },
          },
        },
        clinic: PUBLIC_CLINIC_SELECT,
      },
    });

    if (prescription) {
      return {
        documentType: 'RECEITA_MEDICA',
        document: prescription,
      };
    }

    // 2. Busca em termos de consentimento assinados
    const consentTerm = await this.prisma.consentTerm.findFirst({
      where: {
        documentHash: hash,
        status: DocumentStatus.SIGNED,
      },
      select: {
        id: true,
        finalText: true,
        status: true,
        documentHash: true,
        signedAt: true,
        verificationUrl: true,
        verificationQrCode: true,
        tutorSigned: true,
        tutorSignedAt: true,
        tutorSignatureName: true,
        tutorSignatureCpf: true,
        tutorSignatureIp: true,
        tutorSignatureUserAgent: true,
        petId: true,
        pet: {
          select: {
            name: true,
            species: true,
            breed: true,
            client: { select: { name: true } },
          },
        },
        clinic: PUBLIC_CLINIC_SELECT,
      },
    });

    if (consentTerm) {
      return {
        documentType: 'TERMO_DE_CONSENTIMENTO',
        document: consentTerm,
      };
    }

    throw new NotFoundException('Documento não encontrado ou inválido.');
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post(':hash/tutor-sign')
  async tutorSign(
    @Param('hash') hash: string,
    @Body() body: { name: string; cpf: string },
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
    @Req() req: any,
  ) {
    if (
      !body ||
      typeof body.name !== 'string' ||
      !body.name.trim() ||
      body.name.length > 200 ||
      typeof body.cpf !== 'string' ||
      !body.cpf.trim()
    ) {
      throw new BadRequestException('Informe nome e CPF do tutor.');
    }
    const realIp = req.headers['x-forwarded-for'] || ip || req.socket.remoteAddress;
    return this.consentTermsService.tutorSign(hash, {
      name: body.name.trim(),
      cpf: body.cpf,
      ip: typeof realIp === 'string' ? realIp.split(',')[0].trim() : realIp,
      userAgent: userAgent || '',
    });
  }
}
