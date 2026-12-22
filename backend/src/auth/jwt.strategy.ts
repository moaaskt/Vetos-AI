import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requiredSecret } from '../common/required-secret';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: requiredSecret('JWT_SECRET'),
    });
  }

  /**
   * Confere o usuário no banco a cada requisição: conta desativada ou
   * removida perde o acesso imediatamente (não espera o token expirar) e
   * papel/clínica vêm do estado atual, não do token antigo.
   * Na impersonação, o SUPERADMIN continua sendo ele mesmo, mas o escopo
   * de clínica é o do token (clínica alvo auditada na impersonação).
   */
  async validate(payload: any) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        clinicId: true,
        isActive: true,
        mustChangePassword: true,
      },
    });
    if (!user || user.isActive === false) {
      throw new UnauthorizedException('Sessão inválida. Entre novamente.');
    }
    const isImpersonating = Boolean(payload.isImpersonating);
    return {
      userId: user.id,
      name: user.name ?? null,
      email: user.email,
      role: user.role,
      clinicId: isImpersonating ? payload.clinicId : user.clinicId,
      mustChangePassword: Boolean(user.mustChangePassword),
      isImpersonating,
    };
  }
}
