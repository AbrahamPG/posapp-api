
import { Controller, Get, Param, Query } from '@nestjs/common';
import { PublicBusinessesService } from './public-businesses.service.js';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';


@AllowAnonymous()
@Controller('public/businesses')
export class PublicBusinessesController {
  constructor(
    private readonly publicBusinessesService: PublicBusinessesService,
  ) {}

  @Get()
  findPublished() {
    return this.publicBusinessesService.findPublished();
  }


@Get('search')
searchPublished(
  @Query('q') q?: string,
  @Query('countryCode') countryCode?: string,
  @Query('department') department?: string,
  @Query('province') province?: string,
  @Query('district') district?: string,
  @Query('locality') locality?: string,
) {
  return this.publicBusinessesService.searchPublished({
    q,
    countryCode,
    department,
    province,
    district,
    locality,
  });
}


  @Get(':businessId')
  findPublishedById(
    @Param('businessId') businessId: string,
  ) {
    return this.publicBusinessesService.findPublishedById(businessId);
  }

  @Get(':businessId/catalog')
  findPublicCatalog(
    @Param('businessId') businessId: string,
  ) {
    return this.publicBusinessesService.findPublicCatalog(businessId);
  }
}
