
import { IsInt, Min } from 'class-validator';

export class UpdateMinimumStockDto {
  @IsInt()
  @Min(0)
  minimumStock: number;
}
