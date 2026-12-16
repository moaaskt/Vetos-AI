import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RequestMagicLinkDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class VerifyMagicLinkDto {
  @IsString()
  @MinLength(32)
  @MaxLength(512)
  token!: string;
}

export class RefreshTutorSessionDto {
  @IsString()
  @MinLength(32)
  @MaxLength(512)
  refreshToken!: string;
}

export class LogoutTutorSessionDto {
  @IsString()
  @MinLength(32)
  @MaxLength(512)
  refreshToken!: string;
}
