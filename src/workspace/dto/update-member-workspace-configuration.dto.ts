import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  ArrayUnique,
} from 'class-validator';

import type {
  WorkspaceAccessMode,
  WorkspaceKey,
} from '../workspace.types.js';

export class UpdateMemberWorkspaceConfigurationDto {
  @IsIn(['all', 'selected'])
  accessMode: WorkspaceAccessMode;

  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  workspaceKeys: WorkspaceKey[];

  @IsOptional()
  @IsString()
  primaryWorkspaceKey: WorkspaceKey | null;
}