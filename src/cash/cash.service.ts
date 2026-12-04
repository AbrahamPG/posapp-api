
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  QueryFailedError,
  Repository,
} from 'typeorm';

import { Payment } from '../payments/payment.entity.js';
import { CashOpening } from './cash-opening.entity.js';

@Injectable()
export class CashService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,

    @InjectRepository(CashOpening)
    private readonly cashOpeningRepository: Repository<CashOpening>,

    private readonly dataSource: DataSource,
  ) {}

  private getPeruDate(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  private getDateRange(date?: string) {
    const selectedDate = date || this.getPeruDate();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
      throw new BadRequestException(
        'La fecha debe tener el formato YYYY-MM-DD',
      );
    }

    const start = new Date(`${selectedDate}T00:00:00-05:00`);

    if (
      Number.isNaN(start.getTime()) ||
      start.toISOString().slice(0, 10) !== selectedDate
    ) {
      throw new BadRequestException('La fecha no es válida');
    }

    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

    return {
      date: selectedDate,
      start,
      end,
    };
  }

  // Abrir caja para el día actual.
  async openCash(tenantId: string, amountCents: number) {
    if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
      throw new BadRequestException(
        'El monto inicial debe ser un número entero mayor o igual a cero',
      );
    }

    const businessDate = this.getPeruDate();

    const existingOpening = await this.cashOpeningRepository.findOne({
      where: {
        tenantId,
        businessDate,
      },
    });

    if (existingOpening) {
      throw new ConflictException('La caja ya fue abierta hoy');
    }

    const opening = this.cashOpeningRepository.create({
      tenantId,
      businessDate,
      amountCents,
    });

    try {
      const savedOpening =
        await this.cashOpeningRepository.save(opening);

      return {
        message: 'Caja abierta correctamente',
        opening: savedOpening,
      };
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error as QueryFailedError & {
          driverError?: { code?: string };
        }).driverError?.code === '23505'
      ) {
        throw new ConflictException('La caja ya fue abierta hoy');
      }

      throw error;
    }
  }

  // Cerrar caja del día actual.
  async closeCash(tenantId: string, countedCashCents: number) {
    if (
      !Number.isSafeInteger(countedCashCents) ||
      countedCashCents < 0
    ) {
      throw new BadRequestException(
        'El efectivo contado debe ser un número entero mayor o igual a cero',
      );
    }

    const businessDate = this.getPeruDate();
    const range = this.getDateRange(businessDate);

    return this.dataSource.transaction(async (manager) => {
      const openingRepository = manager.getRepository(CashOpening);
      const paymentRepository = manager.getRepository(Payment);

      // Bloqueamos la caja para evitar pagos concurrentes.
      const opening = await openingRepository.findOne({
        where: {
          tenantId,
          businessDate,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!opening) {
        throw new NotFoundException(
          'No puedes cerrar una caja que no ha sido abierta',
        );
      }

      if (opening.closedAt) {
        throw new ConflictException('La caja ya fue cerrada hoy');
      }

      // Calculamos los pagos en efectivo del día.
      const result = await paymentRepository
        .createQueryBuilder('payment')
        .select(
          'COALESCE(SUM(payment.amountCents), 0)',
          'cashCents',
        )
        .where('payment.tenantId = :tenantId', { tenantId })
        .andWhere('payment.method = :method', { method: 'CASH' })
        .andWhere('payment.createdAt >= :start', {
          start: range.start,
        })
        .andWhere('payment.createdAt < :end', {
          end: range.end,
        })
        .getRawOne<{ cashCents: string }>();

      const cashCents = Number(result?.cashCents ?? 0);

      const expectedCashCents =
        opening.amountCents + cashCents;

      if (!Number.isSafeInteger(expectedCashCents)) {
        throw new BadRequestException(
          'El monto esperado supera el límite permitido',
        );
      }

      // Registramos el cierre.
      opening.closedAt = new Date();
      opening.expectedCashCents = expectedCashCents;
      opening.countedCashCents = countedCashCents;

      const savedOpening = await openingRepository.save(opening);

      return {
        message: 'Caja cerrada correctamente',
        closing: {
          id: savedOpening.id,
          businessDate,
          openedAt: savedOpening.openedAt,
          closedAt: savedOpening.closedAt,
          openingAmountCents: savedOpening.amountCents,
          cashCents,
          expectedCashCents,
          countedCashCents,
          differenceCents: countedCashCents - expectedCashCents,
        },
      };
    });
  }

  // Resumen de caja de una fecha.
  async getSummary(tenantId: string, date?: string) {
    const range = this.getDateRange(date);

    const opening = await this.cashOpeningRepository.findOne({
      where: {
        tenantId,
        businessDate: range.date,
      },
    });

    const result = await this.paymentRepository
      .createQueryBuilder('payment')
      .select('COUNT(payment.id)', 'paymentCount')
      .addSelect(
        'COALESCE(SUM(payment.amountCents), 0)',
        'totalCents',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN payment.method = 'CASH' THEN payment.amountCents ELSE 0 END), 0)`,
        'cashCents',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN payment.method = 'YAPE' THEN payment.amountCents ELSE 0 END), 0)`,
        'yapeCents',
      )
      .where('payment.tenantId = :tenantId', { tenantId })
      .andWhere('payment.createdAt >= :start', {
        start: range.start,
      })
      .andWhere('payment.createdAt < :end', {
        end: range.end,
      })
      .getRawOne<{
        paymentCount: string;
        totalCents: string;
        cashCents: string;
        yapeCents: string;
      }>();

    const paymentCount = Number(result?.paymentCount ?? 0);
    const totalCents = Number(result?.totalCents ?? 0);
    const cashCents = Number(result?.cashCents ?? 0);
    const yapeCents = Number(result?.yapeCents ?? 0);

    const hasOpening = Boolean(opening);
    const isClosed = Boolean(opening?.closedAt);
    const isOpen = hasOpening && !isClosed;

    const openingAmountCents = opening?.amountCents ?? null;

    const expectedCashCents = opening
      ? opening.closedAt
        ? opening.expectedCashCents
        : opening.amountCents + cashCents
      : null;

    return {
      date: range.date,

      hasOpening,
      isOpen,
      isClosed,

      opening: opening
        ? {
            id: opening.id,
            amountCents: opening.amountCents,
            openedAt: opening.openedAt,
            closedAt: opening.closedAt,
          }
        : null,

      paymentCount,
      totalCents,
      cashCents,
      yapeCents,

      expectedCashCents,

      countedCashCents: opening?.countedCashCents ?? null,

      differenceCents:
        opening?.closedAt &&
        opening.expectedCashCents !== null &&
        opening.countedCashCents !== null
          ? opening.countedCashCents - opening.expectedCashCents
          : null,
    };
  }

  // Movimientos de caja de una fecha.
  async getMovements(
    tenantId: string,
    date?: string,
    page = 1,
    limit = 20,
  ) {
    const range = this.getDateRange(date);

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1
    ) {
      throw new BadRequestException('La paginación no es válida');
    }

    const safeLimit = Math.min(limit, 100);

    const query = this.paymentRepository
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.order', 'order')
      .where('payment.tenantId = :tenantId', { tenantId })
      .andWhere('payment.createdAt >= :start', {
        start: range.start,
      })
      .andWhere('payment.createdAt < :end', {
        end: range.end,
      })
      .orderBy('payment.createdAt', 'DESC');

    const [payments, total] = await query
      .skip((page - 1) * safeLimit)
      .take(safeLimit)
      .getManyAndCount();

    return {
      date: range.date,

      data: payments.map((payment) => ({
        id: payment.id,
        orderId: payment.orderId,
        method: payment.method,
        amountCents: payment.amountCents,
        createdAt: payment.createdAt,

        orderStatus: payment.order?.status ?? null,
        orderSource: payment.order?.source ?? null,
      })),

      meta: {
        total,
        page,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }
}
