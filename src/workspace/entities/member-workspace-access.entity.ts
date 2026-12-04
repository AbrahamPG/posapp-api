import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

import type { WorkspaceKey } from '../workspace.types.js';

@Entity('member_workspace_access')
@Index(
  'UQ_member_workspace_access_tenant_member_workspace',
  ['tenantId', 'memberId', 'workspaceKey'],
  { unique: true },
)
export class MemberWorkspaceAccess {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  tenantId: string;

  // ID de la membresía de Better Auth.
  @Column({ type: 'text' })
  memberId: string;

  @Column({ type: 'varchar', length: 40 })
  workspaceKey: WorkspaceKey;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}