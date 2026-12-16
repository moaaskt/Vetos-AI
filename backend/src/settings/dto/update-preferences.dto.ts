import { Type } from 'class-transformer';
import {
  Allow,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'] as const;
export type DateFormatPreference = (typeof DATE_FORMATS)[number];

/**
 * Preferências de lembrete. Shape canônico persistido/devolvido:
 * {
 *   enabled: boolean,
 *   channels: Array<'EMAIL' | 'WHATSAPP'>,
 *   appointmentReminderHours: number[],  // antecedências da consulta (h)
 *   vaccineAdvanceDays: number,          // antecedência da vacina (dias)
 * }
 * Os aliases abaixo são aceitos na entrada e normalizados no service
 * (o frontend pode enviar appointmentAdvanceHours como número único).
 * A validação de tipos/valores é feita no service, com mensagens claras.
 */
export class ReminderPreferencesDto {
  @IsOptional()
  @Allow()
  enabled?: boolean;

  @IsOptional()
  @Allow()
  remindersEnabled?: boolean;

  @IsOptional()
  @Allow()
  channels?: string[];

  @IsOptional()
  @Allow()
  emailEnabled?: boolean;

  @IsOptional()
  @Allow()
  whatsappEnabled?: boolean;

  @IsOptional()
  @Allow()
  appointmentReminderHours?: number[];

  @IsOptional()
  @Allow()
  appointmentAdvanceHours?: number | number[];

  @IsOptional()
  @Allow()
  vaccineAdvanceDays?: number;

  @IsOptional()
  @Allow()
  vaccineReminderDays?: number | number[];
}

/** PATCH /settings/preferences — parcial; só o que vier é alterado. */
export class UpdatePreferencesDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  timezone?: string;

  @IsOptional()
  @IsIn(DATE_FORMATS, {
    message:
      'Formato de data inválido. Use DD/MM/YYYY, MM/DD/YYYY ou YYYY-MM-DD.',
  })
  dateFormat?: DateFormatPreference;

  @IsOptional()
  @ValidateNested()
  @Type(() => ReminderPreferencesDto)
  reminderPreferences?: ReminderPreferencesDto;
}
