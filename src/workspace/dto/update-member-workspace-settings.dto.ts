import { IsEnum, IsOptional, IsString } from 'class-validator';

import {
  type WorkspaceAccessMode,
  WorkspaceKey,
} from '../workspace.types.js';

export class UpdateMemberWorkspaceSettingsDto {
  @IsEnum(['all', 'selected'])
  accessMode: WorkspaceAccessMode;

  @IsOptional()
  @IsString()
  primaryWorkspaceKey?: WorkspaceKey | null;
}