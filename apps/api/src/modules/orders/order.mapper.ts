import { Prisma } from '@prisma/client';
import type {
  ConfigurationDimensions,
  ConfigurationSelection,
  OrderAddress,
  OrderDto,
  OrderItemDto,
  PaymentDto,
} from '@atelier-zero/shared-types';
import { asJsonObject, iso, isoRequired, toNumber } from '../../common/utils/helpers';

export const ORDER_INCLUDE = {
  items: { orderBy: { createdAt: 'asc' } },
  payments: { orderBy: { createdAt: 'desc' } },
  user: { select: { name: true, email: true } },
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

function addressFrom(value: unknown): OrderAddress {
  const raw = asJsonObject(value);
  return {
    fullName: String(raw.fullName ?? ''),
    street: String(raw.street ?? ''),
    line2: typeof raw.line2 === 'string' ? raw.line2 : null,
    city: String(raw.city ?? ''),
    postalCode: String(raw.postalCode ?? ''),
    country: String(raw.country ?? ''),
    phone: typeof raw.phone === 'string' ? raw.phone : null,
  };
}

export function mapPayment(payment: OrderWithRelations['payments'][number]): PaymentDto {
  const metadata = asJsonObject(payment.metadata);
  return {
    id: payment.id,
    orderId: payment.orderId,
    provider: payment.provider,
    providerReference: payment.providerReference,
    status: payment.status,
    amount: toNumber(payment.amount),
    currency: payment.currency,
    refundedAmount: toNumber(payment.refundedAmount),
    checkoutUrl: typeof metadata.checkoutUrl === 'string' ? metadata.checkoutUrl : null,
    createdAt: isoRequired(payment.createdAt),
    updatedAt: isoRequired(payment.updatedAt),
  };
}

export function mapOrderItem(item: OrderWithRelations['items'][number]): OrderItemDto {
  const snapshot = asJsonObject(item.configurationSnapshot);
  const selections = snapshot.selections ? (snapshot.selections as unknown as ConfigurationSelection) : null;
  const dimensions = snapshot.dimensions ? (snapshot.dimensions as unknown as ConfigurationDimensions) : null;
  return {
    id: item.id,
    productId: item.productId,
    productName: item.productName,
    productSlug: item.productSlug,
    productImageUrl: item.productImageUrl,
    variantId: item.variantId,
    sku: item.sku,
    unitPrice: toNumber(item.unitPrice),
    quantity: item.quantity,
    lineTotal: Math.round(toNumber(item.unitPrice) * item.quantity * 100) / 100,
    configurationId: item.configurationId,
    configurationSummary: item.configurationSummary,
    configurationSelections: selections,
    configurationDimensions: dimensions,
    configurationVersion: typeof snapshot.configurationVersion === 'number' ? snapshot.configurationVersion : null,
  };
}

export function mapOrder(order: OrderWithRelations): OrderDto {
  const payments = [...order.payments].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const primaryPayment = payments.find((payment) => payment.status === 'PAID') ?? payments[0] ?? null;
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    email: order.email,
    status: order.status,
    subtotal: toNumber(order.subtotal),
    discount: toNumber(order.discount),
    shipping: toNumber(order.shipping),
    tax: toNumber(order.tax),
    total: toNumber(order.total),
    currency: order.currency,
    shippingAddress: addressFrom(order.shippingAddress),
    billingAddress: addressFrom(order.billingAddress),
    items: order.items.map((item) => mapOrderItem(item)),
    payment: primaryPayment ? mapPayment(primaryPayment) : null,
    reservationExpiresAt: iso(order.reservationExpiresAt),
    paidAt: iso(order.paidAt),
    createdAt: isoRequired(order.createdAt),
    updatedAt: isoRequired(order.updatedAt),
    trackingNumber: order.trackingNumber,
    customerName: order.user?.name ?? null,
  };
}
