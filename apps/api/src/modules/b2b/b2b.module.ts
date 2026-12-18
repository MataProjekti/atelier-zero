import { Module } from '@nestjs/common';
import { ConfiguratorModule } from '../configurator/configurator.module';
import { AdminB2bController, B2bController } from './b2b.controller';
import { B2bService } from './b2b.service';

@Module({
  imports: [ConfiguratorModule],
  controllers: [B2bController, AdminB2bController],
  providers: [B2bService],
  exports: [B2bService],
})
export class B2bModule {}
