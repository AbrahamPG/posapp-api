
import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class DashboardService {
  constructor(private readonly dataSource: DataSource) {}

  async getSummary(
    tenantId: string,
    from: string,
    to: string,
  ) {
    this.validateDateRange(from, to);

    const summary = await this.dataSource.query(
      `
      WITH filtered_payments AS (
        SELECT
          p."amountCents",
          p."method",
          (
            (p."createdAt" AT TIME ZONE 'UTC')
            AT TIME ZONE 'America/Lima'
          )::date AS "saleDate"
        FROM payments p
        INNER JOIN orders o
          ON o.id = p."orderId"
         AND o."tenantId" = p."tenantId"
        WHERE p."tenantId" = $1
          AND o.status = 'PAID'
          AND (
            (p."createdAt" AT TIME ZONE 'UTC')
            AT TIME ZONE 'America/Lima'
          )::date BETWEEN $2::date AND $3::date
      )
      SELECT
        COALESCE(SUM("amountCents"), 0)::bigint AS "totalSalesCents",
        COALESCE(
          SUM("amountCents") FILTER (WHERE method = 'CASH'),
          0
        )::bigint AS "cashSalesCents",
        COALESCE(
          SUM("amountCents") FILTER (WHERE method = 'YAPE'),
          0
        )::bigint AS "yapeSalesCents",
        COUNT(*)::int AS "paidOrders",
        COALESCE(ROUND(AVG("amountCents")), 0)::bigint
          AS "averageTicketCents"
      FROM filtered_payments
      `,
      [tenantId, from, to],
    );

    const dailySales = await this.dataSource.query(
      `
      SELECT
        TO_CHAR(
          (
            (p."createdAt" AT TIME ZONE 'UTC')
            AT TIME ZONE 'America/Lima'
          )::date,
          'YYYY-MM-DD'
        ) AS date,
        SUM(p."amountCents")::bigint AS "totalSalesCents",
        COUNT(*)::int AS "paidOrders",
        COALESCE(
          SUM(p."amountCents") FILTER (WHERE p.method = 'CASH'),
          0
        )::bigint AS "cashSalesCents",
        COALESCE(
          SUM(p."amountCents") FILTER (WHERE p.method = 'YAPE'),
          0
        )::bigint AS "yapeSalesCents"
      FROM payments p
      INNER JOIN orders o
        ON o.id = p."orderId"
       AND o."tenantId" = p."tenantId"
      WHERE p."tenantId" = $1
        AND o.status = 'PAID'
        AND (
          (p."createdAt" AT TIME ZONE 'UTC')
          AT TIME ZONE 'America/Lima'
        )::date BETWEEN $2::date AND $3::date
      GROUP BY 1
      ORDER BY 1 ASC
      `,
      [tenantId, from, to],
    );

    return {
      from,
      to,
      ...summary[0],
      dailySales,
    };
  }

  
    async getOverview(tenantId: string, month?: string) {
    const today = this.getTodayInLima();
    const selectedMonth = month ?? today.slice(0, 7);

    this.validateMonth(selectedMonth);

    const from = `${selectedMonth}-01`;
    const nextMonth = new Date(`${from}T00:00:00.000Z`);
    nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);

    const to = new Date(nextMonth.getTime() - 86400000)
        .toISOString()
        .slice(0, 10);

    // Resumen del mes que el usuario está consultando.
    const monthSummary = await this.getSummary(
        tenantId,
        from,
        to,
    );

    // Resumen de hoy, independientemente del mes seleccionado.
    const todaySummary = await this.getSummary(
        tenantId,
        today,
        today,
    );

    // Convertimos las ventas existentes en un mapa por fecha.
    const salesByDate = new Map(
        monthSummary.dailySales.map((sale: {
        date: string;
        totalSalesCents: string;
        paidOrders: number;
        cashSalesCents: string;
        yapeSalesCents: string;
        }) => [sale.date, sale]),
    );

    // Generamos todos los días del mes, incluidos los que
    // no registraron ventas.
    const dailySales = [];

    for (
        let date = new Date(`${from}T00:00:00.000Z`);
        date <= new Date(`${to}T00:00:00.000Z`);
        date.setUTCDate(date.getUTCDate() + 1)
    ) {
        const dateString = date.toISOString().slice(0, 10);
        const sale = salesByDate.get(dateString);

        dailySales.push(
        sale ?? {
            date: dateString,
            totalSalesCents: '0',
            paidOrders: 0,
            cashSalesCents: '0',
            yapeSalesCents: '0',
        },
        );
    }

    return {
        today: {
        date: today,
        totalSalesCents: todaySummary.totalSalesCents,
        paidOrders: todaySummary.paidOrders,
        },
        month: {
        from,
        to,
        totalSalesCents: monthSummary.totalSalesCents,
        cashSalesCents: monthSummary.cashSalesCents,
        yapeSalesCents: monthSummary.yapeSalesCents,
        paidOrders: monthSummary.paidOrders,
        averageTicketCents: monthSummary.averageTicketCents,
        },
        dailySales,
    };
    }

    private getTodayInLima(): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Lima',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());

    const values = Object.fromEntries(
        parts.map((part) => [part.type, part.value]),
    );

    return `${values.year}-${values.month}-${values.day}`;
    }

    private validateMonth(month: string): void {
    if (!/^\d{4}-\d{2}$/.test(month)) {
        throw new BadRequestException(
        'El mes debe tener el formato YYYY-MM',
        );
    }

    const date = new Date(`${month}-01T00:00:00.000Z`);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 7) !== month
    ) {
        throw new BadRequestException('El mes no es válido');
    }
    }


  private validateDateRange(from: string, to: string): void {
    const isValidDate = (value: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
      }

      const date = new Date(`${value}T00:00:00.000Z`);

      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    };

    if (!isValidDate(from) || !isValidDate(to)) {
      throw new BadRequestException(
        'Las fechas deben tener el formato YYYY-MM-DD',
      );
    }

    if (from > to) {
      throw new BadRequestException(
        'La fecha inicial no puede ser posterior a la fecha final',
      );
    }
  }
}
