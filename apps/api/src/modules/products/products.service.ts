import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  CategoryDto,
  CompatibilityRuleDto,
  ConfiguratorOptionDto,
  DimensionRule,
  PriceBreakdown,
  ProductDetail,
  ProductListResponse,
  ProductSummary,
} from '@atelier-zero/shared-types';
import type {
  AdminOptionInput,
  AdminProductCreateInput,
  AdminProductUpdateInput,
  AdminValueUpdateInput,
  CompatibilityRuleInput,
  ProductQuery,
} from '@atelier-zero/shared-validation';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/services/redis.service';
import {
  asJsonArray,
  asJsonObject,
  isPrismaError,
  isoRequired,
  slugify,
  toNumber,
} from '../../common/utils/helpers';

export const PRODUCT_INCLUDE = {
  categories: { include: { category: true }, orderBy: { assignedAt: 'asc' } },
  variants: {
    include: { inventory: true },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  },
  options: {
    include: {
      values: {
        include: { material: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      },
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  },
  compatibilityRules: { include: { valueA: true, valueB: true } },
} satisfies Prisma.ProductInclude;

export type ProductWithRelations = Prisma.ProductGetPayload<{ include: typeof PRODUCT_INCLUDE }>;

export type AdminProductDto = ProductDetail & {
  createdAt: string;
  updatedAt: string;
  totalStock: number;
};

const PAID_STATUSES = ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'] as const;

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  productInclude() {
    return PRODUCT_INCLUDE;
  }

  // ── Mapping ────────────────────────────────────────────────────────────────

  private mapCategory(category: { id: string; name: string; slug: string; description?: string | null; imageUrl?: string | null; sortOrder?: number }): CategoryDto {
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description ?? null,
      imageUrl: category.imageUrl ?? null,
      sortOrder: category.sortOrder ?? 0,
    };
  }

  mapDimensionRules(value: unknown): DimensionRule[] {
    return asJsonArray<Record<string, unknown>>(value).map((rule) => ({
      key: String(rule.key ?? ''),
      label: String(rule.label ?? rule.key ?? 'Dimension'),
      min: Number(rule.min ?? 0),
      max: Number(rule.max ?? 0),
      step: Number(rule.step ?? 1),
      defaultValue: Number(rule.defaultValue ?? rule.min ?? 0),
      unit: String(rule.unit ?? 'cm'),
      pricePerStep: Number(rule.pricePerStep ?? 0),
    }));
  }

  mapOption(option: ProductWithRelations['options'][number]): ConfiguratorOptionDto {
    return {
      id: option.id,
      productId: option.productId,
      optionType: option.optionType,
      key: option.key,
      label: option.label,
      description: option.description,
      required: option.required,
      multiple: option.multiple,
      sortOrder: option.sortOrder,
      values: option.values.map((value) => ({
        id: value.id,
        optionId: value.optionId,
        key: value.key,
        label: value.label,
        priceModifier: toNumber(value.priceModifier),
        swatch: value.swatch,
        modelKey: value.modelKey,
        materialId: value.materialId,
        sortOrder: value.sortOrder,
      })),
    };
  }

  mapProductSummary(product: ProductWithRelations): ProductSummary {
    const materialNames = Array.from(
      new Set(
        product.options.flatMap((option) =>
          option.values.map((value) => value.material?.name).filter((name): name is string => Boolean(name)),
        ),
      ),
    );
    const variants = product.variants.map((variant) => {
      const quantity = variant.inventory?.quantity ?? variant.stock;
      const reserved = variant.inventory?.reservedQuantity ?? 0;
      return {
        id: variant.id,
        productId: variant.productId,
        sku: variant.sku,
        name: variant.name,
        stock: quantity,
        priceModifier: toNumber(variant.priceModifier),
        isDefault: variant.isDefault,
        availableStock: Math.max(0, quantity - reserved),
        inventoryId: variant.id,
        lowStockThreshold: variant.inventory?.lowStockThreshold ?? 3,
      };
    });
    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      basePrice: toNumber(product.basePrice),
      currency: product.currency,
      imageUrl: product.imageUrl,
      modelUrl: product.modelUrl,
      gallery: asJsonArray<unknown>(product.gallery).filter((item): item is string => typeof item === 'string'),
      isFeatured: product.isFeatured,
      isArchived: product.isArchived,
      leadTimeDays: product.leadTimeDays,
      categories: product.categories.map((link) => this.mapCategory(link.category)),
      configurable: product.options.length > 0,
      inStock: variants.some((variant) => (variant.availableStock ?? 0) > 0),
      variants,
      materialNames,
    };
  }

  mapProductDetail(product: ProductWithRelations): ProductDetail {
    const specsObject = asJsonObject(product.specs);
    const specs: Record<string, string> = {};
    for (const [key, value] of Object.entries(specsObject)) {
      if (value !== null && value !== undefined) specs[key] = String(value);
    }
    return {
      ...this.mapProductSummary(product),
      story: product.story,
      specs,
      dimensionRules: this.mapDimensionRules(product.dimensionRules),
      options: product.options.map((option) => this.mapOption(option)),
      compatibilityRules: product.compatibilityRules.map((rule) => this.mapRule(rule)),
    };
  }

  mapAdminProduct(product: ProductWithRelations): AdminProductDto {
    return {
      ...this.mapProductDetail(product),
      createdAt: isoRequired(product.createdAt),
      updatedAt: isoRequired(product.updatedAt),
      totalStock: product.variants.reduce((sum, variant) => sum + (variant.inventory?.quantity ?? variant.stock), 0),
    };
  }

  private mapRule(rule: ProductWithRelations['compatibilityRules'][number]): CompatibilityRuleDto {
    return {
      id: rule.id,
      productId: rule.productId,
      valueAId: rule.valueAId,
      valueBId: rule.valueBId,
      valueALabel: rule.valueA.label,
      valueBLabel: rule.valueB.label,
      ruleType: rule.ruleType,
      message: rule.message,
    };
  }

  // ── Public catalog ─────────────────────────────────────────────────────────

  async findAll(query: ProductQuery): Promise<ProductListResponse> {
    const cacheKey = `catalog:products:${JSON.stringify(query)}`;
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) return JSON.parse(cached) as ProductListResponse;
    } catch {
      // Ignore corrupt cache entries.
    }

    const where: Prisma.ProductWhereInput = { isArchived: false };
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { story: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.category) {
      where.categories = { some: { category: { slug: query.category } } };
    }
    if (query.material) {
      where.options = {
        some: {
          values: {
            some: {
              material: {
                OR: [
                  { name: { equals: query.material, mode: 'insensitive' } },
                  { slug: { equals: query.material, mode: 'insensitive' } },
                ],
              },
            },
          },
        },
      };
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.basePrice = {
        ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
        ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
      };
    }
    if (query.featured !== undefined) where.isFeatured = query.featured;

    const orderBy: Prisma.ProductOrderByWithRelationInput[] =
      query.sort === 'price-asc'
        ? [{ basePrice: 'asc' }]
        : query.sort === 'price-desc'
          ? [{ basePrice: 'desc' }]
          : query.sort === 'newest'
            ? [{ createdAt: 'desc' }]
            : query.sort === 'name'
              ? [{ name: 'asc' }]
              : [{ isFeatured: 'desc' }, { createdAt: 'desc' }];

    const skip = (query.page - 1) * query.limit;
    const [products, total, categories, materials, priceAggregate] = await Promise.all([
      this.prisma.product.findMany({ where, orderBy, skip, take: query.limit, include: PRODUCT_INCLUDE }),
      this.prisma.product.count({ where }),
      this.prisma.category.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: { _count: { select: { products: { where: { product: { isArchived: false } } } } } },
      }),
      this.prisma.material.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true, swatch: true } }),
      this.prisma.product.aggregate({ where: { isArchived: false }, _min: { basePrice: true }, _max: { basePrice: true } }),
    ]);

    const response: ProductListResponse = {
      items: products.map((product) => this.mapProductSummary(product)),
      total,
      page: query.page,
      limit: query.limit,
      facets: {
        categories: categories.map((category) => ({
          ...this.mapCategory(category),
          productCount: category._count.products,
        })),
        materials,
        priceRange: {
          min: Math.floor(toNumber(priceAggregate._min.basePrice, 0)),
          max: Math.ceil(toNumber(priceAggregate._max.basePrice, 0)),
        },
      },
    };
    await this.redis.set(cacheKey, JSON.stringify(response), 45);
    return response;
  }

  async findBySlug(slug: string): Promise<ProductDetail> {
    const cacheKey = `catalog:product:${slug}`;
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) return JSON.parse(cached) as ProductDetail;
    } catch {
      // Ignore corrupt cache entries.
    }
    const product = await this.prisma.product.findUnique({ where: { slug }, include: PRODUCT_INCLUDE });
    if (!product || product.isArchived) throw new NotFoundException('Product not found.');
    const detail = this.mapProductDetail(product);
    await this.redis.set(cacheKey, JSON.stringify(detail), 45);
    return detail;
  }

  // ── Admin ──────────────────────────────────────────────────────────────────

  async invalidateCatalog(): Promise<void> {
    await this.redis.delPattern('catalog:*');
  }

  private async loadAdminProduct(id: string): Promise<AdminProductDto> {
    const product = await this.prisma.product.findUnique({ where: { id }, include: PRODUCT_INCLUDE });
    if (!product) throw new NotFoundException('Product not found.');
    return this.mapAdminProduct(product);
  }

  async adminList(): Promise<AdminProductDto[]> {
    const products = await this.prisma.product.findMany({
      orderBy: [{ isArchived: 'asc' }, { updatedAt: 'desc' }],
      include: PRODUCT_INCLUDE,
    });
    return products.map((product) => this.mapAdminProduct(product));
  }

  async adminGet(id: string): Promise<AdminProductDto> {
    return this.loadAdminProduct(id);
  }

  private async validateCategoryIds(categoryIds: string[]): Promise<string[]> {
    const unique = Array.from(new Set(categoryIds));
    if (unique.length === 0) return [];
    const found = await this.prisma.category.findMany({ where: { id: { in: unique } }, select: { id: true } });
    if (found.length !== unique.length) throw new BadRequestException('One or more categories do not exist.');
    return unique;
  }

  private async resolveUniqueSlug(base: string, excludeId?: string): Promise<string> {
    const root = slugify(base);
    let candidate = root;
    let counter = 2;
    for (;;) {
      const existing = await this.prisma.product.findFirst({
        where: { slug: candidate, ...(excludeId ? { id: { not: excludeId } } : {}) },
        select: { id: true },
      });
      if (!existing) return candidate;
      candidate = `${root}-${counter++}`;
    }
  }

  private async resolveUniqueSku(preferred: string | undefined, slug: string): Promise<string> {
    if (preferred) {
      const existing = await this.prisma.productVariant.findUnique({ where: { sku: preferred } });
      if (existing) throw new ConflictException(`SKU "${preferred}" is already in use.`);
      return preferred;
    }
    const root = `AZ-${slug.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 22)}`;
    let candidate = `${root}-01`;
    let counter = 2;
    while (await this.prisma.productVariant.findUnique({ where: { sku: candidate } })) {
      candidate = `${root}-${String(counter++).padStart(2, '0')}`;
    }
    return candidate;
  }

  async adminCreate(input: AdminProductCreateInput): Promise<AdminProductDto> {
    const categoryIds = await this.validateCategoryIds(input.categoryIds);
    let slug: string;
    if (input.slug) {
      const existing = await this.prisma.product.findUnique({ where: { slug: input.slug } });
      if (existing) throw new ConflictException('A product with this slug already exists.');
      slug = input.slug;
    } else {
      slug = await this.resolveUniqueSlug(input.name);
    }
    const sku = await this.resolveUniqueSku(input.sku, slug);

    try {
      const product = await this.prisma.product.create({
        data: {
          name: input.name,
          slug,
          description: input.description,
          story: input.story ?? null,
          basePrice: input.basePrice,
          currency: input.currency || 'EUR',
          imageUrl: input.imageUrl ?? null,
          modelUrl: input.modelUrl ?? null,
          gallery: input.gallery as Prisma.InputJsonValue,
          isFeatured: input.isFeatured,
          leadTimeDays: input.leadTimeDays,
          dimensionRules: input.dimensionRules as unknown as Prisma.InputJsonValue,
          specs: input.specs as Prisma.InputJsonValue,
          categories: { create: categoryIds.map((categoryId) => ({ categoryId })) },
          variants: {
            create: {
              sku,
              name: input.variantName || 'Standard',
              stock: input.stock,
              priceModifier: 0,
              isDefault: true,
              inventory: { create: { quantity: input.stock, reservedQuantity: 0, lowStockThreshold: 3 } },
            },
          },
        },
        include: PRODUCT_INCLUDE,
      });
      await this.invalidateCatalog();
      return this.mapAdminProduct(product);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw new ConflictException('A product with this slug or SKU already exists.');
      throw error;
    }
  }

  async adminUpdate(id: string, input: AdminProductUpdateInput): Promise<AdminProductDto> {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Product not found.');
    const categoryIds = input.categoryIds ? await this.validateCategoryIds(input.categoryIds) : undefined;

    if (input.slug && input.slug !== existing.slug) {
      const clash = await this.prisma.product.findUnique({ where: { slug: input.slug } });
      if (clash) throw new ConflictException('A product with this slug already exists.');
    }

    const data: Prisma.ProductUpdateInput = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.slug !== undefined) data.slug = input.slug;
    if (input.description !== undefined) data.description = input.description;
    if (input.story !== undefined) data.story = input.story;
    if (input.basePrice !== undefined) data.basePrice = input.basePrice;
    if (input.currency !== undefined) data.currency = input.currency;
    if (input.imageUrl !== undefined) data.imageUrl = input.imageUrl;
    if (input.modelUrl !== undefined) data.modelUrl = input.modelUrl;
    if (input.gallery !== undefined) data.gallery = input.gallery as Prisma.InputJsonValue;
    if (input.isFeatured !== undefined) data.isFeatured = input.isFeatured;
    if (input.leadTimeDays !== undefined) data.leadTimeDays = input.leadTimeDays;
    if (input.dimensionRules !== undefined) data.dimensionRules = input.dimensionRules as unknown as Prisma.InputJsonValue;
    if (input.specs !== undefined) data.specs = input.specs as Prisma.InputJsonValue;
    if (input.isArchived !== undefined) data.isArchived = input.isArchived;

    try {
      await this.prisma.$transaction(async (tx) => {
        if (categoryIds) {
          await tx.productCategory.deleteMany({ where: { productId: id } });
          if (categoryIds.length) {
            await tx.productCategory.createMany({ data: categoryIds.map((categoryId) => ({ productId: id, categoryId })) });
          }
        }
        await tx.product.update({ where: { id }, data });
      });
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw new ConflictException('A product with this slug already exists.');
      throw error;
    }
    await this.invalidateCatalog();
    return this.loadAdminProduct(id);
  }

  async adminArchive(id: string): Promise<AdminProductDto> {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Product not found.');
    await this.prisma.product.update({ where: { id }, data: { isArchived: true, isFeatured: false } });
    await this.invalidateCatalog();
    return this.loadAdminProduct(id);
  }

  async adminAddOption(productId: string, input: AdminOptionInput): Promise<ConfiguratorOptionDto> {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException('Product not found.');
    try {
      const count = await this.prisma.configuratorOption.count({ where: { productId } });
      const option = await this.prisma.configuratorOption.create({
        data: {
          productId,
          optionType: input.optionType,
          key: input.key,
          label: input.label,
          description: input.description ?? null,
          required: input.required,
          multiple: input.multiple,
          sortOrder: input.sortOrder ?? count,
          values: {
            create: input.values.map((value, index) => ({
              key: value.key,
              label: value.label,
              priceModifier: value.priceModifier,
              swatch: value.swatch ?? null,
              modelKey: value.modelKey ?? null,
              materialId: value.materialId ?? null,
              sortOrder: value.sortOrder ?? index,
            })),
          },
        },
        include: { values: { include: { material: true }, orderBy: { sortOrder: 'asc' } } },
      });
      await this.invalidateCatalog();
      return this.mapOption(option);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw new ConflictException('An option or value with this key already exists on the product.');
      if (isPrismaError(error, 'P2003')) throw new BadRequestException('A linked material does not exist.');
      throw error;
    }
  }

  async adminUpdateOption(optionId: string, input: Partial<AdminOptionInput>): Promise<ConfiguratorOptionDto> {
    const existing = await this.prisma.configuratorOption.findUnique({ where: { id: optionId } });
    if (!existing) throw new NotFoundException('Option not found.');
    const option = await this.prisma.configuratorOption.update({
      where: { id: optionId },
      data: {
        ...(input.label !== undefined ? { label: input.label } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.required !== undefined ? { required: input.required } : {}),
        ...(input.multiple !== undefined ? { multiple: input.multiple } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
      include: { values: { include: { material: true }, orderBy: { sortOrder: 'asc' } } },
    });
    await this.invalidateCatalog();
    return this.mapOption(option);
  }

  async adminDeleteOption(optionId: string): Promise<{ success: boolean }> {
    const existing = await this.prisma.configuratorOption.findUnique({ where: { id: optionId } });
    if (!existing) throw new NotFoundException('Option not found.');
    await this.prisma.configuratorOption.delete({ where: { id: optionId } });
    await this.invalidateCatalog();
    return { success: true };
  }

  async adminUpdateValue(valueId: string, input: AdminValueUpdateInput): Promise<AdminProductDto> {
    const existing = await this.prisma.configurationValue.findUnique({
      where: { id: valueId },
      include: { option: true },
    });
    if (!existing) throw new NotFoundException('Configuration value not found.');
    if (input.materialId) {
      const material = await this.prisma.material.findUnique({ where: { id: input.materialId } });
      if (!material) throw new BadRequestException('Material not found.');
    }
    try {
      await this.prisma.configurationValue.update({
        where: { id: valueId },
        data: {
          ...(input.label !== undefined ? { label: input.label } : {}),
          ...(input.priceModifier !== undefined ? { priceModifier: input.priceModifier } : {}),
          ...(input.swatch !== undefined ? { swatch: input.swatch } : {}),
          ...(input.modelKey !== undefined ? { modelKey: input.modelKey } : {}),
          ...(input.materialId !== undefined ? { materialId: input.materialId } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
      });
    } catch (error) {
      if (isPrismaError(error, 'P2003')) throw new BadRequestException('Material not found.');
      throw error;
    }
    await this.invalidateCatalog();
    return this.loadAdminProduct(existing.option.productId);
  }

  async adminAddRule(productId: string, input: CompatibilityRuleInput): Promise<CompatibilityRuleDto> {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException('Product not found.');
    const values = await this.prisma.configurationValue.findMany({
      where: { id: { in: [input.valueAId, input.valueBId] }, option: { productId } },
      select: { id: true },
    });
    if (values.length !== 2) throw new BadRequestException('Both values must belong to this product.');
    try {
      const rule = await this.prisma.compatibilityRule.create({
        data: {
          productId,
          valueAId: input.valueAId,
          valueBId: input.valueBId,
          ruleType: input.ruleType,
          message: input.message,
        },
        include: { valueA: true, valueB: true },
      });
      await this.invalidateCatalog();
      return this.mapRule(rule);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw new ConflictException('This compatibility rule already exists.');
      throw error;
    }
  }

  async adminDeleteRule(ruleId: string): Promise<{ success: boolean }> {
    const existing = await this.prisma.compatibilityRule.findUnique({ where: { id: ruleId } });
    if (!existing) throw new NotFoundException('Compatibility rule not found.');
    await this.prisma.compatibilityRule.delete({ where: { id: ruleId } });
    await this.invalidateCatalog();
    return { success: true };
  }

  // ── Configurator helpers ───────────────────────────────────────────────────

  async getPricingProduct(productId: string): Promise<{ product: ProductWithRelations; detail: ProductDetail; breakdownBase: Pick<ProductDetail, 'basePrice' | 'currency' | 'options' | 'dimensionRules' | 'compatibilityRules'> }> {
    const product = await this.prisma.product.findUnique({ where: { id: productId }, include: PRODUCT_INCLUDE });
    if (!product || product.isArchived) throw new NotFoundException('Product not found.');
    const detail = this.mapProductDetail(product);
    return {
      product,
      detail,
      breakdownBase: {
        basePrice: detail.basePrice,
        currency: detail.currency,
        options: detail.options,
        dimensionRules: detail.dimensionRules,
        compatibilityRules: detail.compatibilityRules,
      },
    };
  }

  /** Used by owner-facing order lookups to enrich historic order items. */
  async getProductsByIds(ids: string[]): Promise<ProductWithRelations[]> {
    if (ids.length === 0) return [];
    return this.prisma.product.findMany({ where: { id: { in: ids } }, include: PRODUCT_INCLUDE });
  }

  async bestSellers(limit = 5): Promise<{ productId: string; name: string; imageUrl: string | null; unitsSold: number; revenue: number }[]> {
    const grouped = await this.prisma.orderItem.groupBy({
      by: ['productId'],
      where: { order: { status: { in: [...PAID_STATUSES] } } },
      _sum: { quantity: true },
      _count: { _all: true },
    });
    const withRevenue = await Promise.all(
      grouped.map(async (row) => {
        const items = await this.prisma.orderItem.findMany({
          where: { productId: row.productId, order: { status: { in: [...PAID_STATUSES] } } },
          select: { unitPrice: true, quantity: true },
        });
        const revenue = items.reduce((sum, item) => sum + toNumber(item.unitPrice) * item.quantity, 0);
        return { productId: row.productId, unitsSold: row._sum.quantity ?? 0, revenue };
      }),
    );
    withRevenue.sort((a, b) => b.revenue - a.revenue);
    const top = withRevenue.slice(0, limit);
    const products = await this.prisma.product.findMany({
      where: { id: { in: top.map((item) => item.productId) } },
      select: { id: true, name: true, imageUrl: true },
    });
    const map = new Map(products.map((product) => [product.id, product]));
    return top.map((item) => ({
      ...item,
      name: map.get(item.productId)?.name ?? 'Archived object',
      imageUrl: map.get(item.productId)?.imageUrl ?? null,
    }));
  }
}
