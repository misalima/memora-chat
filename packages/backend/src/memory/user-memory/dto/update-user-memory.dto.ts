import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  USER_MEMORY_CATEGORIES,
  type UserMemoryCategory,
} from '../user-memory.types';
import { USER_MEMORY_LIMITS } from '../user-memory.constants';

export class UpdateUserMemoryDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsNotEmpty({ message: 'A memória não pode ficar vazia' })
  @MaxLength(USER_MEMORY_LIMITS.maxContentLength, {
    message: `A memória pode ter no máximo ${USER_MEMORY_LIMITS.maxContentLength} caracteres`,
  })
  content?: string;

  @IsOptional()
  @IsIn([...USER_MEMORY_CATEGORIES], { message: 'Categoria inválida' })
  category?: UserMemoryCategory;
}
