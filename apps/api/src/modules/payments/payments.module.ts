import { Module } from '@nestjs/common';
import { CartModule } from '../cart/cart.module';
import { ConfiguratorModule } from '../configurator/configurator.module';
import { InventoryModule } from '../inventory/inventory.module';
import { PaymentsController, StripeWebhookController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [CartModule, ConfiguratorModule, InventoryModule],
  controllers: [PaymentsController, StripeWebhookController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
