
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { CreatePlanDto } from './dto/create-plan.dto.js';
import { CreatePlanVersionDto } from './dto/create-plan-version.dto.js';
import { FEATURE_CATALOG } from '../features/feature.catalog.js';
import { ConfigurePlanFeaturesDto } from './dto/configure-plan-feature.dto.js'; 
import { PlanVersionFeature } from './plan-version-feature.entity.js';
import { ConfigurePlanLimitsDto } from './dto/configure-plan-limits.dto.js';
import { PlanVersionLimit } from './plan-version-limit.entity.js';
import { PLAN_LIMIT_CATALOG } from './plan-limit.catalog.js';
import { ConfigurePlanProfilesDto } from './dto/configure-plan-profiles.dto.js';
import { PlanVersionBusinessProfile } from './plan-version-business-profile.entity.js';
import {
  BusinessProfile,
  OperationProfile,
} from '../business-profile/business-profile.entity.js';

import { Plan, PlanType } from './plan.entity.js';
import {
  PlanVersion,
  PlanVersionStatus,
} from './plan-version.entity.js';

@Injectable()
export class PlansService {
  constructor(
    @InjectRepository(Plan)
    private readonly plansRepository: Repository<Plan>,

    private readonly dataSource: DataSource,
  ) {}

  async createStandardPlan(dto: CreatePlanDto): Promise<Plan> {
    if (dto.type !== PlanType.STANDARD) {
      throw new BadRequestException(
        'El tipo de plan debe ser standard',
      );
    }

    return this.createPlan(dto, null);
  }

  async createCustomPlan(
    dto: CreatePlanDto,
    organizationId: string,
  ): Promise<Plan> {
    if (dto.type !== PlanType.CUSTOM) {
      throw new BadRequestException(
        'El tipo de plan debe ser custom',
      );
    }

    if (!organizationId?.trim()) {
      throw new BadRequestException(
        'La organización es obligatoria para un plan personalizado',
      );
    }

    return this.createPlan(dto, organizationId);
  }

