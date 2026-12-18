import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  AddressDto,
  AddressInput,
  AdminUserDto,
  Role,
  WishlistDto,
} from '@atelier-zero/shared-types';
import type { AddressInputSchema } from '@atelier-zero/shared-validation';
import { PrismaService } from '../../common/prisma/prisma.service';
import { iso, isoRequired, toNumber } from '../../common/utils/helpers';
import { ProductsService } from '../products/products.service';
import { toBusinessAccountDto } from './user.mapper';

const PAID_STATUSES = ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'] as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
  ) {}

  // ── Addresses ──────────────────────────────────────────────────────────────

  private toAddressDto(address: Prisma.AddressGetPayload<object>): AddressDto {
    return {
      id: address.id,
      userId: address.userId,
      label: address.label,
      street: address.street,
      line2: address.line2,
      city: address.city,
      postalCode: address.postalCode,
      country: address.country,
      isDefaultShipping: address.isDefaultShipping,
      isDefaultBilling: address.isDefaultBilling,
    };
  }

  async listAddresses(userId: string): Promise<AddressDto[]> {
    const addresses = await this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefaultShipping: 'desc' }, { createdAt: 'desc' }],
    });
    return addresses.map((address) => this.toAddressDto(address));
  }

  async createAddress(userId: string, input: AddressInputSchema): Promise<AddressDto> {
    const existing = await this.prisma.address.count({ where: { userId } });
    const makeShippingDefault = input.isDefaultShipping ?? existing === 0;
    const makeBillingDefault = input.isDefaultBilling ?? existing === 0;
    const address = await this.prisma.$transaction(async (tx) => {
      if (makeShippingDefault) {
        await tx.address.updateMany({ where: { userId }, data: { isDefaultShipping: false } });
      }
      if (makeBillingDefault) {
        await tx.address.updateMany({ where: { userId }, data: { isDefaultBilling: false } });
      }
      return tx.address.create({
        data: {
          userId,
          label: input.label ?? null,
          street: input.street,
          line2: input.line2 ?? null,
          city: input.city,
          postalCode: input.postalCode ?? null,
          country: input.country,
          isDefaultShipping: makeShippingDefault,
          isDefaultBilling: makeBillingDefault,
        },
      });
    });
    return this.toAddressDto(address);
  }

  async updateAddress(userId: string, addressId: string, input: AddressInputSchema): Promise<AddressDto> {
    const existing = await this.prisma.address.findFirst({ where: { id: addressId, userId } });
    if (!existing) throw new NotFoundException('Address not found.');
    const address = await this.prisma.$transaction(async (tx) => {
      if (input.isDefaultShipping) {
        await tx.address.updateMany({ where: { userId }, data: { isDefaultShipping: false } });
      }
      if (input.isDefaultBilling) {
        await tx.address.updateMany({ where: { userId }, data: { isDefaultBilling: false } });
      }
      return tx.address.update({
        where: { id: addressId },
        data: {
          label: input.label ?? null,
          street: input.street,
          line2: input.line2 ?? null,
          city: input.city,
          postalCode: input.postalCode ?? null,
          country: input.country,
          ...(input.isDefaultShipping !== undefined ? { isDefaultShipping: input.isDefaultShipping } : {}),
          ...(input.isDefaultBilling !== undefined ? { isDefaultBilling: input.isDefaultBilling } : {}),
        },
      });
    });
    return this.toAddressDto(address);
  }

  async deleteAddress(userId: string, addressId: string): Promise<{ success: boolean }> {
    const result = await this.prisma.address.deleteMany({ where: { id: addressId, userId } });
    if (result.count === 0) throw new NotFoundException('Address not found.');
    return { success: true };
  }

  // ── Wishlist ───────────────────────────────────────────────────────────────

  async getWishlist(userId: string): Promise<WishlistDto> {
    const wishlist = await this.prisma.wishlist.upsert({
      where: { userId },
      update: {},
      create: { userId },
      include: {
        items: {
          orderBy: { createdAt: 'desc' },
          include: { product: { include: this.products.productInclude() } },
        },
      },
    });
    return {
      id: wishlist.id,
      items: wishlist.items
        .filter((item) => !item.product.isArchived)
        .map((item) => ({
          id: item.id,
          productId: item.productId,
          createdAt: isoRequired(item.createdAt),
          product: this.products.mapProductSummary(item.product),
        })),
    };
  }

  async addWishlistItem(userId: string, productId: string): Promise<WishlistDto> {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product || product.isArchived) throw new NotFoundException('Product not found.');
    const wishlist = await this.prisma.wishlist.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
    await this.prisma.wishlistItem.upsert({
      where: { wishlistId_productId: { wishlistId: wishlist.id, productId } },
      update: {},
      create: { wishlistId: wishlist.id, productId },
    });
    return this.getWishlist(userId);
  }

  async removeWishlistItem(userId: string, productId: string): Promise<WishlistDto> {
    const wishlist = await this.prisma.wishlist.findUnique({ where: { userId } });
    if (wishlist) {
      await this.prisma.wishlistItem.deleteMany({ where: { wishlistId: wishlist.id, productId } });
    }
    return this.getWishlist(userId);
  }

  // ── Admin ──────────────────────────────────────────────────────────────────

  async adminListUsers(): Promise<AdminUserDto[]> {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        businessAccount: { include: { user: { select: { id: true, email: true, name: true, role: true } } } },
        orders: { select: { total: true, status: true } },
      },
    });
    return users.map((user) => ({
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
      createdAt: isoRequired(user.createdAt),
      businessAccount: user.businessAccount ? toBusinessAccountDto(user.businessAccount) : null,
      orderCount: user.orders.length,
      totalSpent: user.orders
        .filter((order) => (PAID_STATUSES as readonly string[]).includes(order.status))
        .reduce((sum, order) => sum + toNumber(order.total), 0),
    }));
  }

  async adminUpdateRole(actorId: string, userId: string, role: Role): Promise<AdminUserDto> {
    if (actorId === userId && role !== 'ADMIN') {
      throw new ForbiddenException('You cannot remove your own admin role.');
    }
    const target = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!target) throw new NotFoundException('User not found.');
    if (role === 'CUSTOMER' && target.role === 'B2B') {
      throw new BadRequestException('B2B accounts keep their portal role. Reject the business account instead.');
    }
    await this.prisma.user.update({ where: { id: userId }, data: { role } });
    const users = await this.adminListUsers();
    const updated = users.find((user) => user.id === userId);
    if (!updated) throw new NotFoundException('User not found.');
    return updated;
  }
}
