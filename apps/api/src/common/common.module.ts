import { Global, Module } from '@nestjs/common';
import { MailService } from './services/mail.service';
import { RedisService } from './services/redis.service';
import { StorageService } from './services/storage.service';

@Global()
@Module({
  providers: [RedisService, MailService, StorageService],
  exports: [RedisService, MailService, StorageService],
})
export class CommonModule {}
