import { Type } from "class-transformer";
import {
  IsEnum,
  IsInt,
  IsOptional,
  Min,
} from "class-validator";

import { OrderStatus } from "../order.entity.js";

export enum OrdersFilter {
  PENDING = "PENDING",
  ACTIVE = "ACTIVE",
  HISTORY = "HISTORY",
}

export class FindOrdersDto {
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @IsOptional()
  @IsEnum(OrdersFilter)
  filter?: OrdersFilter;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;
}