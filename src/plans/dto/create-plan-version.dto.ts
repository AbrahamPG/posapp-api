
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CreatePlanVersionDto {
  @ApiProperty({
    description: 'ID del plan al que pertenece esta versión',
    example: 'a1b2c3d4-e5f6-4789-8123-456789abcdef',
  })
  @IsUUID()
  @IsNotEmpty()
  planId: string;

  @ApiProperty({
    description: 'Nombre comercial de esta versión',
    example: 'Plan Pro',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({
    description: 'Descripción comercial del plan',
    example: 'Plan para negocios con operaciones avanzadas',
  })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiProperty({
    description: 'Precio en céntimos de la moneda indicada',
    example: 15000,
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  priceCents: number;

  @ApiProperty({
    description: 'Código ISO de la moneda',
    example: 'PEN',
    default: 'PEN',
  })
  @IsString()
  @IsNotEmpty()
  currencyCode: string;

  @ApiProperty({
    description: 'Duración comercial en días',
    example: 30,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  billingPeriodDays: number;
}
