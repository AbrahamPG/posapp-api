import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import {
  type WorkspaceAccessMode,
  WorkspaceKey,
} from '../workspace.types.js';

@Entity('member_workspace_settings')
@Index(
  'UQ_member_workspace_settings_tenant_member',
  ['tenantId', 'memberId'],
  { unique: true },
)
export class MemberWorkspaceSettings {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  tenantId: string;

  // ID de la membresía de Better Auth, no del usuario.
  @Column({ type: 'text' })
  memberId: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: 'all',
  })
  accessMode: WorkspaceAccessMode;

  @Column({ type: 'varchar', length: 40, nullable: true })
  primaryWorkspaceKey: WorkspaceKey | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}