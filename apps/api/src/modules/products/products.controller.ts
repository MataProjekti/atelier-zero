import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  adminOptionSchema,
  adminOptionUpdateSchema,
  adminProductCreateSchema,
  adminProductUpdateSchema,
  adminValueUpdateSchema,
  compatibilityRuleSchema,
  productQuerySchema,
  type AdminOptionInput,
  type AdminProductCreateInput,
  type AdminProductUpdateInput,
  type AdminValueUpdateInput,
  type CompatibilityRuleInput,
  type ProductQuery,
} from '@atelier-zero/shared-validation';
import type {
  CompatibilityRuleDto,
  ConfiguratorOptionDto,
  ProductDetail,
  ProductListResponse,
} from '@atelier-zero/shared-types';
import { Public, Roles } from '../../common/decorators/auth.decorators';
import { zodPipe } from '../../common/pipes/zod.pipe';
import { ProductsService, type AdminProductDto } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Public()
  @Get()
  list(@Query(zodPipe(productQuerySchema)) query: ProductQuery): Promise<ProductListResponse> {
    return this.products.findAll(query);
  }

  @Public()
  @Get(':slug')
  get(@Param('slug') slug: string): Promise<ProductDetail> {
    return this.products.findBySlug(slug);
  }
}

@Roles('ADMIN')
@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(): Promise<AdminProductDto[]> {
    return this.products.adminList();
  }

  @Get(':id')
  get(@Param('id') id: string): Promise<AdminProductDto> {
    return this.products.adminGet(id);
  }

  @Post()
  create(@Body(zodPipe(adminProductCreateSchema)) input: AdminProductCreateInput): Promise<AdminProductDto> {
    return this.products.adminCreate(input);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(zodPipe(adminProductUpdateSchema)) input: AdminProductUpdateInput,
  ): Promise<AdminProductDto> {
    return this.products.adminUpdate(id, input);
  }

  @Delete(':id')
  archive(@Param('id') id: string): Promise<AdminProductDto> {
    return this.products.adminArchive(id);
  }

  @Post(':id/options')
  addOption(
    @Param('id') id: string,
    @Body(zodPipe(adminOptionSchema)) input: AdminOptionInput,
  ): Promise<ConfiguratorOptionDto> {
    return this.products.adminAddOption(id, input);
  }

  @Post(':id/compatibility-rules')
  addRule(
    @Param('id') id: string,
    @Body(zodPipe(compatibilityRuleSchema)) input: CompatibilityRuleInput,
  ): Promise<CompatibilityRuleDto> {
    return this.products.adminAddRule(id, input);
  }
}

@Roles('ADMIN')
@Controller('admin')
export class AdminConfiguratorController {
  constructor(private readonly products: ProductsService) {}

  @Patch('options/:optionId')
  updateOption(
    @Param('optionId') optionId: string,
    @Body(zodPipe(adminOptionUpdateSchema)) input: Partial<AdminOptionInput>,
  ): Promise<ConfiguratorOptionDto> {
    return this.products.adminUpdateOption(optionId, input);
  }

  @Delete('options/:optionId')
  deleteOption(@Param('optionId') optionId: string): Promise<{ success: boolean }> {
    return this.products.adminDeleteOption(optionId);
  }

  @Patch('values/:valueId')
  updateValue(
    @Param('valueId') valueId: string,
    @Body(zodPipe(adminValueUpdateSchema)) input: AdminValueUpdateInput,
  ): Promise<AdminProductDto> {
    return this.products.adminUpdateValue(valueId, input);
  }

  @Delete('compatibility-rules/:ruleId')
  deleteRule(@Param('ruleId') ruleId: string): Promise<{ success: boolean }> {
    return this.products.adminDeleteRule(ruleId);
  }
}
