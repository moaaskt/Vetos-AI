import {
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/** PATCH /auth/change-password (usuário autenticado). */
export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe a senha atual.' })
  currentPassword!: string;

  @IsString()
  @MinLength(8, {
    message: 'A nova senha precisa ter pelo menos 8 caracteres.',
  })
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message:
      'A nova senha precisa ter letra maiúscula, letra minúscula e número.',
  })
  newPassword!: string;
}
