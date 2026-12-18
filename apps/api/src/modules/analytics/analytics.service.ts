import { Injectable } from '@nestjs/common';
import type { AdminStats, OrderStatus } from '@atelier-zero/shared-types';
import { ORDER_STATUSES } from '@atelier-zero/shared-types';
import { PrismaService } from '../../common/prisma/prisma.service';
import { roundMoney, toNumber } from '../../common/utils/helpers';
import { InventoryService } from '../inventory/inventory.service';
import { ORDER_INCLUDE, mapOrder } from '../orders/order.mapper';
import { ProductsService } from '../products/products.service';

const PAID_STATUSES: OrderStatus[] = ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly products: ProductsService,
  ) {}

  async stats(): Promise<AdminStats> {
    const [orderCount, customerCount, productCount, pendingB2bCount, paidOrders, groupedStatuses, recentOrders, topProducts, lowStockRows] =
      await Promise.all([
        this.prisma.order.count(),
        this.prisma.user.count({ where: { role: 'CUSTOMER' } }),
        this.prisma.product.count({ where: { isArchived: false } }),
        this.prisma.businessAccount.count({ where: { approvalStatus: 'PENDING' } }),
        this.prisma.order.findMany({
          where: { status: { in: PAID_STATUSES } },
          select: { total: true, paidAt: true, createdAt: true },
        }),
        this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 6, include: ORDER_INCLUDE }),
        this.products.bestSellers(5),
        this.inventory.lowStock(),
      ]);

    const revenue = roundMoney(paidOrders.reduce((sum, order) => sum + toNumber(order.total), 0));
    const paidOrderCount = paidOrders.length;

    const days: { date: string; revenue: number; orders: number }[] = [];
    const today = new Date();
    for (let offset = 13; offset >= 0; offset -= 1) {
      const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));
      days.push({ date: date.toISOString().slice(0, 10), revenue: 0, orders: 0 });
    }
    const dayIndex = new Map(days.map((day, index) => [day.date, index]));
    for (const order of paidOrders) {
      const key = (order.paidAt ?? order.createdAt).toISOString().slice(0, 10);
      const index = dayIndex.get(key);
      if (index !== undefined) {
        days[index].revenue = roundMoney(days[index].revenue + toNumber(order.total));
        days[index].orders += 1;
      }
    }

    const statusCounts = new Map(groupedStatuses.map((row) => [row.status as OrderStatus, row._count._all]));
    const ordersByStatus = ORDER_STATUSES.map((status) => ({ status, count: statusCounts.get(status) ?? 0 }));

    return {
      revenue,
      orderCount,
      paidOrderCount,
      customerCount,
      productCount,
      lowStockCount: lowStockRows.length,
      pendingB2bCount,
      averageOrderValue: paidOrderCount ? roundMoney(revenue / paidOrderCount) : 0,
      revenueByDay: days,
      ordersByStatus,
      topProducts,
      recentOrders: recentOrders.map((order) => mapOrder(order)),
      lowStock: lowStockRows.map((row) => ({
        variantId: row.variantId,
        productName: row.productName,
        sku: row.sku,
        quantity: row.quantity,
        reservedQuantity: row.reservedQuantity,
        available: row.available,
        threshold: row.lowStockThreshold,
      })),
    };
  }
}
