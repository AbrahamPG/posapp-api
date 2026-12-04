
import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsString,
  MaxLength,
  Matches,
} from 'class-validator';

import { PlanType } from '../plan.entity.js';

export class CreatePlanDto {
  @ApiProperty({
    description: 'Identificador único y estable del plan',
    example: 'basico',
    maxLength: 80,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  code: string;

  @ApiProperty({
    description: 'Tipo de plan',
    enum: PlanType,
    example: PlanType.STANDARD,
  })
  @IsEnum(PlanType)
  type: PlanType;
}
