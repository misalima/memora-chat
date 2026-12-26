import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const emptyToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
};

export class UpdateProfileDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'Informe seu nome' })
  @MaxLength(80, { message: 'O nome deve ter no máximo 80 caracteres' })
  firstName?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'Informe seu sobrenome' })
  @MaxLength(80, { message: 'O sobrenome deve ter no máximo 80 caracteres' })
  lastName?: string;

  @IsOptional()
  @IsBoolean({ message: 'memoryEnabled deve ser verdadeiro ou falso' })
  memoryEnabled?: boolean;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(1000, {
    message: 'As instruções personalizadas devem ter no máximo 1000 caracteres',
  })
  customInstructions?: string | null;
}
