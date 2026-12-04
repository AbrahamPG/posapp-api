import { IsInt, Min } from 'class-validator';

export class OpenCashDto {
  @IsInt()
  @Min(0)
  amountCents: number;
}