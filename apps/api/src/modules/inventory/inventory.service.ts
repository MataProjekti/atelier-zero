import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AdminInventoryInput } from '@atelier-zero/shared-validation';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/services/redis.service';
import { toNumber } from '../../common/utils/helpers';

export interface InventoryView {
  id: string;
  variantId: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  reservedQuantity: number;
  available: number;
  lowStockThreshold: number;
}

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async adminUpdate(id: string, input: AdminInventoryInput): Promise<InventoryView> {
    const result = await this.prisma.$transaction(async (tx) => {
      const inventory = await tx.inventory.findUnique({
        where: { variantId: id },
        include: { variant: { include: { product: { select: { id: true, name: true } } } } },
      });
      if (!inventory) throw new NotFoundException('Inventory record not found.');

      const quantity = input.quantity ?? inventory.quantity;
      const reservedQuantity = input.reservedQuantity ?? inventory.reservedQuantity;
      if (reservedQuantity > quantity) {
        throw new BadRequestException('Quantity cannot be lower than the quantity currently reserved for checkout.');
      }
      const lowStockThreshold = input.lowStockThreshold ?? inventory.lowStockThreshold;

      await tx.inventory.update({
        where: { variantId: id },
        data: { quantity, reservedQuantity, lowStockThreshold },
      });
      await tx.productVariant.update({ where: { id: id }, data: { stock: quantity } });
      return {
        id: inventory.variantId,
        variantId: inventory.variantId,
        productId: inventory.variant.product.id,
        productName: inventory.variant.product.name,
        sku: inventory.variant.sku,
        quantity,
        reservedQuantity,
        available: Math.max(0, quantity - reservedQuantity),
        lowStockThreshold,
      };
    });
    await this.redis.delPattern('catalog:*');
    return result;
  }

  /**
   * Atomically consume reserved stock once an order is paid.
   * Must be called inside the payment-fulfilment transaction.
   */
  async consumeReservation(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
    const items = await tx.orderItem.findMany({ where: { orderId }, select: { variantId: true, quantity: true } });
    for (const item of items) {
      if (!item.variantId) continue;
      const updated = await tx.inventory.updateMany({
        where: {
          variantId: item.variantId,
          quantity: { gte: item.quantity },
          reservedQuantity: { gte: item.quantity },
        },
        data: {
          quantity: { decrement: item.quantity },
          reservedQuantity: { decrement: item.quantity },
        },
      });
      if (updated.count !== 1) {
        // Reservation expired before a late payment arrived. Consume unreserved stock if it is still available.
        const fallback = await tx.$executeRaw`UPDATE "inventory" SET "quantity" = "quantity" - ${item.quantity}, "reserved_quantity" = "reserved_quantity" - LEAST("reserved_quantity", ${item.quantity}) WHERE "variant_id" = ${item.variantId} AND "quantity" - "reserved_quantity" >= ${item.quantity}`;
        if (fallback !== 1) {
          throw new ConflictException(`Inventory reservation missing for variant ${item.variantId}.`);
        }
      }
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stock: { decrement: item.quantity } },
      });
    }
  }

  /** Return stock to inventory after a full refund. Call only once per order. */
  async restock(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
    const items = await tx.orderItem.findMany({ where: { orderId }, select: { variantId: true, quantity: true } });
    for (const item of items) {
      if (!item.variantId) continue;
      const exists = await tx.inventory.findUnique({ where: { variantId: item.variantId } });
      if (!exists) continue;
      await tx.inventory.update({ where: { variantId: item.variantId }, data: { quantity: { increment: item.quantity } } });
      await tx.productVariant.update({ where: { id: item.variantId }, data: { stock: { increment: item.quantity } } });
    }
  }

  /**
   * Release a pending order's reservation and cancel it.
   * Idempotent: only acts when the order is still PENDING_PAYMENT.
   */
  async releaseReservation(orderId: string): Promise<boolean> {
    const released = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
      if (!order || order.status !== 'PENDING_PAYMENT') return false;
      for (const item of order.items) {
        if (!item.variantId) continue;
        await tx.inventory.updateMany({
          where: { variantId: item.variantId, reservedQuantity: { gte: item.quantity } },
          data: { reservedQuantity: { decrement: item.quantity } },
        });
      }
      await tx.order.update({ where: { id: orderId }, data: { status: 'CANCELLED', reservationExpiresAt: null } });
      await tx.payment.updateMany({
        where: { orderId, status: { in: ['PENDING', 'REQUIRES_ACTION'] } },
        data: { status: 'FAILED' },
      });
      return true;
    });
    if (released) await this.redis.delPattern('catalog:*');
    return released;
  }

  /** Cron worker: release reservations for abandoned checkouts. */
  async releaseExpiredReservations(): Promise<number> {
    const expired = await this.prisma.order.findMany({
      where: { status: 'PENDING_PAYMENT', reservationExpiresAt: { lt: new Date() } },
      select: { id: true },
      take: 50,
    });
    let released = 0;
    for (const order of expired) {
      try {
        if (await this.releaseReservation(order.id)) released += 1;
      } catch {
        // Try again on the next tick.
      }
    }
    return released;
  }

  async lowStock(thresholdOverride?: number): Promise<InventoryView[]> {
    const rows = await this.prisma.inventory.findMany({
      include: { variant: { include: { product: { select: { id: true, name: true, isArchived: true } } } } },
      orderBy: { quantity: 'asc' },
    });
    return rows
      .filter((row) => !row.variant.product.isArchived)
      .map((row) => ({
        id: row.variantId,
        variantId: row.variantId,
        productId: row.variant.product.id,
        productName: row.variant.product.name,
        sku: row.variant.sku,
        quantity: row.quantity,
        reservedQuantity: row.reservedQuantity,
        available: Math.max(0, row.quantity - row.reservedQuantity),
        lowStockThreshold: thresholdOverride ?? row.lowStockThreshold,
      }))
      .filter((row) => row.available <= row.lowStockThreshold)
      .map((row) => ({ ...row, lowStockThreshold: row.lowStockThreshold }));
  }
}

export function toInventoryNumber(value: Prisma.Decimal | number): number {
  return toNumber(value);
}
