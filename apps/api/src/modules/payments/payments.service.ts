import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import Stripe from 'stripe';
import type { CheckoutResponse, OrderDto } from '@atelier-zero/shared-types';
import type { CheckoutInput, RefundInput } from '@atelier-zero/shared-validation';
import { PrismaService } from '../../common/prisma/prisma.service';
import { MailService } from '../../common/services/mail.service';
import { RedisService } from '../../common/services/redis.service';
import {
  addMinutes,
  asJsonObject,
  cents,
  isPrismaError,
  isoRequired,
  randomToken,
  roundMoney,
  toNumber,
} from '../../common/utils/helpers';
import { AuthUser } from '../../common/decorators/auth.decorators';
import { CartService } from '../cart/cart.service';
import { ConfiguratorService } from '../configurator/configurator.service';
import { InventoryService } from '../inventory/inventory.service';
import { ORDER_INCLUDE, mapOrder } from '../orders/order.mapper';

interface CheckoutLine {
  variantId: string;
  configurationId: string | null;
  productId: string;
  productName: string;
  productSlug: string;
  productImageUrl: string | null;
  sku: string;
  quantity: number;
  unitPrice: number;
  configurationSummary: string | null;
  configurationSnapshot: Prisma.InputJsonValue | undefined;
}

interface ReservationResult {
  received: boolean;
  processed?: boolean;
  duplicate?: boolean;
  ignored?: boolean;
  pending?: boolean;
}

