
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsString,
  ValidateNested,
} from 'class-validator';

class PlanFeatureConfigItemDto {
  @ApiProperty({
    example: 'pos',
    description: 'Clave de la feature registrada en el catálogo',
  })
  @IsString()
  @IsNotEmpty()
  featureKey: string;

  @ApiProperty({
    example: true,
    description: 'Indica si esta versión incluye la feature',
  })
  @IsBoolean()
  value: boolean;
}

export class ConfigurePlanFeaturesDto {
  @ApiProperty({
    type: [PlanFeatureConfigItemDto],
    example: [
      { featureKey: 'pos', value: true },
      { featureKey: 'inventory', value: true },
      { featureKey: 'reservations', value: false },
    ],
  })
  @IsArray()
  @ArrayUnique((item: PlanFeatureConfigItemDto) => item.featureKey)
  @ValidateNested({ each: true })
  @Type(() => PlanFeatureConfigItemDto)
  features: PlanFeatureConfigItemDto[];
}
