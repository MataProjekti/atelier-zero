import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { CartDto, CartItemDto, ConfigurationDimensions, ConfigurationSelection } from '@atelier-zero/shared-types';
import type { CartAddInput } from '@atelier-zero/shared-validation';
import { PrismaService } from '../../common/prisma/prisma.service';
import { isoRequired, randomToken, roundMoney, toNumber } from '../../common/utils/helpers';
import { ConfiguratorService } from '../configurator/configurator.service';

export interface CartActor {
  userId?: string | null;
  guestToken?: string | null;
}

export interface CartResult {
  cart: CartDto;
  /** Guest cart token to set as a cookie, or null when the cart belongs to a signed-in user. */
  guestToken: string | null;
}

const CART_INCLUDE = {
  items: {
    orderBy: { createdAt: 'asc' },
    include: {
      variant: { include: { inventory: true, product: { select: { id: true, name: true, slug: true, imageUrl: true, basePrice: true, isArchived: true, currency: true } } } },
      configuration: { select: { id: true } },
    },
  },
} satisfies Prisma.CartInclude;

type CartWithItems = Prisma.CartGetPayload<{ include: typeof CART_INCLUDE }>;

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configurator: ConfiguratorService,
  ) {}

  // ── Cart resolution ────────────────────────────────────────────────────────

  private async findActiveUserCart(userId: string): Promise<CartWithItems | null> {
    return this.prisma.cart.findFirst({
      where: { userId, status: 'ACTIVE' },
      orderBy: { updatedAt: 'desc' },
      include: CART_INCLUDE,
    });
  }

  private async createUserCart(userId: string): Promise<CartWithItems> {
    return this.prisma.cart.create({ data: { userId, status: 'ACTIVE' }, include: CART_INCLUDE });
  }

  private async createGuestCart(token?: string | null): Promise<{ cart: CartWithItems; token: string }> {
    let candidate = token?.trim() || randomToken(24);
    // A guest token is unique across all carts. If it already points to a converted/abandoned cart, issue a new one.
    if (await this.prisma.cart.findUnique({ where: { guestToken: candidate }, select: { id: true } })) {
      candidate = randomToken(24);
    }
    const cart = await this.prisma.cart.create({ data: { guestToken: candidate, status: 'ACTIVE' }, include: CART_INCLUDE });
    return { cart, token: candidate };
  }

  private async mergeGuestCartIntoUser(userId: string, guestToken: string, userCart: CartWithItems): Promise<CartWithItems> {
    const guestCart = await this.prisma.cart.findFirst({
      where: { guestToken, userId: null, status: 'ACTIVE' },
      include: CART_INCLUDE,
    });
    if (!guestCart || guestCart.id === userCart.id) return userCart;

    await this.prisma.$transaction(async (tx) => {
      const current = await tx.cartItem.findMany({ where: { cartId: userCart.id } });
      for (const item of guestCart.items) {
        const match = current.find(
          (existing) => existing.variantId === item.variantId && existing.configurationId === item.configurationId,
        );
        if (match) {
          await tx.cartItem.update({
            where: { id: match.id },
            data: { quantity: Math.min(10, match.quantity + item.quantity) },
          });
        } else {
          await tx.cartItem.create({
            data: {
              cartId: userCart.id,
              variantId: item.variantId,
              configurationId: item.configurationId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
            },
          });
        }
      }
      await tx.cart.delete({ where: { id: guestCart.id } });
    });
    await this.touchCart(userCart.id);
    const refreshed = await this.findActiveUserCart(userId);
    return refreshed ?? userCart;
  }

  private async resolveCart(actor: CartActor): Promise<{ cart: CartWithItems; guestToken: string | null }> {
    if (actor.userId) {
      let cart = await this.findActiveUserCart(actor.userId);
      if (!cart) cart = await this.createUserCart(actor.userId);
      if (actor.guestToken) cart = await this.mergeGuestCartIntoUser(actor.userId, actor.guestToken, cart);
      return { cart, guestToken: null };
    }
    if (actor.guestToken) {
      const existing = await this.prisma.cart.findFirst({
        where: { guestToken: actor.guestToken, userId: null, status: 'ACTIVE' },
        include: CART_INCLUDE,
      });
      if (existing) return { cart: existing, guestToken: actor.guestToken };
    }
    const created = await this.createGuestCart(actor.guestToken);
    return { cart: created.cart, guestToken: created.token };
  }

  private async touchCart(cartId: string): Promise<void> {
    await this.prisma.cart.update({ where: { id: cartId }, data: { updatedAt: new Date() } }).catch(() => undefined);
  }

  // ── Mapping ────────────────────────────────────────────────────────────────

  private async mapCart(cart: CartWithItems): Promise<CartDto> {
    const items: CartItemDto[] = [];
    for (const item of cart.items) {
      const variant = item.variant;
      const product = variant.product;
      const inventory = variant.inventory;
      const availableStock = Math.max(0, (inventory?.quantity ?? variant.stock) - (inventory?.reservedQuantity ?? 0));

      let unitPrice = roundMoney(toNumber(product.basePrice) + toNumber(variant.priceModifier));
      let configurationSummary: string | null = null;
      let configurationSelections: ConfigurationSelection | null = null;
      let configurationDimensions: ConfigurationDimensions | null = null;
      let stockForItem = availableStock;

      if (item.configurationId) {
        try {
          const evaluated = await this.configurator.evaluateStored(item.configurationId);
          configurationSelections = evaluated.selections;
          configurationDimensions = evaluated.dimensions;
          configurationSummary = evaluated.summary;
          if (evaluated.breakdown.valid) {
            unitPrice = evaluated.breakdown.total;
          } else {
            unitPrice = toNumber(evaluated.config.calculatedPrice);
            configurationSummary = `${evaluated.summary || 'Custom configuration'} · needs review`;
          }
          const configVariant = evaluated.config.variantId ?? variant.id;
          const configVariantRow = configVariant === variant.id
            ? variant
            : await this.prisma.productVariant.findUnique({ where: { id: configVariant }, include: { inventory: true } });
          if (configVariantRow) {
            stockForItem = Math.max(
              0,
              (configVariantRow.inventory?.quantity ?? configVariantRow.stock) - (configVariantRow.inventory?.reservedQuantity ?? 0),
            );
          }
        } catch {
          unitPrice = toNumber(item.unitPrice);
          configurationSummary = 'Configuration unavailable · needs review';
        }
      }

      items.push({
        id: item.id,
        cartId: item.cartId,
        variantId: variant.id,
        quantity: item.quantity,
        configurationId: item.configurationId,
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        productImageUrl: product.imageUrl,
        variantName: variant.name,
        sku: variant.sku,
        unitPrice,
        lineTotal: roundMoney(unitPrice * item.quantity),
        availableStock: product.isArchived ? 0 : stockForItem,
        availability:
          product.isArchived || stockForItem <= 0
            ? 'OUT_OF_STOCK'
            : stockForItem <= (inventory?.lowStockThreshold ?? 3)
              ? 'LOW_STOCK'
              : 'IN_STOCK',
        configurationSummary,
        configurationSelections,
        configurationDimensions,
      });
    }

    return {
      id: cart.id,
      status: cart.status,
      items,
      subtotal: roundMoney(items.reduce((sum, item) => sum + item.lineTotal, 0)),
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      currency: cart.items[0]?.variant.product.currency ?? 'EUR',
      updatedAt: isoRequired(cart.updatedAt),
    };
  }

  // ── Public operations ──────────────────────────────────────────────────────

  async getCart(actor: CartActor): Promise<CartResult> {
    const { cart, guestToken } = await this.resolveCart(actor);
    return { cart: await this.mapCart(cart), guestToken };
  }

  private async variantStock(variantId: string) {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { inventory: true, product: { select: { id: true, name: true, isArchived: true, currency: true, basePrice: true } } },
    });
    if (!variant || variant.product.isArchived) throw new NotFoundException('This product is no longer available.');
    const available = Math.max(0, (variant.inventory?.quantity ?? variant.stock) - (variant.inventory?.reservedQuantity ?? 0));
    return { variant, available };
  }

  async addItem(actor: CartActor, input: CartAddInput, configToken?: string | null): Promise<CartResult> {
    const { cart, guestToken } = await this.resolveCart(actor);
    let variantId: string;
    let unitPrice: number;

    if (input.configurationId) {
      const config = await this.prisma.configuration.findUnique({ where: { id: input.configurationId } });
      if (!config) throw new NotFoundException('Configuration not found.');
      this.configurator.assertCanUse(config, { userId: actor.userId ?? null, guestToken: configToken ?? null });
      const { configuration: priced } = await this.configurator.recalculateForOrder(config.id);
      if (!priced.variantId) throw new BadRequestException('This configuration has no purchasable variant.');
      variantId = priced.variantId;
      unitPrice = priced.calculatedPrice;
    } else {
      if (!input.variantId) throw new BadRequestException('variantId is required.');
      const { variant } = await this.variantStock(input.variantId);
      variantId = variant.id;
      unitPrice = roundMoney(toNumber(variant.product.basePrice) + toNumber(variant.priceModifier));
    }

    const { available } = await this.variantStock(variantId);
    const existing = cart.items.find(
      (item) => item.variantId === variantId && (item.configurationId ?? null) === (input.configurationId ?? null),
    );
    const desiredQuantity = (existing?.quantity ?? 0) + input.quantity;

    if (available <= 0) throw new ConflictException('This object is currently out of stock.');
    if (desiredQuantity > available) {
      throw new ConflictException(`Only ${available} piece${available === 1 ? '' : 's'} available. Your cart already holds ${existing?.quantity ?? 0}.`);
    }
    if (desiredQuantity > 10) throw new BadRequestException('You can order at most 10 units of one object.');

    if (existing) {
      await this.prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: desiredQuantity, unitPrice },
      });
    } else {
      await this.prisma.cartItem.create({
        data: {
          cartId: cart.id,
          variantId,
          configurationId: input.configurationId ?? null,
          quantity: input.quantity,
          unitPrice,
        },
      });
    }
    await this.touchCart(cart.id);
    return this.getCart({ userId: actor.userId, guestToken });
  }

  async updateItem(actor: CartActor, itemId: string, quantity: number): Promise<CartResult> {
    const { cart, guestToken } = await this.resolveCart(actor);
    const item = cart.items.find((entry) => entry.id === itemId);
    if (!item) throw new NotFoundException('Cart item not found.');
    const variantId = item.configurationId ? await this.resolveConfigVariant(item.configurationId, item.variantId) : item.variantId;
    const { available } = await this.variantStock(variantId);
    if (quantity > available) {
      throw new ConflictException(`Only ${available} piece${available === 1 ? '' : 's'} available.`);
    }
    await this.prisma.cartItem.update({ where: { id: itemId }, data: { quantity } });
    await this.touchCart(cart.id);
    return this.getCart({ userId: actor.userId, guestToken });
  }

  private async resolveConfigVariant(configurationId: string, fallbackVariantId: string): Promise<string> {
    const config = await this.prisma.configuration.findUnique({ where: { id: configurationId }, select: { variantId: true } });
    return config?.variantId ?? fallbackVariantId;
  }

  async removeItem(actor: CartActor, itemId: string): Promise<CartResult> {
    const { cart, guestToken } = await this.resolveCart(actor);
    const result = await this.prisma.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } });
    if (result.count === 0) throw new NotFoundException('Cart item not found.');
    await this.touchCart(cart.id);
    return this.getCart({ userId: actor.userId, guestToken });
  }

  async clear(actor: CartActor): Promise<CartResult> {
    const { cart, guestToken } = await this.resolveCart(actor);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await this.touchCart(cart.id);
    return this.getCart({ userId: actor.userId, guestToken });
  }

  /**
   * Non-mutating lookup used by checkout: returns null when there is no active cart.
   */
  async getExistingCart(actor: CartActor): Promise<CartDto | null> {
    let cart: CartWithItems | null = null;
    if (actor.userId) {
      cart = await this.findActiveUserCart(actor.userId);
      if (cart && actor.guestToken) cart = await this.mergeGuestCartIntoUser(actor.userId, actor.guestToken, cart);
    } else if (actor.guestToken) {
      cart = await this.prisma.cart.findFirst({
        where: { guestToken: actor.guestToken, userId: null, status: 'ACTIVE' },
        include: CART_INCLUDE,
      });
    }
    return cart ? this.mapCart(cart) : null;
  }
}
