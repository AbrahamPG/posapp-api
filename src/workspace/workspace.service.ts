import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';

import { DataSource, Repository } from 'typeorm';

import { OrganizationWorkspace } from './entities/organization-workspace.entity.js';
import { MemberWorkspaceSettings } from './entities/member-workspace-settings.entity.js';
import { MemberWorkspaceAccess } from './entities/member-workspace-access.entity.js';

import { WORKSPACE_PROFILES } from './workspace.constants.js';

import {
  OperationProfile,
  WorkspaceAccessMode,
  WorkspaceKey,
} from './workspace.types.js';

@Injectable()
export class WorkspaceService {
  constructor(
    private readonly dataSource: DataSource,

    @InjectRepository(OrganizationWorkspace)
    private readonly organizationWorkspaceRepository: Repository<OrganizationWorkspace>,

    @InjectRepository(MemberWorkspaceSettings)
    private readonly memberWorkspaceSettingsRepository: Repository<MemberWorkspaceSettings>,

    @InjectRepository(MemberWorkspaceAccess)
    private readonly memberWorkspaceAccessRepository: Repository<MemberWorkspaceAccess>,
  ) {}

  // Crear los espacios iniciales de una organización.
  
  // Crear o sincronizar los espacios de una organización.
  async initializeOrganizationWorkspaces(
    tenantId: string,
    operationProfile: OperationProfile,
  ): Promise<OrganizationWorkspace[]> {
    const workspaceKeys = WORKSPACE_PROFILES[operationProfile];

    if (!workspaceKeys) {
      throw new BadRequestException('Perfil operativo no válido');
    }

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(OrganizationWorkspace);
      const settingsRepository =
        manager.getRepository(MemberWorkspaceSettings);

      const existing = await repository.find({
        where: { tenantId },
      });

      const enabledKeys = new Set(workspaceKeys);

      // Crear los espacios que todavía no existen.
      const existingKeys = new Set(
        existing.map((workspace) => workspace.workspaceKey),
      );

      const newWorkspaces = workspaceKeys
        .filter((key) => !existingKeys.has(key))
        .map((workspaceKey) =>
          repository.create({
            tenantId,
            workspaceKey,
            isEnabled: true,
          }),
        );

      if (newWorkspaces.length > 0) {
        await repository.save(newWorkspaces);
      }

      // Habilitar o deshabilitar los espacios según el nuevo perfil.
      for (const workspace of existing) {
        workspace.isEnabled = enabledKeys.has(
          workspace.workspaceKey as WorkspaceKey,
        );
      }

      if (existing.length > 0) {
        await repository.save(existing);
      }

      // Limpiar espacios principales que hayan quedado deshabilitados.
      const disabledKeys = existing
        .filter(
          (workspace) =>
            !enabledKeys.has(workspace.workspaceKey as WorkspaceKey),
        )
        .map((workspace) => workspace.workspaceKey);

      if (disabledKeys.length > 0) {
        await settingsRepository
          .createQueryBuilder()
          .update(MemberWorkspaceSettings)
          .set({ primaryWorkspaceKey: null })
          .where('tenantId = :tenantId', { tenantId })
          .andWhere('primaryWorkspaceKey IN (:...disabledKeys)', {
            disabledKeys,
          })
          .execute();
      }

      return repository.find({
        where: { tenantId },
        order: { workspaceKey: 'ASC' },
      });
    });
  }

  // Consultar los espacios de una organización.
  async getOrganizationWorkspaces(
    tenantId: string,
  ): Promise<OrganizationWorkspace[]> {
    return this.organizationWorkspaceRepository.find({
      where: { tenantId },
      order: { workspaceKey: 'ASC' },
    });
  }

  // Habilitar o deshabilitar un Workspace.
  async setWorkspaceEnabled(
    tenantId: string,
    workspaceKey: WorkspaceKey,
    isEnabled: boolean,
  ): Promise<OrganizationWorkspace> {
    const workspace = await this.organizationWorkspaceRepository.findOne({
      where: { tenantId, workspaceKey },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace no encontrado');
    }

    if (!isEnabled) {
      const settings = await this.memberWorkspaceSettingsRepository.find({
        where: { tenantId, primaryWorkspaceKey: workspaceKey },
      });

      for (const setting of settings) {
        setting.primaryWorkspaceKey = null;
      }

      if (settings.length > 0) {
        await this.memberWorkspaceSettingsRepository.save(settings);
      }
    }

    workspace.isEnabled = isEnabled;

    return this.organizationWorkspaceRepository.save(workspace);
  }

  // Consultar la configuración de un miembro.
  async getMemberSettings(
    tenantId: string,
    memberId: string,
  ): Promise<MemberWorkspaceSettings | null> {
    return this.memberWorkspaceSettingsRepository.findOne({
      where: { tenantId, memberId },
    });
  }

  // Configurar acceso general o seleccionado.
  async updateMemberSettings(
    tenantId: string,
    memberId: string,
    accessMode: WorkspaceAccessMode,
    primaryWorkspaceKey: WorkspaceKey | null,
  ): Promise<MemberWorkspaceSettings> {
    if (primaryWorkspaceKey) {
      const primaryWorkspace =
        await this.organizationWorkspaceRepository.findOne({
          where: {
            tenantId,
            workspaceKey: primaryWorkspaceKey,
            isEnabled: true,
          },
        });

      if (!primaryWorkspace) {
        throw new BadRequestException(
          'El Workspace principal no está habilitado',
        );
      }
    }

    return this.dataSource.transaction(async (manager) => {
      const settingsRepository =
        manager.getRepository(MemberWorkspaceSettings);

      const accessRepository =
        manager.getRepository(MemberWorkspaceAccess);

      let settings = await settingsRepository.findOne({
        where: { tenantId, memberId },
      });

      if (!settings) {
        settings = settingsRepository.create({
          tenantId,
          memberId,
        });
      }

      settings.accessMode = accessMode;
      settings.primaryWorkspaceKey = primaryWorkspaceKey;

      const savedSettings = await settingsRepository.save(settings);

      // Si vuelve al acceso general, eliminamos restricciones anteriores.
      if (accessMode === 'all') {
        await accessRepository.delete({ tenantId, memberId });
      }

      return savedSettings;
    });
  }

  // Asignar Workspaces concretos a un miembro.
  async updateMemberWorkspaceAccess(
    tenantId: string,
    memberId: string,
    workspaceKeys: WorkspaceKey[],
  ): Promise<MemberWorkspaceAccess[]> {
    const settings = await this.memberWorkspaceSettingsRepository.findOne({
      where: { tenantId, memberId },
    });

    if (!settings || settings.accessMode !== 'selected') {
      throw new BadRequestException(
        'El miembro debe tener acceso seleccionado',
      );
    }

    const enabledWorkspaces =
      await this.organizationWorkspaceRepository.find({
        where: {
          tenantId,
          isEnabled: true,
        },
      });

    const enabledKeys = new Set(
      enabledWorkspaces.map((workspace) => workspace.workspaceKey),
    );

    for (const key of workspaceKeys) {
      if (!enabledKeys.has(key)) {
        throw new BadRequestException(
          `El Workspace ${key} no está habilitado para esta organización`,
        );
      }
    }

    if (
      settings.primaryWorkspaceKey &&
      !workspaceKeys.includes(settings.primaryWorkspaceKey)
    ) {
      throw new BadRequestException(
        'El Workspace principal debe estar entre los espacios asignados',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(MemberWorkspaceAccess);

      await repository.delete({ tenantId, memberId });

      if (workspaceKeys.length === 0) {
        return [];
      }

      const records = workspaceKeys.map((workspaceKey) =>
        repository.create({
          tenantId,
          memberId,
          workspaceKey,
        }),
      );

      return repository.save(records);
    });
  }

  async updateMemberWorkspaceConfiguration(
  tenantId: string,
  actorUserId: string,
  memberId: string,
  accessMode: WorkspaceAccessMode,
  workspaceKeys: WorkspaceKey[],
  primaryWorkspaceKey: WorkspaceKey | null,
  ) {

    // Verificar que quien realiza la operación sea owner o admin.
const actorResult = await this.dataSource.query(
  `SELECT role
   FROM "member"
   WHERE "userId" = $1
   AND "organizationId" = $2
   LIMIT 1`,
  [actorUserId, tenantId],
);

const actorRole = actorResult[0]?.role;

if (!["owner", "admin"].includes(actorRole)) {
  throw new ForbiddenException(
    "No tienes permiso para modificar los accesos del equipo",
  );
}

// Verificar que el miembro objetivo pertenezca a la organización.
const targetResult = await this.dataSource.query(
  `SELECT role
   FROM "member"
   WHERE id = $1
   AND "organizationId" = $2
   LIMIT 1`,
  [memberId, tenantId],
);

const targetRole = targetResult[0]?.role;

if (!targetRole) {
  throw new NotFoundException("Miembro no encontrado");
}

// Un administrador solamente puede modificar miembros.
if (
  actorRole === "admin" &&
  targetRole !== "member"
) {
  throw new ForbiddenException(
    "Solo puedes modificar los accesos de miembros",
  );
}
  // Validar espacios habilitados.
  const enabledWorkspaces =
    await this.organizationWorkspaceRepository.find({
      where: {
        tenantId,
        isEnabled: true,
      },
    });

  const enabledKeys = new Set(
    enabledWorkspaces.map((workspace) => workspace.workspaceKey),
  );

  if (accessMode === 'selected') {
    for (const key of workspaceKeys) {
      if (!enabledKeys.has(key)) {
        throw new BadRequestException(
          `El Workspace ${key} no está habilitado para esta organización`,
        );
      }
    }

    if (workspaceKeys.length === 0) {
      throw new BadRequestException(
        'Debes asignar al menos un espacio de trabajo',
      );
    }

    if (
      !primaryWorkspaceKey ||
      !workspaceKeys.includes(primaryWorkspaceKey)
    ) {
      throw new BadRequestException(
        'El Workspace principal debe estar entre los espacios asignados',
      );
    }
  }

  if (
    accessMode === 'all' &&
    primaryWorkspaceKey &&
    !enabledKeys.has(primaryWorkspaceKey)
  ) {
    throw new BadRequestException(
      'El Workspace principal no está habilitado',
    );
  }

  return this.dataSource.transaction(async (manager) => {
    const settingsRepository =
      manager.getRepository(MemberWorkspaceSettings);

    const accessRepository =
      manager.getRepository(MemberWorkspaceAccess);

    let settings = await settingsRepository.findOne({
      where: { tenantId, memberId },
    });

    if (!settings) {
      settings = settingsRepository.create({
        tenantId,
        memberId,
      });
    }

    settings.accessMode = accessMode;
    settings.primaryWorkspaceKey = primaryWorkspaceKey;

    const savedSettings = await settingsRepository.save(settings);

    // Reemplazar las asignaciones anteriores.
    await accessRepository.delete({ tenantId, memberId });

    if (accessMode === 'selected') {
      const records = workspaceKeys.map((workspaceKey) =>
        accessRepository.create({
          tenantId,
          memberId,
          workspaceKey,
        }),
      );

      await accessRepository.save(records);
    }

    return {
      ...savedSettings,
      workspaceKeys:
        accessMode === 'all' ? enabledWorkspaces.map((w) => w.workspaceKey) : workspaceKeys,
    };
  });
  }

  async getMemberWorkspaceConfiguration(
  tenantId: string,
  memberId: string,
  actorUserId: string,
  ) {
    // Verificar que quien consulta sea owner o admin.
    const actorResult = await this.dataSource.query(
      `SELECT role
      FROM "member"
      WHERE "userId" = $1
      AND "organizationId" = $2
      LIMIT 1`,
      [actorUserId, tenantId],
    );

    const actorRole = actorResult[0]?.role;

    if (!['owner', 'admin'].includes(actorRole)) {
      throw new ForbiddenException(
        'No tienes permiso para consultar los accesos del equipo',
      );
    }

    // Verificar que el miembro pertenezca a la organización.
    const targetResult = await this.dataSource.query(
      `SELECT id
      FROM "member"
      WHERE id = $1
      AND "organizationId" = $2
      LIMIT 1`,
      [memberId, tenantId],
    );

    if (!targetResult[0]) {
      throw new NotFoundException('Miembro no encontrado');
    }

    const settings = await this.memberWorkspaceSettingsRepository.findOne({
      where: { tenantId, memberId },
    });

    const enabledWorkspaces =
      await this.organizationWorkspaceRepository.find({
        where: { tenantId, isEnabled: true },
        order: { workspaceKey: 'ASC' },
      });

    // Sin configuración personalizada, el acceso es general.
    if (!settings || settings.accessMode === 'all') {
      return {
        accessMode: 'all' as const,
        workspaceKeys: enabledWorkspaces.map((workspace) => workspace.workspaceKey),
        primaryWorkspaceKey: settings?.primaryWorkspaceKey ?? null,
      };
    }

    const accesses = await this.memberWorkspaceAccessRepository.find({
      where: { tenantId, memberId },
    });

    return {
      accessMode: 'selected' as const,
      workspaceKeys: accesses.map((access) => access.workspaceKey),
      primaryWorkspaceKey: settings.primaryWorkspaceKey,
    };
  }

  async clearCleanableInvitations(
  tenantId: string,
  actorUserId: string,
) {
  const actorResult = await this.dataSource.query(
    `
      SELECT role
      FROM "member"
      WHERE "userId" = $1
        AND "organizationId" = $2
      LIMIT 1
    `,
    [actorUserId, tenantId],
  );

  const actorRole = actorResult[0]?.role;

  if (!["owner", "admin"].includes(actorRole)) {
    throw new ForbiddenException(
      "No tienes permisos para limpiar el historial de invitaciones.",
    );
  }

  const deletedInvitations = await this.dataSource.query(
    `
      DELETE FROM "invitation"
      WHERE "organizationId" = $1
        AND (
          status IN ('accepted', 'canceled', 'cancelled')
          OR "expiresAt" <= NOW()
        )
      RETURNING id
    `,
    [tenantId],
  );

  return {
    deletedCount: deletedInvitations.length,
    message: "Historial de invitaciones limpiado correctamente.",
  };
}

  // Verificar acceso de un miembro a un Workspace.
  async canAccessWorkspace(
    tenantId: string,
    memberId: string,
    workspaceKey: WorkspaceKey,
  ): Promise<boolean> {
    const workspace = await this.organizationWorkspaceRepository.findOne({
      where: {
        tenantId,
        workspaceKey,
        isEnabled: true,
      },
    });

    if (!workspace) {
      return false;
    }

    const settings = await this.memberWorkspaceSettingsRepository.findOne({
      where: { tenantId, memberId },
    });

    // Sin configuración personalizada: acceso general.
    if (!settings || settings.accessMode === 'all') {
      return true;
    }

    const access = await this.memberWorkspaceAccessRepository.findOne({
      where: {
        tenantId,
        memberId,
        workspaceKey,
      },
    });

    return access !== null;
  }

  async getMyWorkspaceConfiguration(
    tenantId: string,
    userId: string,
  ) {
    // Identificar la membresía del usuario en la organización activa.
    const memberResult = await this.dataSource.query(
      `
        SELECT id
        FROM "member"
        WHERE "userId" = $1
          AND "organizationId" = $2
        LIMIT 1
      `,
      [userId, tenantId],
    );

    const memberId = memberResult[0]?.id;

    if (!memberId) {
      throw new ForbiddenException(
        'No perteneces a esta organización',
      );
    }

    const settings = await this.memberWorkspaceSettingsRepository.findOne({
      where: { tenantId, memberId },
    });

    const enabledWorkspaces =
      await this.organizationWorkspaceRepository.find({
        where: {
          tenantId,
          isEnabled: true,
        },
        order: { workspaceKey: 'ASC' },
      });

    // Sin configuración personalizada: acceso general.
    if (!settings || settings.accessMode === 'all') {
      const workspaceKeys = enabledWorkspaces.map(
        (workspace) => workspace.workspaceKey,
      );

      return {
        accessMode: 'all' as const,
        workspaceKeys,
        primaryWorkspaceKey:
          settings?.primaryWorkspaceKey &&
          workspaceKeys.includes(settings.primaryWorkspaceKey)
            ? settings.primaryWorkspaceKey
            : null,
      };
    }

    const accesses = await this.memberWorkspaceAccessRepository.find({
      where: { tenantId, memberId },
    });

    const workspaceKeys = accesses
      .map((access) => access.workspaceKey)
      .filter((key) =>
        enabledWorkspaces.some(
          (workspace) => workspace.workspaceKey === key,
        ),
      );

    return {
      accessMode: 'selected' as const,
      workspaceKeys,
      primaryWorkspaceKey:
        settings.primaryWorkspaceKey &&
        workspaceKeys.includes(settings.primaryWorkspaceKey)
          ? settings.primaryWorkspaceKey
          : null,
    };
  }

  async assertWorkspaceAccess(
    tenantId: string,
    userId: string,
    workspaceKey: WorkspaceKey,
  ): Promise<void> {
    const memberResult = await this.dataSource.query(
      `
        SELECT id, role
        FROM "member"
        WHERE "userId" = $1
          AND "organizationId" = $2
        LIMIT 1
      `,
      [userId, tenantId],
    );

    const member = memberResult[0];

    if (!member) {
      throw new ForbiddenException(
        'No perteneces a esta organización',
      );
    }

    // El dueño y administrador conservan acceso general.
    if (['owner', 'admin'].includes(member.role)) {
      const workspace = await this.organizationWorkspaceRepository.findOne({
        where: {
          tenantId,
          workspaceKey,
          isEnabled: true,
        },
      });

      if (!workspace) {
        throw new ForbiddenException(
          'Este espacio de trabajo no está habilitado',
        );
      }

      return;
    }

    const hasAccess = await this.canAccessWorkspace(
      tenantId,
      member.id,
      workspaceKey,
    );

    if (!hasAccess) {
      throw new ForbiddenException(
        'No tienes acceso a este espacio de trabajo',
      );
    }
  }
}