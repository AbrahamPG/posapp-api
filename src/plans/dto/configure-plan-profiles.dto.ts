
import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsEnum,
  IsNotEmpty,
} from 'class-validator';

import { OperationProfile } from '../../business-profile/business-profile.entity.js';

export class ConfigurePlanProfilesDto {
  @ApiProperty({
    description: 'Perfiles operativos compatibles con esta versión',
    enum: OperationProfile,
    isArray: true,
    example: [
      OperationProfile.RESTAURANT,
      OperationProfile.GENERAL,
    ],
  })
  @IsArray()
  @ArrayUnique()
  @IsEnum(OperationProfile, { each: true })
  @IsNotEmpty({ each: true })
  profiles: OperationProfile[];
}
