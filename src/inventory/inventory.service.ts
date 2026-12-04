
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { Product } from '../catalog/products/product.entity.js';
import {
  InventoryMovement,
  InventoryMovementType,
} from './inventory-movement.entity.js';
import { InitializeInventoryDto } from './dto/initialize-inventory.dto.js';
import { CreateInventoryMovementDto } from './dto/create-inventory-movement.dto.js';
import { UpdateMinimumStockDto } from './dto/update-minimum-stock.dto.js';

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    @InjectRepository(InventoryMovement)
    private readonly movementRepository: Repository<InventoryMovement>,

    private readonly dataSource: DataSource,
  ) {}

  private async findTrackedProduct(
  repository: Repository<Product>,
  productId: string,
  tenantId: string,
  lockForUpdate = false,
    ): Promise<Product> {
    const product = await repository.findOne({
        where: {
        id: productId,
        tenantId,
        trackStock: true,
        },
        ...(lockForUpdate
        ? { lock: { mode: 'pessimistic_write' as const } }
        : {}),
    });

    if (!product) {
        throw new NotFoundException(
        'Producto no encontrado o sin control de stock activado',
        );
    }

    return product;
    }

  async findAll(tenantId: string) {
    return this.productRepository.find({
      where: {
        tenantId,
        trackStock: true,
      },
      relations: {
        category: true,
      },
      order: {
        name: 'ASC',
      },
    });
  }

  async findLowStock(tenantId: string) {
    return this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .where('product.tenantId = :tenantId', { tenantId })
      .andWhere('product.trackStock = :trackStock', {
        trackStock: true,
      })
      .andWhere('product.stockQuantity IS NOT NULL')
      .andWhere('product.stockQuantity <= product.minimumStock')
      .orderBy('product.stockQuantity', 'ASC')
      .getMany();
  }

  async findOne(productId: string, tenantId: string) {
    const product = await this.findTrackedProduct(
      this.productRepository,
      productId,
      tenantId,
    );

    const movements = await this.movementRepository.find({
      where: {
        tenantId,
        product: { id: productId },
      },
      order: {
        createdAt: 'DESC',
      },
    });

    return {
      product,
      movements,
    };
  }

  async initialize(
    productId: string,
    dto: InitializeInventoryDto,
    tenantId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const products = manager.getRepository(Product);
      const movements = manager.getRepository(InventoryMovement);

      const product = await this.findTrackedProduct(
        products,
        productId,
        tenantId,
        true,
      );

      if (product.stockQuantity !== null) {
        throw new ConflictException(
          'El stock ya fue inicializado; registra un ajuste si necesitas corregirlo',
        );
      }

      product.stockQuantity = dto.initialQuantity;
      await products.save(product);

      const movement = movements.create({
        tenantId,
        product,
        type: InventoryMovementType.ENTRY,
        quantity: dto.initialQuantity,
        previousQuantity: null,
        newQuantity: dto.initialQuantity,
        reason: dto.reason ?? 'Stock inicial',
      });

      await movements.save(movement);

      return {
        message: 'Stock inicial registrado correctamente',
        product,
        movement,
      };
    });
  }

  async createMovement(
    productId: string,
    dto: CreateInventoryMovementDto,
    tenantId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const products = manager.getRepository(Product);
      const movements = manager.getRepository(InventoryMovement);

      const product = await this.findTrackedProduct(
        products,
        productId,
        tenantId,
        true,
      );

      if (product.stockQuantity === null) {
        throw new ConflictException(
          'Debes inicializar el stock antes de registrar movimientos',
        );
      }

      if (dto.type === InventoryMovementType.ENTRY && dto.quantity <= 0) {
        throw new BadRequestException(
          'La cantidad de una entrada debe ser mayor que cero',
        );
      }

      if (dto.type === InventoryMovementType.EXIT && dto.quantity <= 0) {
        throw new BadRequestException(
          'La cantidad de una salida debe ser mayor que cero',
        );
      }

      if (
        dto.type === InventoryMovementType.ADJUSTMENT &&
        dto.quantity === 0
      ) {
        throw new BadRequestException(
          'El ajuste debe modificar el stock',
        );
      }

      let delta: number;

      switch (dto.type) {
        case InventoryMovementType.ENTRY:
          delta = dto.quantity;
          break;

        case InventoryMovementType.EXIT:
          delta = -dto.quantity;
          break;

        case InventoryMovementType.ADJUSTMENT:
          delta = dto.quantity;
          break;

        default:
          throw new BadRequestException('Tipo de movimiento inválido');
      }

      const previousQuantity = product.stockQuantity;
      const newQuantity = previousQuantity + delta;

      if (newQuantity < 0) {
        throw new BadRequestException(
          'El movimiento dejaría el stock en negativo',
        );
      }

      product.stockQuantity = newQuantity;
      await products.save(product);

      const movement = movements.create({
        tenantId,
        product,
        type: dto.type,
        quantity: delta,
        previousQuantity,
        newQuantity,
        reason: dto.reason ?? null,
      });

      await movements.save(movement);

      return {
        message: 'Movimiento registrado correctamente',
        product,
        movement,
      };
    });
  }

  async updateMinimumStock(
    productId: string,
    dto: UpdateMinimumStockDto,
    tenantId: string,
  ) {
    const product = await this.findTrackedProduct(
      this.productRepository,
      productId,
      tenantId,
    );

    product.minimumStock = dto.minimumStock;

    return this.productRepository.save(product);
  }
}
