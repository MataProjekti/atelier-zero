import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import {
  addressSchema,
  adminUserRoleSchema,
  type AddressInputSchema,
} from '@atelier-zero/shared-validation';
import type { AddressDto, AdminUserDto, Role, WishlistDto } from '@atelier-zero/shared-types';
import { CurrentUser, Roles, type AuthUser } from '../../common/decorators/auth.decorators';
import { zodPipe } from '../../common/pipes/zod.pipe';
import { UsersService } from './users.service';

@Controller('account')
export class AccountController {
  constructor(private readonly users: UsersService) {}

  @Get('addresses')
  listAddresses(@CurrentUser() user: AuthUser): Promise<AddressDto[]> {
    return this.users.listAddresses(user.id);
  }

  @Post('addresses')
  createAddress(
    @CurrentUser() user: AuthUser,
    @Body(zodPipe(addressSchema)) input: AddressInputSchema,
  ): Promise<AddressDto> {
    return this.users.createAddress(user.id, input);
  }

  @Patch('addresses/:id')
  updateAddress(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(zodPipe(addressSchema)) input: AddressInputSchema,
  ): Promise<AddressDto> {
    return this.users.updateAddress(user.id, id, input);
  }

  @Delete('addresses/:id')
  deleteAddress(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<{ success: boolean }> {
    return this.users.deleteAddress(user.id, id);
  }
}

@Controller('wishlist')
export class WishlistController {
  constructor(private readonly users: UsersService) {}

  @Get()
  getWishlist(@CurrentUser() user: AuthUser): Promise<WishlistDto> {
    return this.users.getWishlist(user.id);
  }

  @Post('items')
  addItem(
    @CurrentUser() user: AuthUser,
    @Body('productId') productId: string,
  ): Promise<WishlistDto> {
    if (!productId) throw new BadRequestException('productId is required.');
    return this.users.addWishlistItem(user.id, productId);
  }

  @Delete('items/:productId')
  removeItem(@CurrentUser() user: AuthUser, @Param('productId') productId: string): Promise<WishlistDto> {
    return this.users.removeWishlistItem(user.id, productId);
  }
}

@Roles('ADMIN')
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(): Promise<AdminUserDto[]> {
    return this.users.adminListUsers();
  }

  @Patch(':id/role')
  updateRole(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body(zodPipe(adminUserRoleSchema)) input: { role: Role },
  ): Promise<AdminUserDto> {
    return this.users.adminUpdateRole(actor.id, id, input.role);
  }
}
