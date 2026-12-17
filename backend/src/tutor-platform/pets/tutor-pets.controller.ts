import { Controller, Get, Param, Req, Res, UseGuards } from '@nestjs/common';
import * as express from 'express';
import { sendAuthenticatedImage } from '../../common/send-image';
import { TutorPortalAuthGuard } from '../auth/guards/tutor-portal-auth.guard';
import { CurrentTutor } from '../auth/decorators/current-tutor.decorator';
import type { CurrentTutorPayload } from '../auth/decorators/current-tutor.decorator';
import { TutorPetsService } from './tutor-pets.service';
import { TimelineService } from '../timeline/timeline.service';

@Controller('tutor/pets')
@UseGuards(TutorPortalAuthGuard)
export class TutorPetsController {
  constructor(
    private readonly tutorPetsService: TutorPetsService,
    private readonly timelineService: TimelineService,
  ) {}

  @Get()
  async getPets(@CurrentTutor() tutorContext: CurrentTutorPayload) {
    return this.tutorPetsService.getPets(tutorContext.allowedPetIds);
  }

  @Get(':id')
  async getPetDetails(
    @Param('id') id: string,
    @CurrentTutor() tutorContext: CurrentTutorPayload,
  ) {
    return this.tutorPetsService.getPetDetails(id, tutorContext.allowedPetIds);
  }

  @Get(':id/timeline')
  async getPetTimeline(
    @Param('id') id: string,
    @CurrentTutor() tutorContext: CurrentTutorPayload,
  ) {
    // Valida posse (404 se o pet não é do tutor) antes de montar a timeline.
    await this.tutorPetsService.getPetDetails(id, tutorContext.allowedPetIds);
    return this.timelineService.getTimeline(id);
  }

  /** Foto do pet: stream autenticado (buscar via blob com o Bearer do tutor). */
  @Get(':id/photo')
  async getPetPhoto(
    @Param('id') id: string,
    @CurrentTutor() tutorContext: CurrentTutorPayload,
    @Req() req: express.Request,
    @Res() res: express.Response,
  ) {
    const image = await this.tutorPetsService.getPetPhotoStream(
      id,
      tutorContext.allowedPetIds,
    );
    sendAuthenticatedImage(req, res, image);
  }

  /** Download de exame/anexo visível ao tutor (blob autenticado). */
  @Get(':id/attachments/:attachmentId/download')
  async downloadAttachment(
    @Param('id') id: string,
    @Param('attachmentId') attachmentId: string,
    @CurrentTutor() tutorContext: CurrentTutorPayload,
    @Res() res: express.Response,
  ) {
    const { stream, mimeType, originalFileName } =
      await this.tutorPetsService.getAttachmentDownloadStream(
        id,
        attachmentId,
        tutorContext.allowedPetIds,
      );
    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': `attachment; filename="${encodeURIComponent(originalFileName)}"`,
      'Cache-Control': 'private, no-store',
    });
    stream.pipe(res);
  }
}
