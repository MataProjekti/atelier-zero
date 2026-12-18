import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { OrderDto, OrderStatus } from '@atelier-zero/shared-types';
import { PrismaService } from '../../common/prisma/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import { ORDER_INCLUDE, mapOrder, type OrderWithRelations } from './order.mapper';

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ['CANCELLED'],
  PAID: ['PROCESSING', 'SHIPPED'],
  PROCESSING: ['SHIPPED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  REFUNDED: [],
  PARTIALLY_REFUNDED: ['REFUNDED'],
};

export interface OrderActor {
  userId?: string | null;
  guestToken?: string | null;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
  ) {}

  private async load(id: string): Promise<OrderWithRelations> {
    const order = await this.prisma.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }

  async listMine(userId: string): Promise<OrderDto[]> {
    const orders = await this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: ORDER_INCLUDE,
    });
    return orders.map((order) => mapOrder(order));
  }

  async getForActor(id: string, actor: OrderActor): Promise<OrderDto> {
    const order = await this.load(id);
    const isOwner = Boolean(order.userId && actor.userId && order.userId === actor.userId);
    const isGuestWithToken = Boolean(!order.userId && actor.guestToken && order.guestToken === actor.guestToken);
    if (!isOwner && !isGuestWithToken) {
      throw new ForbiddenException('You do not have access to this order.');
    }
    return mapOrder(order);
  }

  async adminList(): Promise<OrderDto[]> {
    const orders = await this.prisma.order.findMany({ orderBy: { createdAt: 'desc' }, include: ORDER_INCLUDE });
    return orders.map((order) => mapOrder(order));
  }

  async adminGet(id: string): Promise<OrderDto> {
    return mapOrder(await this.load(id));
  }

  async adminUpdateStatus(id: string, status: OrderStatus, trackingNumber?: string | null): Promise<OrderDto> {
    const order = await this.load(id);
    if (trackingNumber !== undefined && trackingNumber !== order.trackingNumber) {
      await this.prisma.order.update({ where: { id }, data: { trackingNumber: trackingNumber || null } });
    }
    if (order.status === status) return mapOrder(await this.load(id));
    if (!ALLOWED_TRANSITIONS[order.status].includes(status)) {
      throw new BadRequestException(
        `Order status cannot move from ${order.status} to ${status}. Use refunds for paid orders and cancellation only for unpaid orders.`,
      );
    }
    if (status === 'CANCELLED') {
      const released = await this.inventory.releaseReservation(id);
      if (!released) throw new BadRequestException('The order is no longer awaiting payment.');
      return mapOrder(await this.load(id));
    }
    const updated = await this.prisma.order.update({ where: { id }, data: { status }, include: ORDER_INCLUDE });
    return mapOrder(updated);
  }
}
