
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';

import { BusinessProfile } from '../business-profile/business-profile.entity.js';
import { Product } from '../catalog/products/product.entity.js';
import { OrganizationModulesService } from '../organization-module/organization-module.service.js'; 
import { CreateReservationDto } from './dto/create-reservation.dto.js';
import { Reservation } from './reservation.entity.js';
import { CreateBusinessReservationDto } from './dto/create-business-reservation.dto.js';

@Injectable()
export class ReservationsService {
  constructor(
    @InjectRepository(Reservation)
    private readonly reservationsRepository: Repository<Reservation>,

    @InjectRepository(BusinessProfile)
    private readonly businessProfilesRepository: Repository<BusinessProfile>,

    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,

    private readonly organizationModulesService: OrganizationModulesService,
  ) {}

  async create(dto: CreateReservationDto): Promise<Reservation> {
    const business = await this.businessProfilesRepository.findOne({
      where: {
        id: dto.businessProfileId,
        isPublished: true,
      },
      select: {
        id: true,
        tenantId: true,
        isPublished: true,
      },
    });

    if (!business) {
      throw new NotFoundException('Negocio no encontrado');
    }

    const product = await this.productsRepository.findOne({
      where: {
        id: dto.productId,
        tenantId: business.tenantId,
        isVisibleInCatalog: true,
      },
    });

    if (!product) {
      throw new NotFoundException(
        'El producto no existe o no pertenece a este negocio',
      );
    }

    if (product.agotado) {
      throw new BadRequestException(
        'Este producto no está disponible para solicitar una reserva',
      );
    }

    const catalogActive =
      await this.organizationModulesService.isModuleActive(
        business.tenantId,
        'catalog',
      );

    if (!catalogActive) {
      throw new BadRequestException(
        'El catálogo de este negocio no está activo',
      );
    }

    const startAt = new Date(dto.startAt);
    const endAt = dto.endAt ? new Date(dto.endAt) : null;

    if (Number.isNaN(startAt.getTime())) {
      throw new BadRequestException('La fecha de inicio no es válida');
    }

    if (startAt.getTime() <= Date.now()) {
      throw new BadRequestException(
        'La fecha de la reserva debe ser futura',
      );
    }

    if (endAt && endAt.getTime() <= startAt.getTime()) {
      throw new BadRequestException(
        'La fecha final debe ser posterior a la inicial',
      );
    }

    const reservation = this.reservationsRepository.create({
      code: `RSV-${randomBytes(6).toString('hex').toUpperCase()}`,
      businessProfileId: business.id,
      tenantId: business.tenantId,
      productId: product.id,
      customerName: dto.customerName.trim(),
      customerPhone: dto.customerPhone.trim(),
      customerEmail: dto.customerEmail?.trim() || null,
      startAt,
      endAt,
      partySize: dto.partySize ?? null,
      notes: dto.notes?.trim() || null,
      totalPriceCents: null,
      status: 'PENDING',
      paymentStatus: 'UNPAID',
    });

    return this.reservationsRepository.save(reservation);
  }


