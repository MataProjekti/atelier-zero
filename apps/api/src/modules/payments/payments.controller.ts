import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import type { CheckoutResponse } from '@atelier-zero/shared-types';
import {
  checkoutSchema,
  demoConfirmSchema,
  type CheckoutInput,
} from '@atelier-zero/shared-validation';
import { CurrentUser, OptionalAuth, Public, type AuthUser } from '../../common/decorators/auth.decorators';
import { zodPipe } from '../../common/pipes/zod.pipe';
import { PaymentsService } from './payments.service';

@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  /** Validate stock, atomically reserve inventory, create the order and open a Stripe Checkout session. */
  @OptionalAuth()
  @Post('checkout')
  checkout(
    @CurrentUser() user: AuthUser | undefined,
    @Body(zodPipe(checkoutSchema)) input: CheckoutInput,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Headers('x-cart-token') headerCartToken: string | undefined,
    @Req() req: Request,
  ): Promise<CheckoutResponse> {
    const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
    const cartToken = cookies?.az_cart || headerCartToken?.trim() || null;
    return this.payments.checkout(user, input, idempotencyKey, cartToken);
  }

  /** Confirm a demo checkout without Stripe. Disabled automatically when Stripe is configured. */
  @OptionalAuth()
  @Post('checkout/demo-confirm')
  demoConfirm(
    @CurrentUser() user: AuthUser | undefined,
    @Body(zodPipe(demoConfirmSchema)) input: { orderId: string; token?: string },
  ): Promise<{ success: boolean; orderId: string; status: string; alreadyProcessed?: boolean }> {
    return this.payments.demoConfirm({ userId: user?.id ?? null }, input.orderId, input.token);
  }
}

@Controller('webhooks')
export class StripeWebhookController {
  constructor(private readonly payments: PaymentsService) {}

  /**
   * Stripe webhook endpoint. Signature verification uses the raw request body.
   * Delivery is idempotent through the unique PaymentEvent.eventId constraint.
   */
  @Public()
  @HttpCode(200)
  @Post('stripe')
  stripe(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string | undefined,
  ) {
    if (!signature) throw new BadRequestException('Missing Stripe-Signature header.');
    if (!req.rawBody) throw new BadRequestException('Raw request body is unavailable for signature verification.');
    const event = this.payments.constructWebhookEvent(req.rawBody, signature);
    return this.payments.handleStripeEvent(event);
  }
}
