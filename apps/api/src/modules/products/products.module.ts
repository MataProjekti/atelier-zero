import { Module } from '@nestjs/common';
import { AdminConfiguratorController, AdminProductsController, ProductsController } from './products.controller';
import { ProductsService } from './products.service';

@Module({
  controllers: [ProductsController, AdminProductsController, AdminConfiguratorController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
