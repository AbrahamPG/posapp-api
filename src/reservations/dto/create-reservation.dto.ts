
import {
  IsDateString,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateReservationDto {
  @IsUUID()
  businessProfileId: string;

  @IsUUID()
  productId: string;

  @IsString()
  @MaxLength(120)
  customerName: string;

  @IsString()
  @MaxLength(30)
  customerPhone: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  customerEmail?: string;

  @IsDateString()
  startAt: string;

  @IsOptional()
  @IsDateString()
  endAt?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  partySize?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
