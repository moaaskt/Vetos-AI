import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateVaccineProtocolDoseDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome da vacina de cada dose.' })
  @MaxLength(160)
  vaccineName!: string;

  @Type(() => Number)
  @IsInt({ message: 'A ordem da dose deve ser um número inteiro.' })
  @Min(1)
  @Max(50)
  doseOrder!: number;

  @Type(() => Number)
  @IsInt({
    message: 'O intervalo entre doses deve ser um número inteiro de dias.',
  })
  @Min(0)
  @Max(3650)
  intervalDays!: number;
}

export class CreateVaccineProtocolDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome do protocolo.' })
  @MaxLength(160)
  name!: string;

  @IsString()
  @IsNotEmpty({ message: 'Informe a espécie do protocolo.' })
  @MaxLength(40)
  species!: string;

  @IsArray({ message: 'Informe as doses do protocolo.' })
  @ArrayMinSize(1, { message: 'O protocolo precisa de pelo menos uma dose.' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateVaccineProtocolDoseDto)
  doses!: CreateVaccineProtocolDoseDto[];
}
