
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { InventoryMovementType } from '../inventory-movement.entity.js';

export class CreateInventoryMovementDto {
  @IsEnum(InventoryMovementType)
  type: InventoryMovementType;

  @IsInt()
  quantity: number;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  reason?: string;
}
