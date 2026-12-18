import { Controller, Get } from '@nestjs/common';
import { Public } from './common/decorators/auth.decorators';
import { PaymentsService } from './modules/payments/payments.service';

@Controller()
export class AppController {
  constructor(private readonly payments: PaymentsService) {}

  @Public()
  @Get('health')
  health(): { status: string; service: string; version: string; payments: 'stripe' | 'demo'; timestamp: string } {
    return {
      status: 'ok',
      service: 'atelier-zero-api',
      version: '1.0.0',
      payments: this.payments.isDemoMode() ? 'demo' : 'stripe',
      timestamp: new Date().toISOString(),
    };
  }
}