  private async createPlan(
    dto: CreatePlanDto,
    organizationId: string | null,
  ): Promise<Plan> {
    const existingPlan = await this.plansRepository.findOne({
      where: { code: dto.code },
    });

    if (existingPlan) {
      throw new ConflictException(
        'Ya existe un plan con este código',
      );
    }

    const plan = this.plansRepository.create({
      code: dto.code,
      type: dto.type,
      organizationId,
      isActive: true,
    });

    try {
      return await this.plansRepository.save(plan);
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException(
          'Ya existe un plan con este código',
        );
      }

      throw error;
    }
  }

  async createPlanVersion(
    dto: CreatePlanVersionDto,
  ): Promise<PlanVersion> {
    return this.dataSource.transaction(async (manager) => {
      const plansRepository = manager.getRepository(Plan);
      const versionsRepository = manager.getRepository(PlanVersion);

      const plan = await plansRepository.findOne({
        where: { id: dto.planId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!plan) {
        throw new NotFoundException(
          'El plan solicitado no existe',
        );
      }

      if (!plan.isActive) {
        throw new ConflictException(
          'No se pueden crear versiones de un plan inactivo',
        );
      }

      const latestVersion = await versionsRepository.findOne({
        where: { planId: plan.id },
        order: { version: 'DESC' },
      });

      const nextVersion = (latestVersion?.version ?? 0) + 1;

      const planVersion = versionsRepository.create({
        planId: plan.id,
        version: nextVersion,
        name: dto.name,
        description: dto.description ?? null,
        priceCents: dto.priceCents,
        currencyCode: dto.currencyCode,
        billingPeriodDays: dto.billingPeriodDays,
        status: PlanVersionStatus.DRAFT,
        publishedAt: null,
      });

      return versionsRepository.save(planVersion);
    });
  }


async configurePlanFeatures(
  planVersionId: string,
  dto: ConfigurePlanFeaturesDto,
): Promise<PlanVersionFeature[]> {
  return this.dataSource.transaction(async (manager) => {
    const versionsRepository = manager.getRepository(PlanVersion);
    const featuresRepository = manager.getRepository(PlanVersionFeature);

    const version = await versionsRepository.findOne({
      where: { id: planVersionId },
    });

    if (!version) {
      throw new NotFoundException(
        'La versión del plan no existe',
      );
    }

    if (version.status !== PlanVersionStatus.DRAFT) {
      throw new ConflictException(
        'Solo se pueden configurar features en versiones draft',
      );
    }

    const catalog = new Map<string, (typeof FEATURE_CATALOG)[number]>(
    FEATURE_CATALOG.map((feature) => [feature.key, feature]),
    );

    for (const item of dto.features) {
      const definition = catalog.get(item.featureKey);

      if (!definition) {
        throw new BadRequestException(
          `La feature "${item.featureKey}" no existe en el catálogo`,
        );
      }

      if (definition.status !== 'available') {
        throw new BadRequestException(
          `La feature "${item.featureKey}" no está disponible`,
        );
      }

      if (definition.isFree) {
        throw new BadRequestException(
          `La feature "${item.featureKey}" es gratuita y no debe configurarse en el plan`,
        );
      }
    }

    // Reemplazamos la configuración anterior de forma atómica.
    await featuresRepository.delete({ planVersionId });

    if (dto.features.length === 0) {
      return [];
    }

    const configurations = dto.features.map((item) =>
      featuresRepository.create({
        planVersionId,
        featureKey: item.featureKey,
        value: item.value,
      }),
    );

    return featuresRepository.save(configurations);
  });
}


async configurePlanLimits(
  planVersionId: string,
  dto: ConfigurePlanLimitsDto,
): Promise<PlanVersionLimit[]> {
  return this.dataSource.transaction(async (manager) => {
    const versionsRepository = manager.getRepository(PlanVersion);
    const limitsRepository = manager.getRepository(PlanVersionLimit);

    const version = await versionsRepository.findOne({
      where: { id: planVersionId },
    });

    if (!version) {
      throw new NotFoundException(
        'La versión del plan no existe',
      );
    }

    if (version.status !== PlanVersionStatus.DRAFT) {
      throw new ConflictException(
        'Solo se pueden configurar límites en versiones draft',
      );
    }

    const allowedLimits = new Set<string>(
      PLAN_LIMIT_CATALOG.map((limit) => limit.key),
    );

    for (const item of dto.limits) {
      if (!allowedLimits.has(item.limitKey)) {
        throw new BadRequestException(
          `El límite "${item.limitKey}" no existe en el catálogo`,
        );
      }
    }

    // Reemplazamos toda la configuración anterior.
    await limitsRepository.delete({ planVersionId });

    if (dto.limits.length === 0) {
      return [];
    }

    const configurations = dto.limits.map((item) =>
      limitsRepository.create({
        planVersionId,
        limitKey: item.limitKey,
        value: item.value,
      }),
    );

    return limitsRepository.save(configurations);
  });
}


async configurePlanProfiles(
  versionId: string,
  dto: ConfigurePlanProfilesDto,
) {
  return this.dataSource.transaction(async (manager) => {
    const versionRepository = manager.getRepository(PlanVersion);
    const profileRepository = manager.getRepository(
      PlanVersionBusinessProfile,
    );

    const version = await versionRepository.findOne({
      where: { id: versionId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!version) {
      throw new NotFoundException('Versión del plan no encontrada');
    }

    if (version.status !== PlanVersionStatus.DRAFT) {
      throw new BadRequestException(
        'Solo se pueden modificar perfiles de versiones en borrador',
      );
    }

    await profileRepository.delete({ planVersionId: versionId });

    const profiles = dto.profiles.map((operationProfile) =>
      profileRepository.create({
        planVersionId: versionId,
        operationProfile,
      }),
    );

    return profileRepository.save(profiles);
  });
}


async publishPlanVersion(versionId: string): Promise<PlanVersion> {
  return this.dataSource.transaction(async (manager) => {
    const versionsRepository = manager.getRepository(PlanVersion);
    const plansRepository = manager.getRepository(Plan);
    const featuresRepository = manager.getRepository(PlanVersionFeature);
    const profilesRepository = manager.getRepository(
      PlanVersionBusinessProfile,
    );

    const version = await versionsRepository.findOne({
      where: { id: versionId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!version) {
      throw new NotFoundException(
        'La versión del plan no existe',
      );
    }

    if (version.status !== PlanVersionStatus.DRAFT) {
      throw new ConflictException(
        'Solo se pueden publicar versiones en borrador',
      );
    }

    const plan = await plansRepository.findOne({
      where: { id: version.planId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!plan) {
      throw new NotFoundException(
        'El plan asociado no existe',
      );
    }

    if (!plan.isActive) {
      throw new ConflictException(
        'No se puede publicar una versión de un plan inactivo',
      );
    }

    const profiles = await profilesRepository.find({
      where: { planVersionId: versionId },
    });

    if (profiles.length === 0) {
      throw new BadRequestException(
        'La versión debe tener al menos un perfil operativo compatible',
      );
    }

    if (plan.type === PlanType.CUSTOM) {
      const businessProfile = await manager
        .getRepository(BusinessProfile)
        .findOne({
            where: {
            tenantId: plan.organizationId!,
            },
        });

      if (!businessProfile) {
        throw new BadRequestException(
          'La organización del plan personalizado no tiene un perfil operativo configurado',
        );
      }

      const compatible = profiles.some(
        (profile) =>
            profile.operationProfile === businessProfile.operationProfile,
        );

      if (!compatible) {
        throw new BadRequestException(
          'El plan personalizado debe ser compatible con el perfil operativo de su organización',
        );
      }
    }

    const features = await featuresRepository.find({
      where: { planVersionId: versionId },
    });

    const catalog = new Map<string, (typeof FEATURE_CATALOG)[number]>(
    FEATURE_CATALOG.map((feature) => [feature.key, feature]),
    );

    for (const feature of features) {
      const definition = catalog.get(feature.featureKey);

      if (!definition || definition.status !== 'available' || definition.isFree) {
        throw new BadRequestException(
          `La feature "${feature.featureKey}" no puede incluirse en esta versión`,
        );
      }
    }

    version.status = PlanVersionStatus.PUBLISHED;
    version.publishedAt = new Date();

    return versionsRepository.save(version);
  });
}



}