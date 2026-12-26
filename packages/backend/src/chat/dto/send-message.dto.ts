import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export const MAX_MESSAGE_LENGTH = 4000;

export class SendMessageDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'A mensagem deve ser um texto' })
  @IsNotEmpty({ message: 'A mensagem não pode estar vazia' })
  @MaxLength(MAX_MESSAGE_LENGTH, {
    message: `A mensagem deve ter no máximo ${MAX_MESSAGE_LENGTH} caracteres`,
  })
  content!: string;

  @IsString()
  @IsOptional()
  conversationId?: string;
}
