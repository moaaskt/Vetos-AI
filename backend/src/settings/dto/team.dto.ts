import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/** Papéis que um ADMIN pode conceder pela tela de Equipe (nunca SUPERADMIN). */
export const TEAM_ROLES = ['ADMIN', 'STAFF'] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

/** POST /settings/team/invite */
export class InviteTeamMemberDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome do membro da equipe.' })
  @MaxLength(160)
  name!: string;

  @IsEmail({}, { message: 'E-mail inválido.' })
  @MaxLength(254)
  email!: string;

  @IsIn(TEAM_ROLES, {
    message: 'Papel inválido. Use ADMIN ou STAFF.',
  })
  role!: TeamRole;
}

/** PATCH /settings/team/:id — parcial. */
export class UpdateTeamMemberDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'O nome não pode ficar vazio.' })
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsIn(TEAM_ROLES, {
    message: 'Papel inválido. Use ADMIN ou STAFF.',
  })
  role?: TeamRole;

  @IsOptional()
  @IsBoolean({ message: 'isActive deve ser verdadeiro ou falso.' })
  isActive?: boolean;
}
