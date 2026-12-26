import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export const DEFAULT_MESSAGES_LIMIT = 40;
export const MAX_MESSAGES_LIMIT = 100;

export class GetMessagesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_MESSAGES_LIMIT)
  limit?: number = DEFAULT_MESSAGES_LIMIT;

  @IsOptional()
  @IsString()
  cursor?: string;
}
