import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../../prisma/prisma.service';
import { requiredSecret } from '../../../common/required-secret';

@Injectable()
export class TutorPortalAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Acesso negado: Token de tutor ausente.');
    }

    const token = authHeader.split(' ')[1];

    let payload: any;
    try {
      const secret = requiredSecret('TUTOR_JWT_SECRET');
      payload = await this.jwtService.verifyAsync(token, { secret });
    } catch {
      throw new UnauthorizedException('Sessão expirada ou token de tutor inválido.');
    }

    // Garante que o payload pertence à TutorPlatform (B2C) e possui tutorIdentityId.
    // Token da sessão principal (staff) não tem esse campo e é recusado aqui.
    if (!payload || typeof payload.tutorIdentityId !== 'string' || !payload.tutorIdentityId) {
      throw new UnauthorizedException('Acesso negado: Token inválido para a plataforma do tutor.');
    }

    // O escopo (clients/clínicas/pets) é derivado do banco a cada requisição,
    // nunca das claims allowed* do JWT: pet transferido/removido ou vínculo
    // desfeito perde acesso na hora, e pet novo aparece sem esperar o refresh.
    const identity = await this.prisma.tutorIdentity.findUnique({
      where: { id: payload.tutorIdentityId },
      select: {
        id: true,
        publicId: true,
        clients: {
          select: {
            id: true,
            clinicId: true,
            pets: { select: { id: true } },
          },
        },
      },
    });

    if (!identity) {
      throw new UnauthorizedException('Sessão expirada ou token de tutor inválido.');
    }

    request.tutor = {
      tutorIdentityId: identity.id,
      publicId: identity.publicId,
      allowedClientIds: identity.clients.map((c) => c.id),
      allowedClinicIds: Array.from(new Set(identity.clients.map((c) => c.clinicId))),
      allowedPetIds: identity.clients.flatMap((c) => c.pets.map((p) => p.id)),
    };

    return true;
  }
}
