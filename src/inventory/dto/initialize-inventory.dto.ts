
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class InitializeInventoryDto {
  @IsInt()
  @Min(0)
  initialQuantity: number;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  reason?: string;
}
