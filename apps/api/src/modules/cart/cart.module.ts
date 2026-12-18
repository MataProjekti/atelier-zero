import { Module } from '@nestjs/common';
import { ConfiguratorModule } from '../configurator/configurator.module';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';

@Module({
  imports: [ConfiguratorModule],
  controllers: [CartController],
  providers: [CartService],
  exports: [CartService],
})
export class CartModule {}
