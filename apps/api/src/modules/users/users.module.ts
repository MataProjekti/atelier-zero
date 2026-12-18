import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { AccountController, AdminUsersController, WishlistController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [ProductsModule],
  controllers: [AccountController, WishlistController, AdminUsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
