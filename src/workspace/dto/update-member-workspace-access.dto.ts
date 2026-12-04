import {
  ArrayUnique,
  IsArray,
  IsEnum,
} from 'class-validator';

import { WorkspaceKey } from '../workspace.types.js';

export class UpdateMemberWorkspaceAccessDto {
  @IsArray()
  @ArrayUnique()
  @IsEnum(
    [
      'sales',
      'cash',
      'orders',
      'reservations',
      'inventory',
      'kitchen',
      'reception',
      'rooms',
      'tours',
      'departures',
      'customers',
      'products',
      'appointments',
    ],
    { each: true },
  )
  workspaceKeys: WorkspaceKey[];
}