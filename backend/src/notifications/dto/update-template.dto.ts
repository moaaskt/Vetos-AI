import { NotificationChannel } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/** PUT /notifications/templates (upsert por clínica+evento+canal). */
export class UpdateNotificationTemplateDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o evento do template.' })
  @MaxLength(80)
  event!: string;

  @IsEnum(NotificationChannel, {
    message: 'Canal inválido. Use EMAIL ou WHATSAPP.',
  })
  channel!: NotificationChannel;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  subject?: string | null;

  @IsString()
  @IsNotEmpty({ message: 'O texto do template não pode ficar vazio.' })
  @MaxLength(5000)
  body!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  metaTemplateName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  metaTemplateLang?: string;

  @IsBoolean({ message: 'Informe se o template está ativo.' })
  active!: boolean;
}
