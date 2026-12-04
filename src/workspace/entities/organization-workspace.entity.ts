import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import type { WorkspaceKey } from '../workspace.types.js';

@Entity('organization_workspaces')
@Index(
  'UQ_organization_workspaces_tenant_workspace',
  ['tenantId', 'workspaceKey'],
  { unique: true },
)
export class OrganizationWorkspace {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  tenantId: string;

  @Column({ type: 'varchar', length: 40 })
  workspaceKey: WorkspaceKey;

  @Column({ type: 'boolean', default: true })
  isEnabled: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}