  async createForBusiness(
    dto: CreateBusinessReservationDto,
    tenantId: string,
  ): Promise<Reservation> {
    const business = await this.businessProfilesRepository.findOne({
      where: { tenantId },
      select: {
        id: true,
        tenantId: true,
      },
    });

    if (!business) {
      throw new NotFoundException(
        'El negocio no tiene un perfil registrado',
      );
    }

    let productId: string | null = null;

    if (dto.productId) {
      const product = await this.productsRepository.findOne({
        where: {
          id: dto.productId,
          tenantId,
        },
        select: {
          id: true,
        },
      });

      if (!product) {
        throw new NotFoundException(
          'El producto no existe o no pertenece a este negocio',
        );
      }

      productId = product.id;
    }

    const startAt = new Date(dto.startAt);
    const endAt = dto.endAt ? new Date(dto.endAt) : null;

    if (Number.isNaN(startAt.getTime())) {
      throw new BadRequestException(
        'La fecha de inicio no es válida',
      );
    }

    if (startAt.getTime() <= Date.now()) {
      throw new BadRequestException(
        'La fecha de la reserva debe ser futura',
      );
    }

    if (endAt && endAt.getTime() <= startAt.getTime()) {
      throw new BadRequestException(
        'La fecha final debe ser posterior a la inicial',
      );
    }

    const now = new Date();

    const reservation = this.reservationsRepository.create({
      code: `RSV-${randomBytes(6).toString('hex').toUpperCase()}`,
      businessProfileId: business.id,
      tenantId,
      productId,
      customerName: dto.customerName.trim(),
      customerPhone: dto.customerPhone.trim(),
      customerEmail: dto.customerEmail?.trim() || null,
      startAt,
      endAt,
      partySize: dto.partySize ?? null,
      notes: dto.notes?.trim() || null,
      totalPriceCents: null,
      status: 'CONFIRMED',
      paymentStatus: 'UNPAID',
      confirmedAt: now,
    });

    return this.reservationsRepository.save(reservation);
  }

  
  
  async findAll(
    tenantId: string,
    status?: string,
    from?: string,
    to?: string,
  ): Promise<Reservation[]> {
    const allowedStatuses = [
      'PENDING',
      'CONFIRMED',
      'REJECTED',
      'CANCELLED',
      'COMPLETED',
      'NO_SHOW',
    ];

    if (status && !allowedStatuses.includes(status)) {
      throw new BadRequestException('Estado de reserva no válido');
    }

    if ((from && !to) || (!from && to)) {
      throw new BadRequestException(
        'Debes proporcionar ambas fechas: from y to',
      );
    }

    let startDate: Date | undefined;
    let endDate: Date | undefined;

    if (from && to) {
      startDate = new Date(from);
      endDate = new Date(to);

      if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime())
      ) {
        throw new BadRequestException('El rango de fechas no es válido');
      }

      if (startDate.getTime() > endDate.getTime()) {
        throw new BadRequestException(
          'La fecha inicial no puede ser posterior a la fecha final',
        );
      }
    }

    const query = this.reservationsRepository
      .createQueryBuilder('reservation')
      .where('reservation.tenantId = :tenantId', { tenantId });

    if (status) {
      query.andWhere('reservation.status = :status', { status });
    }

    if (startDate && endDate) {
      query
        .andWhere('reservation.startAt >= :from', { from: startDate })
        .andWhere('reservation.startAt <= :to', { to: endDate });
    }

    return query
      .orderBy('reservation.startAt', 'ASC')
      .getMany();
  }

  async findOne(id: string, tenantId: string): Promise<Reservation> {
    const reservation = await this.reservationsRepository.findOne({
      where: { id, tenantId },
    });

    if (!reservation) {
      throw new NotFoundException('Reserva no encontrada');
    }

    return reservation;
  }

  async updateStatus(
    id: string,
    tenantId: string,
    newStatus: 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW',
  ): Promise<Reservation> {
    const reservation = await this.findOne(id, tenantId);

    const allowedTransitions: Record<string, string[]> = {
      PENDING: ['CONFIRMED', 'REJECTED', 'CANCELLED'],
      CONFIRMED: ['CANCELLED', 'COMPLETED', 'NO_SHOW'],
      REJECTED: [],
      CANCELLED: [],
      COMPLETED: [],
      NO_SHOW: [],
    };

    if (!allowedTransitions[reservation.status]?.includes(newStatus)) {
      throw new BadRequestException(
        `No se puede cambiar de ${reservation.status} a ${newStatus}`,
      );
    }

    reservation.status = newStatus;

    if (newStatus === 'CONFIRMED') {
      reservation.confirmedAt = new Date();
    }

    if (newStatus === 'REJECTED') {
      reservation.rejectedAt = new Date();
    }

    return this.reservationsRepository.save(reservation);
  }


}
