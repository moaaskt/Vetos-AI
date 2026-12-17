import {
  Controller,
  Post,
  Body,
  Req,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { TutorAuthService } from './tutor-auth.service';
import {
  RequestMagicLinkDto,
  VerifyMagicLinkDto,
  RefreshTutorSessionDto,
  LogoutTutorSessionDto,
} from './dto/tutor-auth.dto';
import * as express from 'express';

const validationPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

@Controller('tutor/auth')
@UsePipes(validationPipe)
export class TutorAuthController {
  constructor(private readonly tutorAuthService: TutorAuthService) {}

  // Limite apertado: cada pedido dispara e-mail (anti email-bombing/enumeração).
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('request-link')
  async requestMagicLink(@Body() dto: RequestMagicLinkDto) {
    return this.tutorAuthService.requestMagicLink(dto.email);
  }

  // Acesso rápido de demonstração (portfólio): sem parâmetros, emite sessão
  // somente do tutor demo designado no servidor. Mesmo throttle do verify.
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('demo-session')
  async demoSession() {
    return this.tutorAuthService.createDemoSession();
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('verify')
  async verifyMagicLink(@Body() dto: VerifyMagicLinkDto, @Req() req: express.Request) {
    const ip = req.ip || (req.socket ? req.socket.remoteAddress : undefined);
    const userAgent = req.headers['user-agent'] as string;
    return this.tutorAuthService.verifyMagicLink(dto.token, ip, userAgent);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refreshSession(@Body() dto: RefreshTutorSessionDto) {
    return this.tutorAuthService.refreshSession(dto.refreshToken);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  async logout(@Body() dto: LogoutTutorSessionDto) {
    return this.tutorAuthService.logout(dto.refreshToken);
  }
}
