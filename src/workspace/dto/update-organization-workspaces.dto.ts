import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsString,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';

import type { WorkspaceKey } from '../workspace.types.js';

class OrganizationWorkspaceItemDto {
  @IsEnum([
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
  ])
  workspaceKey: WorkspaceKey;

  @IsBoolean()
  isEnabled: boolean;
}

export class UpdateOrganizationWorkspacesDto {
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => OrganizationWorkspaceItemDto)
  workspaces: OrganizationWorkspaceItemDto[];
}