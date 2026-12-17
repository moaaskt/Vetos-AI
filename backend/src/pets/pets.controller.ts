import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Req,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import * as express from 'express';
import { PetsService } from './pets.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { imageUploadOptions } from '../common/image-upload';
import type { UploadedImageFile } from '../common/image-upload';
import { sendAuthenticatedImage } from '../common/send-image';

@UseGuards(JwtAuthGuard)
@Controller('pets')
export class PetsController {
  constructor(private readonly petsService: PetsService) {}

  @Post()
  create(@CurrentUser() user: any, @Body() createPetDto: any) {
    return this.petsService.create(user.clinicId, createPetDto);
  }

  @Get()
  findAll(@CurrentUser() user: any) {
    return this.petsService.findAll(user.clinicId);
  }

  @Get(':id')
  findOne(@CurrentUser() user: any, @Param('id') id: string) {
    return this.petsService.findOne(user.clinicId, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() updatePetDto: any,
  ) {
    return this.petsService.update(user.clinicId, id, updatePetDto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: any, @Param('id') id: string) {
    return this.petsService.remove(user.clinicId, id);
  }

  // ─── Foto do animal (stream autenticado, escopado pela clínica) ─────────

  @Post(':id/photo')
  @UseInterceptors(FileInterceptor('file', imageUploadOptions()))
  uploadPhoto(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @UploadedFile() file: UploadedImageFile,
  ) {
    return this.petsService.uploadPhoto(user.clinicId, id, file);
  }

  @Get(':id/photo')
  async getPhoto(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Req() req: express.Request,
    @Res() res: express.Response,
  ) {
    const image = await this.petsService.getPhotoStream(user.clinicId, id);
    sendAuthenticatedImage(req, res, image);
  }

  @Delete(':id/photo')
  deletePhoto(@CurrentUser() user: any, @Param('id') id: string) {
    return this.petsService.deletePhoto(user.clinicId, id);
  }
}
