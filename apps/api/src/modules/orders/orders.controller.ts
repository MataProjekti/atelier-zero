import { Body, Controller, Get, Headers, Param, Patch, Post } from '@nestjs/common';
import type { OrderDto, OrderStatus } from '@atelier-zero/shared-types';
import {
  adminOrderStatusSchema,
  refundSchema,
  type RefundInput,
} from '@atelier-zero/shared-validation';
import { CurrentUser, OptionalAuth, Roles, type AuthUser } from '../../common/decorators/auth.decorators';
import { zodPipe } from '../../common/pipes/zod.pipe';
import { PaymentsService } from '../payments/payments.service';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  listMine(@CurrentUser() user: AuthUser): Promise<OrderDto[]> {
    return this.orders.listMine(user.id);
  }

  /** Owners, or guests with the private order token from checkout, can track an order. */
  @OptionalAuth()
  @Get(':id')
  get(
    @CurrentUser() user: AuthUser | undefined,
    @Param('id') id: string,
    @Headers('x-order-token') orderToken: string | undefined,
  ): Promise<OrderDto> {
    return this.orders.getForActor(id, { userId: user?.id ?? null, guestToken: orderToken?.trim() || null });
  }
}

@Roles('ADMIN')
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly payments: PaymentsService,
  ) {}

  @Get()
  list(): Promise<OrderDto[]> {
    return this.orders.adminList();
  }

  @Get(':id')
  get(@Param('id') id: string): Promise<OrderDto> {
    return this.orders.adminGet(id);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body(zodPipe(adminOrderStatusSchema)) input: { status: OrderStatus; trackingNumber?: string | null },
  ): Promise<OrderDto> {
    return this.orders.adminUpdateStatus(id, input.status, input.trackingNumber);
  }

  @Post(':id/refund')
  refund(@Param('id') id: string, @Body(zodPipe(refundSchema)) input: RefundInput) {
    return this.payments.refundOrder(id, input);
  }
}
