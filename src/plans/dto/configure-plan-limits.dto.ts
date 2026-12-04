
import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class PlanLimitConfigItemDto {
  @ApiProperty({
    example: 'maxBusinessPhotos',
    description: 'Identificador del límite comercial',
  })
  @IsString()
  @IsNotEmpty()
  limitKey: string;

  @ApiProperty({
    example: 15,
    description: 'Valor máximo permitido para este límite',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  value: number;
}

export class ConfigurePlanLimitsDto {
  @ApiProperty({
    type: [PlanLimitConfigItemDto],
    example: [
      { limitKey: 'maxBusinessPhotos', value: 15 },
      { limitKey: 'maxUsers', value: 10 },
      { limitKey: 'maxProducts', value: 500 },
    ],
  })
  @IsArray()
  @ArrayUnique((item: PlanLimitConfigItemDto) => item.limitKey)
  @ValidateNested({ each: true })
  @Type(() => PlanLimitConfigItemDto)
  limits: PlanLimitConfigItemDto[];
}
