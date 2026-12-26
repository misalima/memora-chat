import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class RegisterDto {
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'E-mail inválido' })
  email!: string;

  @IsString()
  @MinLength(6, { message: 'A senha deve ter pelo menos 6 caracteres' })
  @MaxLength(72, { message: 'A senha deve ter no máximo 72 caracteres' })
  password!: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'Informe seu nome' })
  @MaxLength(80, { message: 'O nome deve ter no máximo 80 caracteres' })
  firstName!: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'Informe seu sobrenome' })
  @MaxLength(80, { message: 'O sobrenome deve ter no máximo 80 caracteres' })
  lastName!: string;
}
