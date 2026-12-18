import { Body, Controller, Param, Patch } from '@nestjs/common';
import { adminInventorySchema, type AdminInventoryInput } from '@atelier-zero/shared-validation';
import { Roles } from '../../common/decorators/auth.decorators';
import { zodPipe } from '../../common/pipes/zod.pipe';
import { InventoryService, type InventoryView } from './inventory.service';

@Roles('ADMIN')
@Controller('admin/inventory')
export class AdminInventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Patch(':id')
  update(@Param('id') id: string, @Body(zodPipe(adminInventorySchema)) input: AdminInventoryInput): Promise<InventoryView> {
    return this.inventory.adminUpdate(id, input);
  }
}
