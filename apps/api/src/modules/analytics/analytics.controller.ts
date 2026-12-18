import { Controller, Get } from '@nestjs/common';
import type { AdminStats } from '@atelier-zero/shared-types';
import { Roles } from '../../common/decorators/auth.decorators';
import { AnalyticsService } from './analytics.service';

@Roles('ADMIN')
@Controller('admin/stats')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get()
  stats(): Promise<AdminStats> {
    return this.analytics.stats();
  }
}