interface RefundReservation {
  refundId: string;
  amountCents: number;
  capturedCents: number;
  provider: string;
  providerPaymentIntent: string | null;
  providerReference: string | null;
  currency: string;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger('PaymentsService');
  private readonly stripe: Stripe | null;
  private readonly demoMode: boolean;
  private readonly webhookSecret: string;
  private readonly webUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly cart: CartService,
    private readonly configurator: ConfiguratorService,
    private readonly inventory: InventoryService,
    private readonly mail: MailService,
    private readonly redis: RedisService,
  ) {
    const secret = this.config.get<string>('STRIPE_SECRET_KEY') || '';
    this.stripe = secret ? new Stripe(secret) : null;
    const demoFlag = this.config.get<string>('PAYMENTS_DEMO');
    this.demoMode = demoFlag === 'true' || (!secret && process.env.NODE_ENV !== 'production');
    this.webhookSecret = this.config.get<string>('STRIPE_WEBHOOK_SECRET') || '';
    this.webUrl = (this.config.get<string>('WEB_URL') || 'http://localhost:3000').replace(/\/$/, '');
  }

  isDemoMode(): boolean {
    return this.demoMode;
  }

  // ── Utilities ──────────────────────────────────────────────────────────────

  private async runSerializable<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>, retries = 3): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.prisma.$transaction(fn, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          timeout: 20_000,
        });
      } catch (error) {
        if (isPrismaError(error, 'P2034') && attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, 40 * (attempt + 1)));
          continue;
        }
        throw error;
      }
    }
  }

  private async nextOrderNumber(): Promise<string> {
    const year = new Date().getFullYear();
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = `AZ-${year}-${randomToken(3).toUpperCase()}`;
      const exists = await this.prisma.order.findUnique({ where: { orderNumber: candidate }, select: { id: true } });
      if (!exists) return candidate;
    }
    return `AZ-${year}-${randomToken(5).toUpperCase()}`;
  }

  private async invalidateStockCaches(): Promise<void> {
    await this.redis.delPattern('catalog:*');
  }

  // ── Checkout ───────────────────────────────────────────────────────────────

  private async resolveLines(
    cart: NonNullable<Awaited<ReturnType<CartService['getExistingCart']>>>,
  ): Promise<CheckoutLine[]> {
    const lines: CheckoutLine[] = [];
    for (const item of cart.items) {
      if (item.configurationId) {
        const priced = await this.configurator.recalculateForOrder(item.configurationId);
        if (!priced.configuration.variantId) throw new ConflictException(`"${item.productName}" has no purchasable variant.`);
        lines.push({
          variantId: priced.configuration.variantId,
          configurationId: item.configurationId,
          productId: item.productId,
          productName: item.productName,
          productSlug: item.productSlug,
          productImageUrl: item.productImageUrl,
          sku: item.sku,
          quantity: item.quantity,
          unitPrice: priced.breakdown.total,
          configurationSummary: priced.summary || null,
          configurationSnapshot: {
            selections: priced.selections,
            dimensions: priced.dimensions,
            summary: priced.summary,
            configurationVersion: priced.configuration.configurationVersion,
          } as unknown as Prisma.InputJsonValue,
        });
      } else {
        const variant = await this.prisma.productVariant.findUnique({
          where: { id: item.variantId },
          include: { product: { select: { id: true, name: true, slug: true, imageUrl: true, basePrice: true, isArchived: true } } },
        });
        if (!variant || variant.product.isArchived) throw new ConflictException(`"${item.productName}" is no longer available.`);
        lines.push({
          variantId: variant.id,
          configurationId: null,
          productId: variant.product.id,
          productName: variant.product.name,
          productSlug: variant.product.slug,
          productImageUrl: variant.product.imageUrl,
          sku: variant.sku,
          quantity: item.quantity,
          unitPrice: roundMoney(toNumber(variant.product.basePrice) + toNumber(variant.priceModifier)),
          configurationSummary: null,
          configurationSnapshot: undefined,
        });
      }
    }
    return lines;
  }

  private async stockError(lines: CheckoutLine[]): Promise<string | null> {
    for (const line of lines) {
      const inventory = await this.prisma.inventory.findUnique({ where: { variantId: line.variantId } });
      const available = inventory ? inventory.quantity - inventory.reservedQuantity : 0;
      if (available < line.quantity) {
        return available <= 0
          ? `"${line.productName}" is currently out of stock.`
          : `Only ${available} of "${line.productName}" remain available. Please update your cart.`;
      }
    }
    return null;
  }

  private buildResponse(
    order: {
      id: string;
      orderNumber: string;
      total: Prisma.Decimal | number;
      currency: string;
      guestToken: string | null;
      reservationExpiresAt: Date | null;
      payments: { provider: string; metadata: Prisma.JsonValue | null }[];
    },
    payment?: { provider: string; metadata: Prisma.JsonValue | null },
  ): CheckoutResponse {
    const activePayment = payment ?? order.payments[0];
    const metadata = asJsonObject(activePayment?.metadata);
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      total: toNumber(order.total),
      currency: order.currency,
      checkoutUrl: typeof metadata.checkoutUrl === 'string' ? metadata.checkoutUrl : null,
      demo: activePayment?.provider === 'demo',
      reservationExpiresAt: isoRequired(order.reservationExpiresAt ?? addMinutes(new Date(), 30)),
      ...(order.guestToken ? { orderToken: order.guestToken } : {}),
    };
  }

  async checkout(
    user: AuthUser | undefined,
    input: CheckoutInput,
    idempotencyHeader: string | undefined,
    cartToken: string | null,
  ): Promise<CheckoutResponse> {
    if (!this.stripe && !this.demoMode) {
      throw new ServiceUnavailableException('Payments are not configured on this server.');
    }
    const key = (input.idempotencyKey || idempotencyHeader || `auto_${randomToken(16)}`).trim();
    const existing = await this.prisma.order.findUnique({ where: { idempotencyKey: key }, include: { payments: true } });
    if (existing) {
      if (existing.status === 'PENDING_PAYMENT' && existing.reservationExpiresAt && existing.reservationExpiresAt.getTime() > Date.now()) {
        return this.buildResponse(existing);
      }
      if (existing.status === 'PENDING_PAYMENT') {
        await this.inventory.releaseReservation(existing.id);
        throw new ConflictException('Your previous checkout attempt expired and its stock reservation was released. Please try again.');
      }
      if (existing.status === 'CANCELLED') {
        throw new ConflictException('This checkout attempt was cancelled. Start a new checkout to try again.');
      }
      return this.buildResponse(existing);
    }

    const actor = { userId: user?.id ?? null, guestToken: user ? null : cartToken };
    const cart = await this.cart.getExistingCart({ userId: actor.userId, guestToken: actor.guestToken });
    if (!cart || cart.items.length === 0) throw new BadRequestException('Your cart is empty.');

    const email = input.email || user?.email;
    if (!email) throw new BadRequestException('An email address is required for guest checkout.');
    const billingAddress = input.billingAddress ?? input.shippingAddress;

    // Cancel older unpaid attempts for the same cart so they cannot double-reserve stock.
    const stalePending = await this.prisma.order.findMany({
      where: { cartId: cart.id, status: 'PENDING_PAYMENT', idempotencyKey: { not: key } },
      select: { id: true },
    });
    for (const stale of stalePending) await this.inventory.releaseReservation(stale.id);

    const lines = await this.resolveLines(cart);
    const stockMessage = await this.stockError(lines);
    if (stockMessage) throw new ConflictException(stockMessage);

    const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0));
    const shipping = subtotal >= 1500 ? 0 : 60;
    const total = roundMoney(subtotal + shipping);
    const currency = cart.currency || 'EUR';
    const reservationExpiresAt = addMinutes(new Date(), 30);
    const provider = this.demoMode ? 'demo' : 'stripe';
    const orderNumber = await this.nextOrderNumber();

    let created: Prisma.OrderGetPayload<{ include: { payments: true } }>;
    try {
      created = await this.runSerializable(async (tx) => {
        for (const line of lines) {
          const reserved = await tx.$executeRaw`UPDATE "inventory" SET "reserved_quantity" = "reserved_quantity" + ${line.quantity} WHERE "variant_id" = ${line.variantId} AND ("quantity" - "reserved_quantity") >= ${line.quantity}`;
          if (reserved !== 1) {
            throw new ConflictException(`"${line.productName}" no longer has enough stock. Please update your cart.`);
          }
        }
        const order = await tx.order.create({
          data: {
            orderNumber,
            userId: actor.userId,
            cartId: cart.id,
            email,
            status: 'PENDING_PAYMENT',
            subtotal,
            discount: 0,
            shipping,
            tax: 0,
            total,
            currency,
            shippingAddress: input.shippingAddress as unknown as Prisma.InputJsonValue,
            billingAddress: billingAddress as unknown as Prisma.InputJsonValue,
            idempotencyKey: key,
            guestToken: actor.userId ? null : randomToken(24),
            reservationExpiresAt,
            items: {
              create: lines.map((line) => ({
                productId: line.productId,
                variantId: line.variantId,
                configurationId: line.configurationId,
                productName: line.productName,
                productSlug: line.productSlug,
                productImageUrl: line.productImageUrl,
                sku: line.sku,
                unitPrice: line.unitPrice,
                quantity: line.quantity,
                configurationSummary: line.configurationSummary,
                ...(line.configurationSnapshot ? { configurationSnapshot: line.configurationSnapshot } : {}),
              })),
            },
          },
        });
        await tx.payment.create({
          data: {
            orderId: order.id,
            provider,
            status: 'PENDING',
            amount: total,
            currency,
            idempotencyKey: `pay_${order.id}`,
          },
        });
        return tx.order.findUniqueOrThrow({ where: { id: order.id }, include: { payments: true } });
      });
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        const raced = await this.prisma.order.findUnique({ where: { idempotencyKey: key }, include: { payments: true } });
        if (raced && raced.status !== 'CANCELLED') return this.buildResponse(raced);
        throw new ConflictException('This checkout key is already in use. Please retry with a new checkout attempt.');
      }
      throw error;
    }

    const payment = created.payments[0];
    if (this.demoMode) {
      const checkoutUrl = `${this.webUrl}/checkout/success?order=${created.id}&demo=1${created.guestToken ? `&token=${created.guestToken}` : ''}`;
      const metadata = { checkoutUrl, demo: true } as Prisma.InputJsonValue;
      const updated = await this.prisma.payment.update({
        where: { id: payment.id },
        data: { providerReference: `demo_${created.id}`, metadata },
      });
      return this.buildResponse(created, updated);
    }

    try {
      if (!this.stripe) throw new Error('Stripe is not configured');
      const session = await this.stripe.checkout.sessions.create(
        {
          mode: 'payment',
          customer_email: email,
          line_items: lines.map((line) => ({
            quantity: line.quantity,
            price_data: {
              currency: currency.toLowerCase(),
              unit_amount: cents(line.unitPrice),
              product_data: {
                name: line.productName,
                ...(line.configurationSummary ? { description: line.configurationSummary.slice(0, 400) } : {}),
              },
            },
          })),
          ...(shipping > 0
            ? {
                shipping_options: [
                  {
                    shipping_rate_data: {
                      type: 'fixed_amount' as const,
                      fixed_amount: { amount: cents(shipping), currency: currency.toLowerCase() },
                      display_name: 'White-glove delivery',
                    },
                  },
                ],
              }
            : {}),
          success_url: `${this.webUrl}/checkout/success?order=${created.id}&session_id={CHECKOUT_SESSION_ID}${created.guestToken ? `&token=${created.guestToken}` : ''}`,
          cancel_url: `${this.webUrl}/checkout/cancel?order=${created.id}`,
          metadata: { orderId: created.id, orderNumber: created.orderNumber },
          payment_intent_data: { metadata: { orderId: created.id, orderNumber: created.orderNumber } },
        },
        { idempotencyKey: `checkout-session-${created.id}` },
      );
      if (!session.url) throw new Error('Stripe did not return a Checkout URL');
      const updated = await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          providerReference: session.id,
          metadata: { checkoutUrl: session.url, stripeSessionId: session.id } as Prisma.InputJsonValue,
        },
      });
      return this.buildResponse(created, updated);
    } catch (error) {
      this.logger.error(`Stripe Checkout session creation failed: ${(error as Error).message}`);
      await this.inventory.releaseReservation(created.id);
      throw new ServiceUnavailableException('The payment provider is unavailable. No charge was made. Please try again.');
    }
  }

  // ── Webhooks ───────────────────────────────────────────────────────────────

  constructWebhookEvent(rawBody: Buffer, signature: string): Stripe.Event {
    if (!this.stripe || !this.webhookSecret) {
      throw new BadRequestException('Stripe webhooks are not configured on this server.');
    }
    try {
      return this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret);
    } catch {
      throw new BadRequestException('Invalid Stripe webhook signature.');
    }
  }

  async handleStripeEvent(event: Stripe.Event): Promise<ReservationResult> {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.payment_status !== 'paid') return { received: true, pending: true };
        const payment = await this.prisma.payment.findUnique({ where: { providerReference: session.id } });
        if (!payment) {
          this.logger.warn(`No payment found for Stripe session ${session.id}`);
          return { received: true, ignored: true };
        }
        const paymentIntent =
          typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent?.id ?? null);
        return this.fulfillPayment(
          payment.id,
          event.id,
          event.type,
          { eventId: event.id, type: event.type, sessionId: session.id, paymentStatus: session.payment_status },
          paymentIntent,
        );
      }
      case 'payment_intent.succeeded': {
        const intent = event.data.object as Stripe.PaymentIntent;
        const payment = await this.findPaymentForIntent(intent.id, intent.metadata?.orderId);
        if (!payment) return { received: true, ignored: true };
        return this.fulfillPayment(
          payment.id,
          event.id,
          event.type,
          { eventId: event.id, type: event.type, paymentIntentId: intent.id },
          intent.id,
        );
      }
      case 'checkout.session.expired': {
        const session = event.data.object as Stripe.Checkout.Session;
        const payment = await this.prisma.payment.findUnique({ where: { providerReference: session.id } });
        if (!payment) return { received: true, ignored: true };
        return this.expirePayment(payment.id, event.id, event.type);
      }
      case 'payment_intent.payment_failed': {
        const intent = event.data.object as Stripe.PaymentIntent;
        const payment = await this.findPaymentForIntent(intent.id, intent.metadata?.orderId);
        if (!payment) return { received: true, ignored: true };
        return this.expirePayment(payment.id, event.id, event.type);
      }
      default:
        return { received: true, ignored: true };
    }
  }

  private async findPaymentForIntent(intentId: string, orderId?: string) {
    const byIntent = await this.prisma.payment.findFirst({ where: { providerPaymentIntent: intentId } });
    if (byIntent) return byIntent;
    if (!orderId) return null;
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: { orderBy: { createdAt: 'desc' } } },
    });
    return order?.payments.find((payment) => payment.status === 'PENDING' || payment.status === 'REQUIRES_ACTION') ?? null;
  }

  /**
   * Idempotent payment fulfilment. The unique PaymentEvent.eventId guarantees an
   * event is applied at most once, even when Stripe retries deliveries.
   */
  private async fulfillPayment(
    paymentId: string,
    eventId: string,
    eventType: string,
    payload: Record<string, unknown>,
    providerPaymentIntent?: string | null,
  ): Promise<ReservationResult> {
    let emailJob: { to: string; orderNumber: string; total: number; currency: string; items: { name: string; quantity: number; unitPrice: number; configurationSummary?: string | null }[] } | null = null;

    try {
      const result = await this.runSerializable(async (tx) => {
        const payment = await tx.payment.findUnique({
          where: { id: paymentId },
          include: { order: { include: { items: true } } },
        });
        if (!payment) throw new NotFoundException('Payment not found.');

        const alreadyPaid = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(payment.status);
        await tx.paymentEvent.create({
          data: { paymentId, eventId, type: eventType, payload: payload as Prisma.InputJsonValue },
        });
        if (alreadyPaid) return { processed: false, duplicate: false, email: null };

        // Consume reserved stock (or available stock for a late payment after reservation expiry).
        await this.inventory.consumeReservation(tx, payment.orderId);

        const metadata = { ...asJsonObject(payment.metadata), paidAt: new Date().toISOString() };
        await tx.payment.update({
          where: { id: paymentId },
          data: {
            status: 'PAID',
            ...(providerPaymentIntent ? { providerPaymentIntent } : {}),
            metadata: metadata as Prisma.InputJsonValue,
          },
        });
        const order = await tx.order.update({
          where: { id: payment.orderId },
          data: {
            status: 'PAID',
            paidAt: payment.order.paidAt ?? new Date(),
            reservationExpiresAt: null,
          },
          include: { items: true },
        });
        if (order.cartId) {
          await tx.cart.updateMany({ where: { id: order.cartId }, data: { status: 'CONVERTED' } });
        }
        return {
          processed: true,
          duplicate: false,
          email: {
            to: order.email,
            orderNumber: order.orderNumber,
            total: toNumber(order.total),
            currency: order.currency,
            items: order.items.map((item) => ({
              name: item.productName,
              quantity: item.quantity,
              unitPrice: toNumber(item.unitPrice),
              configurationSummary: item.configurationSummary,
            })),
          },
        };
      });
      emailJob = result.email;
    } catch (error) {
      if (isPrismaError(error, 'P2002')) return { received: true, duplicate: true };
      throw error;
    }

    await this.invalidateStockCaches();
    if (emailJob) {
      await this.mail
        .queueOrderConfirmation({ ...emailJob, demo: this.demoMode })
        .catch((error) => this.logger.error(`Could not queue order email: ${(error as Error).message}`));
    }
    return { received: true, processed: true, duplicate: false };
  }

  private async expirePayment(paymentId: string, eventId: string, eventType: string): Promise<ReservationResult> {
    let orderToRelease: string | null = null;
    try {
      await this.runSerializable(async (tx) => {
        const payment = await tx.payment.findUnique({ where: { id: paymentId } });
        if (!payment) return;
        await tx.paymentEvent.create({
          data: { paymentId, eventId, type: eventType, payload: { eventId, type: eventType } },
        });
        if (['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(payment.status)) return;
        await tx.payment.update({ where: { id: paymentId }, data: { status: 'FAILED' } });
        orderToRelease = payment.orderId;
      });
    } catch (error) {
      if (isPrismaError(error, 'P2002')) return { received: true, duplicate: true };
      throw error;
    }
    if (orderToRelease) await this.inventory.releaseReservation(orderToRelease);
    return { received: true, processed: true };
  }

  /** Local development only: simulate a successful provider webhook for a demo checkout. */
  async demoConfirm(
    actor: { userId?: string | null; guestToken?: string | null },
    orderId: string,
    token?: string,
  ): Promise<{ success: boolean; orderId: string; status: string; alreadyProcessed?: boolean }> {
    if (!this.demoMode) throw new ForbiddenException('Demo payment confirmation is disabled.');
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: { orderBy: { createdAt: 'desc' } } },
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.userId) {
      if (actor.userId !== order.userId) throw new ForbiddenException('You do not have access to this order.');
    } else if (!token || token !== order.guestToken) {
      throw new ForbiddenException('The order token is missing or invalid.');
    }
    if (['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(order.status)) {
      return { success: true, orderId, status: order.status, alreadyProcessed: true };
    }
    if (order.status !== 'PENDING_PAYMENT') {
      throw new BadRequestException(`Order is ${order.status} and can no longer be paid.`);
    }
    const payment = order.payments.find((item) => item.provider === 'demo') ?? order.payments[0];
    if (!payment) throw new BadRequestException('No payment record found for this order.');
    await this.fulfillPayment(
      payment.id,
      `demo_evt_${payment.id}`,
      'demo.checkout.completed',
      { orderId: order.id, demo: true },
      `demo_pi_${order.id}`,
    );
    return { success: true, orderId, status: 'PAID' };
  }

  // ── Refunds ────────────────────────────────────────────────────────────────

  async refundOrder(
    orderId: string,
    input: RefundInput,
  ): Promise<{ order: OrderDto; refund: { id: string; amount: number; providerReference: string; status: string } }> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: { orderBy: { createdAt: 'desc' } } },
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (!['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'PARTIALLY_REFUNDED'].includes(order.status)) {
      throw new BadRequestException('Only paid orders can be refunded.');
    }
    const payment = order.payments.find((item) => item.status === 'PAID' || item.status === 'PARTIALLY_REFUNDED');
    if (!payment) throw new BadRequestException('No captured payment was found for this order.');

    // Reserve the refund amount under a row lock before calling the provider.
    let reservation: RefundReservation;
    try {
      reservation = await this.runSerializable(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "id" = ${payment.id} FOR UPDATE`;
        const fresh = await tx.payment.findUnique({ where: { id: payment.id } });
        if (!fresh) throw new NotFoundException('Payment not found.');
        const capturedCents = cents(toNumber(fresh.amount));
        const refundedCents = cents(toNumber(fresh.refundedAmount));
        const remainingCents = capturedCents - refundedCents;
        if (remainingCents <= 0) throw new BadRequestException('This payment has already been fully refunded.');
        const amountCents = input.amount !== undefined ? cents(input.amount) : remainingCents;
        if (amountCents <= 0) throw new BadRequestException('The refund amount must be greater than zero.');
        if (amountCents > remainingCents) {
          throw new BadRequestException(
            `The refund amount cannot exceed the remaining ${roundMoney(remainingCents / 100)} ${fresh.currency}.`,
          );
        }
        const refund = await tx.refund.create({
          data: {
            paymentId: fresh.id,
            orderId,
            amount: amountCents / 100,
            reason: input.reason?.trim() || null,
            status: 'PENDING',
          },
        });
        const nextRefunded = refundedCents + amountCents;
        await tx.payment.update({
          where: { id: fresh.id },
          data: {
            refundedAmount: nextRefunded / 100,
            status: nextRefunded >= capturedCents ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
          },
        });
        return {
          refundId: refund.id,
          amountCents,
          capturedCents,
          provider: fresh.provider,
          providerPaymentIntent: fresh.providerPaymentIntent,
          providerReference: fresh.providerReference,
          currency: fresh.currency,
        };
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw error;
    }

    let providerReference: string;
    let providerStatus = 'SUCCEEDED';
    try {
      if (reservation.provider === 'stripe') {
        if (!this.stripe) throw new ServiceUnavailableException('Stripe is not configured on this server.');
        let paymentIntent = reservation.providerPaymentIntent;
        if (!paymentIntent && reservation.providerReference) {
          const session = await this.stripe.checkout.sessions.retrieve(reservation.providerReference);
          paymentIntent = typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent?.id ?? null);
        }
        if (!paymentIntent) throw new BadRequestException('The captured Stripe payment reference could not be found.');
        const refund = await this.stripe.refunds.create(
          {
            payment_intent: paymentIntent,
            amount: reservation.amountCents,
            reason: 'requested_by_customer',
            metadata: { orderId, orderNumber: order.orderNumber, refundId: reservation.refundId },
          },
          { idempotencyKey: `refund-${reservation.refundId}` },
        );
        providerReference = refund.id;
        providerStatus = refund.status === 'pending' ? 'PENDING' : 'SUCCEEDED';
      } else {
        providerReference = `demo_refund_${randomToken(8)}`;
      }
    } catch (error) {
      // Roll back the reservation if the provider rejected the refund.
      await this.prisma.$transaction(async (tx) => {
        await tx.refund.deleteMany({ where: { id: reservation.refundId, status: 'PENDING' } });
        const current = await tx.payment.findUnique({ where: { id: payment.id } });
        if (current) {
          const restoredCents = Math.max(0, cents(toNumber(current.refundedAmount)) - reservation.amountCents);
          await tx.payment.update({
            where: { id: current.id },
            data: {
              refundedAmount: restoredCents / 100,
              status: restoredCents <= 0 ? 'PAID' : 'PARTIALLY_REFUNDED',
            },
          });
        }
      });
      if (error instanceof HttpException) throw error;
      this.logger.error(`Refund failed: ${(error as Error).message}`);
      throw new BadGatewayException('The payment provider could not complete the refund. No refund was issued.');
    }

    const finalOrder = await this.prisma.$transaction(async (tx) => {
      await tx.refund.update({ where: { id: reservation.refundId }, data: { providerReference, status: providerStatus } });
      const fresh = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
      const fullyRefunded = cents(toNumber(fresh.refundedAmount)) >= reservation.capturedCents;
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: fullyRefunded ? 'REFUNDED' : 'PARTIALLY_REFUNDED' },
      });
      await tx.order.update({
        where: { id: orderId },
        data: { status: fullyRefunded ? 'REFUNDED' : 'PARTIALLY_REFUNDED' },
      });
      if (fullyRefunded) await this.inventory.restock(tx, orderId);
      return tx.order.findUniqueOrThrow({ where: { id: orderId }, include: ORDER_INCLUDE });
    });

    await this.invalidateStockCaches();
    await this.mail
      .queueRefundConfirmation({
        to: finalOrder.email,
        orderNumber: finalOrder.orderNumber,
        amount: reservation.amountCents / 100,
        currency: finalOrder.currency,
      })
      .catch((error) => this.logger.error(`Could not queue refund email: ${(error as Error).message}`));

    return {
      order: mapOrder(finalOrder),
      refund: {
        id: reservation.refundId,
        amount: reservation.amountCents / 100,
        providerReference,
        status: providerStatus,
      },
    };
  }

  // ── Background job: release abandoned checkout reservations ─────────────────

  @Cron(CronExpression.EVERY_MINUTE)
  async releaseExpiredReservations(): Promise<void> {
    try {
      const released = await this.inventory.releaseExpiredReservations();
      if (released > 0) {
        this.logger.log(`Released ${released} expired inventory reservation(s).`);
        await this.invalidateStockCaches();
      }
    } catch (error) {
      this.logger.error(`Reservation expiry job failed: ${(error as Error).message}`);
    }
  }
}
