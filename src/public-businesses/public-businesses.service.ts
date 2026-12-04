
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { BusinessProfile } from '../business-profile/business-profile.entity.js';
import { Product } from '../catalog/products/product.entity.js';
import { Brackets, Repository } from 'typeorm';

@Injectable()
export class PublicBusinessesService {
  constructor(
    @InjectRepository(BusinessProfile)
    private readonly profileRepository: Repository<BusinessProfile>,

    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  async findPublished() {
  return this.buildPublishedBusinessesQuery()
    .orderBy('profile.createdAt', 'DESC')
    .getRawMany();
}

  async findPublishedById(businessId: string) {
  const business = await this.buildPublishedBusinessesQuery()
    .andWhere('profile.id = :businessId', {
      businessId,
    })
    .getRawOne();

  if (!business) {
    throw new NotFoundException('Negocio no encontrado');
  }

  return business;
}

  
async findPublicCatalog(businessId: string) {
  const business = await this.profileRepository.findOne({
    select: {
      id: true,
      tenantId: true,
    },
    where: {
      id: businessId,
      isPublished: true,
    },
  });

  if (!business) {
    throw new NotFoundException('Negocio no encontrado');
  }

  const products = await this.productRepository.find({
    select: {
      id: true,
      name: true,
      description: true,
      priceCents: true,
      imageUrl: true,
      agotado: true,
      category: {
        id: true,
        name: true,
      },
    },
    relations: {
      category: true,
    },
    where: {
      tenantId: business.tenantId,
      isVisibleInCatalog: true,
    },
    order: {
      name: 'ASC',
    },
  });

  return {
    available: true,
    products,
  };
}


async searchPublished(filters: {
  q?: string;
  countryCode?: string;
  department?: string;
  province?: string;
  district?: string;
  locality?: string;
}) {
  const query = this.buildPublishedBusinessesQuery();

  const term = filters.q?.trim();

  if (term) {
    const searchTerm = `%${term}%`;

    const productMatches = this.productRepository
      .createQueryBuilder('product')
      .select('1')
      .leftJoin('product.category', 'category')
      .andWhere('category.tenantId = product.tenantId')
      .where('product.tenantId = profile.tenantId')
      .andWhere('product.isVisibleInCatalog = true')
      .andWhere(
        new Brackets((qb) => {
          qb.where('product.name ILIKE :searchTerm')
            .orWhere('product.description ILIKE :searchTerm')
            .orWhere('category.name ILIKE :searchTerm');
        }),
      );

    query.andWhere(
      new Brackets((qb) => {
        qb.where('organization.name ILIKE :searchTerm')
          .orWhere('profile.description ILIKE :searchTerm')
          .orWhere(
            "profile.location ->> 'department' ILIKE :searchTerm",
          )
          .orWhere(
            "profile.location ->> 'province' ILIKE :searchTerm",
          )
          .orWhere(
            "profile.location ->> 'district' ILIKE :searchTerm",
          )
          .orWhere(
            "profile.location ->> 'locality' ILIKE :searchTerm",
          )
          .orWhere(
            "profile.location ->> 'address' ILIKE :searchTerm",
          )
          .orWhere(`EXISTS (${productMatches.getQuery()})`);
      }),
    );

    query.setParameter('searchTerm', searchTerm);
  }

  const locationFilters = [
    ['countryCode', 'countryCode'],
    ['department', 'department'],
    ['province', 'province'],
    ['district', 'district'],
    ['locality', 'locality'],
  ] as const;

  for (const [filterKey, locationKey] of locationFilters) {
    const value = filters[filterKey]?.trim();

    if (value) {
      query.andWhere(
        `profile.location ->> '${locationKey}' ILIKE :${filterKey}`,
        { [filterKey]: `%${value}%` },
      );
    }
  }

  return query
    .orderBy('profile.createdAt', 'DESC')
    .getRawMany();
}



  private buildPublishedBusinessesQuery() {
  return this.profileRepository
    .createQueryBuilder('profile')
    .innerJoin(
      'organization',
      'organization',
      'organization.id = profile.tenantId',
    )
    .select('profile.id', 'id')
    .addSelect('profile.tenantId', 'tenantId')
    .addSelect('organization.name', 'name')
    .addSelect('organization.slug', 'slug')
    .addSelect('organization.logo', 'logo')
    .addSelect('profile.operationProfile', 'operationProfile')
    .addSelect("profile.location ->> 'department'", 'department')
    .addSelect("profile.location ->> 'province'", 'province')
    .addSelect("profile.location ->> 'district'", 'district')
    .addSelect(
      "NULLIF(profile.location ->> 'latitude', '')::double precision",
      'latitude',
    )
    .addSelect(
      "NULLIF(profile.location ->> 'longitude', '')::double precision",
      'longitude',
    )
    .addSelect('profile.description', 'description')
    .addSelect("profile.location ->> 'address'", 'address')
    .addSelect('profile.phone', 'phone')
    .addSelect('profile.photos', 'photos')
    .addSelect('profile.socialLinks', 'socialLinks')
    .addSelect('profile.openingHours', 'openingHours')
    .addSelect('profile.createdAt', 'createdAt')
    .where('profile.isPublished = :isPublished', {
      isPublished: true,
    });
}






}



