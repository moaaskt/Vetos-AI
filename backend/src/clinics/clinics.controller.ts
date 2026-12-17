import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  Res,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import * as express from 'express';
import { ClinicsService } from './clinics.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { sendAuthenticatedImage } from '../common/send-image';

/**
 * Gestão de clínicas: somente SUPERADMIN.
 * (Antes qualquer usuário autenticado listava/editava/apagava qualquer
 * clínica. A clínica do usuário comum é /settings/profile.)
 */
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUPERADMIN)
@Controller('clinics')
export class ClinicsController {
  constructor(private readonly clinicsService: ClinicsService) {}

  @Post()
  create(@Body() createClinicDto: any) {
    return this.clinicsService.create(createClinicDto);
  }

  @Get()
  findAll() {
    return this.clinicsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.clinicsService.findOne(id);
  }

  @Get(':id/logo')
  async getLogo(
    @Param('id') id: string,
    @Req() req: express.Request,
    @Res() res: express.Response,
  ) {
    const image = await this.clinicsService.getLogoStream(id);
    sendAuthenticatedImage(req, res, image);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateClinicDto: any) {
    return this.clinicsService.update(id, updateClinicDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.clinicsService.remove(id);
  }
}
