import { IsString, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @MinLength(1, { message: 'Informe a senha atual' })
  @MaxLength(72, { message: 'A senha deve ter no máximo 72 caracteres' })
  currentPassword!: string;

  @IsString()
  @MinLength(6, { message: 'A nova senha deve ter pelo menos 6 caracteres' })
  @MaxLength(72, { message: 'A senha deve ter no máximo 72 caracteres' })
  newPassword!: string;
}
