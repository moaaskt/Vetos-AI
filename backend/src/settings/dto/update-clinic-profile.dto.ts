import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/** Horário de um dia da semana. `open=false` = fechado naquele dia. */
export class DayHoursDto {
  @IsBoolean({ message: 'Informe se a clínica abre neste dia (open).' })
  open!: boolean;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'Horário de abertura inválido. Use o formato HH:mm.',
  })
  opensAt?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'Horário de fechamento inválido. Use o formato HH:mm.',
  })
  closesAt?: string | null;
}

/**
 * Horários de funcionamento por dia da semana.
 * Shape canônico (mesmo do frontend): objeto com chaves monday..sunday.
 */
export class OpeningHoursDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => DayHoursDto)
  monday?: DayHoursDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DayHoursDto)
  tuesday?: DayHoursDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DayHoursDto)
  wednesday?: DayHoursDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DayHoursDto)
  thursday?: DayHoursDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DayHoursDto)
  friday?: DayHoursDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DayHoursDto)
  saturday?: DayHoursDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DayHoursDto)
  sunday?: DayHoursDto;
}

/** Formulário pode mandar string vazia para campo limpo: vira null. */
const emptyToNull = () =>
  Transform(({ value }) =>
    typeof value === 'string' && value.trim() === '' ? null : value,
  );

/**
 * PATCH /settings/profile — todos os campos opcionais; `null` limpa o campo.
 * clinicId/logoKey/id nunca são aceitos do cliente (whitelist +
 * forbidNonWhitelisted no controller).
 */
export class UpdateClinicProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @emptyToNull()
  @IsEmail({}, { message: 'E-mail da clínica inválido.' })
  @MaxLength(254)
  email?: string | null;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(300)
  website?: string | null;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(20)
  postalCode?: string | null;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(200)
  street?: string | null;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(30)
  number?: string | null;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(120)
  complement?: string | null;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(120)
  neighborhood?: string | null;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(120)
  city?: string | null;

  @IsOptional()
  @emptyToNull()
  @IsString()
  @MaxLength(2)
  state?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => OpeningHoursDto)
  openingHours?: OpeningHoursDto | null;
}
