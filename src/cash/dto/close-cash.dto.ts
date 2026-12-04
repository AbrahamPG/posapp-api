
import { IsInt, Min } from 'class-validator';

export class CloseCashDto {
  @IsInt()
  @Min(0)
  countedCashCents: number;
}
