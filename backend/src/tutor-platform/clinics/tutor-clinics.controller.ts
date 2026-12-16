import { Controller, Get, Param, Req, Res, UseGuards } from '@nestjs/common';
import * as express from 'express';
import { sendAuthenticatedImage } from '../../common/send-image';
import { TutorPortalAuthGuard } from '../auth/guards/tutor-portal-auth.guard';
import { CurrentTutor } from '../auth/decorators/current-tutor.decorator';
import type { CurrentTutorPayload } from '../auth/decorators/current-tutor.decorator';
import { TutorPetsService } from '../pets/tutor-pets.service';

/**
 * Logo da clínica para o tutor: stream autenticado, só para clínicas
 * vinculadas ao tutor (allowedClinicIds derivado do banco no guard).
 * O clinicId vem de `clinic.id` em GET /tutor/pets e /tutor/pets/:id.
 */
@Controller('tutor/clinics')
@UseGuards(TutorPortalAuthGuard)
export class TutorClinicsController {
  constructor(private readonly tutorPetsService: TutorPetsService) {}

  @Get(':clinicId/logo')
  async getClinicLogo(
    @Param('clinicId') clinicId: string,
    @CurrentTutor() tutorContext: CurrentTutorPayload,
    @Req() req: express.Request,
    @Res() res: express.Response,
  ) {
    const image = await this.tutorPetsService.getClinicLogoStream(
      clinicId,
      tutorContext.allowedClinicIds,
    );
    sendAuthenticatedImage(req, res, image);
  }
}
