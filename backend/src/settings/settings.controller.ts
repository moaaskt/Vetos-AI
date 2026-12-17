import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import * as express from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { imageUploadOptions } from '../common/image-upload';
import type { UploadedImageFile } from '../common/image-upload';
import { sendAuthenticatedImage } from '../common/send-image';
import { UpdateClinicProfileDto } from './dto/update-clinic-profile.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { InviteTeamMemberDto, UpdateTeamMemberDto } from './dto/team.dto';
import { SettingsService } from './settings.service';

/**
 * Configurações da clínica. Escopo sempre pela clínica do token.
 * Leitura: ADMIN/STAFF (+ SUPERADMIN impersonando, com clinicId no token).
 * Escrita: ADMIN (+ SUPERADMIN impersonando). Ver decisões no service.
 */
const READ_ROLES = [Role.ADMIN, Role.STAFF, Role.SUPERADMIN];
const WRITE_ROLES = [Role.ADMIN, Role.SUPERADMIN];

const validationPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  // ─── Perfil ──────────────────────────────────────────────────────────────

  @Roles(...READ_ROLES)
  @Get('profile')
  getProfile(@CurrentUser() user: any) {
    return this.settingsService.getProfile(user.clinicId);
  }

  @Roles(...WRITE_ROLES)
  @UsePipes(validationPipe)
  @Patch('profile')
  updateProfile(@CurrentUser() user: any, @Body() dto: UpdateClinicProfileDto) {
    return this.settingsService.updateProfile(user.clinicId, dto);
  }

  @Roles(...WRITE_ROLES)
  @Post('profile/logo')
  @UseInterceptors(FileInterceptor('file', imageUploadOptions()))
  uploadLogo(
    @CurrentUser() user: any,
    @UploadedFile() file: UploadedImageFile,
  ) {
    return this.settingsService.uploadLogo(user.clinicId, file);
  }

  @Roles(...READ_ROLES)
  @Get('profile/logo')
  async getLogo(
    @CurrentUser() user: any,
    @Req() req: express.Request,
    @Res() res: express.Response,
  ) {
    const image = await this.settingsService.getLogoStream(user.clinicId);
    sendAuthenticatedImage(req, res, image);
  }

  @Roles(...WRITE_ROLES)
  @Delete('profile/logo')
  deleteLogo(@CurrentUser() user: any) {
    return this.settingsService.deleteLogo(user.clinicId);
  }

  // ─── Equipe ──────────────────────────────────────────────────────────────

  @Roles(...READ_ROLES)
  @Get('team')
  listTeam(@CurrentUser() user: any) {
    return this.settingsService.listTeam(user.clinicId);
  }

  @Roles(...WRITE_ROLES)
  @UsePipes(validationPipe)
  @Post('team/invite')
  inviteMember(@CurrentUser() user: any, @Body() dto: InviteTeamMemberDto) {
    return this.settingsService.inviteMember(user.clinicId, dto);
  }

  @Roles(...WRITE_ROLES)
  @UsePipes(validationPipe)
  @Patch('team/:id')
  updateMember(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: UpdateTeamMemberDto,
  ) {
    return this.settingsService.updateMember(
      user.clinicId,
      user.userId,
      id,
      dto,
    );
  }

  @Roles(...WRITE_ROLES)
  @HttpCode(HttpStatus.OK)
  @Post('team/:id/reset-password')
  resetMemberPassword(@CurrentUser() user: any, @Param('id') id: string) {
    return this.settingsService.resetMemberPassword(user.clinicId, id);
  }

  // ─── Preferências ────────────────────────────────────────────────────────

  @Roles(...READ_ROLES)
  @Get('preferences')
  getPreferences(@CurrentUser() user: any) {
    return this.settingsService.getPreferences(user.clinicId);
  }

  @Roles(...WRITE_ROLES)
  @UsePipes(validationPipe)
  @Patch('preferences')
  updatePreferences(
    @CurrentUser() user: any,
    @Body() dto: UpdatePreferencesDto,
  ) {
    return this.settingsService.updatePreferences(user.clinicId, dto);
  }
}
