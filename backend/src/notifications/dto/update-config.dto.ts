import { WhatsappProvider } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** O formulário manda string vazia para campo limpo: vira null. */
const emptyToNull = () =>
  Transform(({ value }) =>
    typeof value === 'string' && value.trim() === '' ? null : value,
  );

/** PATCH /notifications/config — parcial; segredos só entram, nunca saem. */
export class UpdateNotificationConfigDto {
  @IsOptional()
  @IsBoolean()
  emailEnabled?: boolean;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(255)
  smtpHost?: string | null;

  @IsOptional()
  @Transform(({ value }) =>
    value === '' || value === null || value === undefined
      ? null
      : Number(value),
  )
  @IsInt({ message: 'A porta SMTP deve ser um número inteiro.' })
  @Min(1)
  @Max(65535)
  smtpPort?: number | null;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(255)
  smtpUser?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  smtpPassword?: string;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(160)
  smtpFromName?: string | null;

  @IsOptional()
  @emptyToNull()
  @IsEmail({}, { message: 'E-mail remetente (SMTP) inválido.' })
  @MaxLength(254)
  smtpFromEmail?: string | null;

  @IsOptional()
  @IsBoolean()
  whatsappEnabled?: boolean;

  @IsOptional()
  @IsEnum(WhatsappProvider, { message: 'Provedor de WhatsApp inválido.' })
  whatsappProvider?: WhatsappProvider;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(80)
  metaPhoneNumberId?: string | null;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(80)
  metaWabaId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  metaAccessToken?: string;
}
