import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { BusinessProfile } from './business-profile.entity.js';
import { UpdateBusinessLocationDto } from './dto/update-business-location.dto.js';

@Injectable()
export class BusinessLocationService {
  constructor(
    @InjectRepository(BusinessProfile)
    private readonly profileRepository: Repository<BusinessProfile>,
  ) {}

  // Obtiene la ubicación del negocio.
  async findMine(tenantId: string) {
    const profile = await this.findProfile(tenantId);

    return profile.location;
  }

  // Actualiza parcialmente la ubicación del negocio.
  async update(
    tenantId: string,
    dto: UpdateBusinessLocationDto,
  ) {
    const profile = await this.findProfile(tenantId);
    
    const currentLocation = profile.location ?? {
      countryCode: null,
      department: null,
      province: null,
      district: null,
      locality: null,
      address: null,
      latitude: null,
      longitude: null,
    };

    const locationPatch = Object.fromEntries(
    Object.entries(dto).filter(
        ([, value]) => value !== undefined,
    ),
    );

    const updatedLocation = {
    ...currentLocation,
    ...locationPatch,
    };

    // Si todos los campos están vacíos, dejamos location en null.
    const hasLocationData = Object.values(updatedLocation).some(
      (value) => value !== null && value !== undefined,
    );

    profile.location = hasLocationData
      ? updatedLocation
      : null;

    const savedProfile = await this.profileRepository.save(profile);

    return savedProfile.location;
  }

  private async findProfile(tenantId: string) {
    const profile = await this.profileRepository.findOne({
      where: { tenantId },
    });

    if (!profile) {
      throw new NotFoundException(
        'Esta organización todavía no tiene un perfil comercial',
      );
    }

    return profile;
  }
}
