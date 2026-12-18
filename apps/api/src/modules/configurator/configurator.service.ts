import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  LIGHTING_PRESETS,
  type ConfigurationDimensions,
  type ConfigurationDto,
  type ConfigurationSelection,
  type LightingPreset,
  type PriceBreakdown,
  type ProductDetail,
} from '@atelier-zero/shared-types';
import {
  calculateConfigurationPrice,
  describeSelection,
  type CalculateConfigurationInput,
  type CreateConfigurationInput,
  type UpdateConfigurationInput,
} from '@atelier-zero/shared-validation';
import { PrismaService } from '../../common/prisma/prisma.service';
import { asJsonObject, isoRequired, randomToken, toNumber } from '../../common/utils/helpers';
import { ProductsService } from '../products/products.service';

export interface ConfigActor {
  userId?: string | null;
  guestToken?: string | null;
}

const CONFIG_PRODUCT_INCLUDE = {
  product: { select: { id: true, name: true, slug: true, imageUrl: true } },
} satisfies Prisma.ConfigurationInclude;

type ConfigWithProduct = Prisma.ConfigurationGetPayload<{ include: typeof CONFIG_PRODUCT_INCLUDE }>;

@Injectable()
export class ConfiguratorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
  ) {}

  // ── Normalisation ──────────────────────────────────────────────────────────

  private parseSelections(value: unknown): ConfigurationSelection {
    const raw = asJsonObject(value);
    const valuesRaw = asJsonObject(raw.values);
    const values: ConfigurationSelection['values'] = {};
    for (const [key, entry] of Object.entries(valuesRaw)) {
      if (typeof entry === 'string' || entry === null) values[key] = entry;
      else if (Array.isArray(entry)) values[key] = entry.filter((item): item is string => typeof item === 'string');
    }
    const presetRaw = typeof raw.lightingPreset === 'string' ? raw.lightingPreset : 'studio';
    const lightingPreset = (LIGHTING_PRESETS as string[]).includes(presetRaw) ? (presetRaw as LightingPreset) : 'studio';
    return { values, lightingPreset };
  }

  private parseDimensions(value: unknown): ConfigurationDimensions {
    const raw = asJsonObject(value);
    const dims: ConfigurationDimensions = {};
    for (const [key, entry] of Object.entries(raw)) {
      const num = Number(entry);
      if (Number.isFinite(num)) dims[key] = num;
    }
    return dims;
  }

  private cleanSelection(selections: ConfigurationSelection): ConfigurationSelection {
    const values: ConfigurationSelection['values'] = {};
    for (const [key, entry] of Object.entries(selections.values ?? {})) {
      if (entry === null || entry === undefined) continue;
      if (Array.isArray(entry)) values[key] = Array.from(new Set(entry));
      else values[key] = entry;
    }
    const preset = selections.lightingPreset && (LIGHTING_PRESETS as string[]).includes(selections.lightingPreset)
      ? selections.lightingPreset
      : 'studio';
    return { values, lightingPreset: preset };
  }

  private normaliseDimensions(detail: ProductDetail, dimensions: ConfigurationDimensions): ConfigurationDimensions {
    const result: ConfigurationDimensions = {};
    for (const rule of detail.dimensionRules) {
      const raw = dimensions[rule.key];
      result[rule.key] = raw === undefined || raw === null ? rule.defaultValue : Number(raw);
    }
    return result;
  }

  private pricingInput(detail: ProductDetail) {
    return {
      basePrice: detail.basePrice,
      options: detail.options,
      dimensionRules: detail.dimensionRules,
      compatibilityRules: detail.compatibilityRules,
    };
  }

  calculateForDetail(detail: ProductDetail, selections: ConfigurationSelection, dimensions: ConfigurationDimensions): PriceBreakdown {
    return calculateConfigurationPrice(this.pricingInput(detail), selections, dimensions, detail.currency);
  }

  private assertValid(breakdown: PriceBreakdown): void {
    if (!breakdown.valid) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Configuration is not valid',
        message: breakdown.errors,
        breakdown,
      });
    }
  }

  private deriveMaterialId(detail: ProductDetail, selections: ConfigurationSelection): string | null {
    const selectedKeys = new Set<string>();
    for (const option of detail.options) {
      if (option.optionType !== 'MATERIAL') continue;
      const raw = selections.values[option.key];
      const keys = Array.isArray(raw) ? raw : raw ? [raw] : [];
      keys.forEach((key) => selectedKeys.add(`${option.id}:${key}`));
    }
    for (const option of detail.options) {
      if (option.optionType !== 'MATERIAL') continue;
      for (const value of option.values) {
        if (value.materialId && selectedKeys.has(`${option.id}:${value.key}`)) return value.materialId;
      }
    }
    // Fall back to any selected value that carries a material link.
    for (const option of detail.options) {
      const raw = selections.values[option.key];
      const keys = Array.isArray(raw) ? raw : raw ? [raw] : [];
      const linked = option.values.find((value) => keys.includes(value.key) && value.materialId);
      if (linked?.materialId) return linked.materialId;
    }
    return null;
  }

  selectionSummary(detail: ProductDetail, selections: ConfigurationSelection, dimensions: ConfigurationDimensions): string {
    return describeSelection(detail.options, selections, dimensions);
  }

  // ── Mapping ────────────────────────────────────────────────────────────────

  private mapConfiguration(
    config: ConfigWithProduct,
    breakdown?: PriceBreakdown,
    includeEditToken = false,
  ): ConfigurationDto {
    return {
      id: config.id,
      userId: config.userId,
      productId: config.productId,
      productName: config.product?.name,
      productSlug: config.product?.slug,
      productImageUrl: config.product?.imageUrl ?? null,
      variantId: config.variantId,
      materialId: config.materialId,
      name: config.name,
      selections: this.parseSelections(config.selections),
      dimensions: this.parseDimensions(config.dimensions),
      calculatedPrice: toNumber(config.calculatedPrice),
      configurationVersion: config.configurationVersion,
      createdAt: isoRequired(config.createdAt),
      updatedAt: isoRequired(config.updatedAt),
      ...(breakdown ? { priceBreakdown: breakdown } : {}),
      ...(includeEditToken && config.guestToken ? { editToken: config.guestToken } : {}),
    };
  }

  private async loadConfig(id: string): Promise<ConfigWithProduct> {
    const config = await this.prisma.configuration.findUnique({ where: { id }, include: CONFIG_PRODUCT_INCLUDE });
    if (!config) throw new NotFoundException('Configuration not found.');
    return config;
  }

  private canEdit(config: { userId: string | null; guestToken: string | null }, actor: ConfigActor): boolean {
    if (config.userId) return Boolean(actor.userId && actor.userId === config.userId);
    return Boolean(actor.guestToken && config.guestToken && actor.guestToken === config.guestToken);
  }

  assertCanUse(config: { userId: string | null; guestToken: string | null }, actor: ConfigActor): void {
    if (!this.canEdit(config, actor)) {
      throw new ForbiddenException('This configuration belongs to another session. Save your own copy first.');
    }
  }

  // ── Public / owner operations ──────────────────────────────────────────────

  async create(actor: ConfigActor, input: CreateConfigurationInput): Promise<ConfigurationDto> {
    const { product, detail } = await this.products.getPricingProduct(input.productId);
    if (detail.options.length === 0) throw new BadRequestException('This product has no configurator options.');

    let variantId = input.variantId ?? null;
    if (variantId) {
      const variant = product.variants.find((item) => item.id === variantId);
      if (!variant) throw new BadRequestException('The selected variant does not belong to this product.');
    } else {
      const fallback = product.variants.find((item) => item.isDefault) ?? product.variants[0];
      variantId = fallback?.id ?? null;
    }
    if (!variantId) throw new BadRequestException('This product has no purchasable variant.');

    const selections = this.cleanSelection(input.selections);
    const dimensions = this.normaliseDimensions(detail, input.dimensions ?? {});
    const breakdown = this.calculateForDetail(detail, selections, dimensions);
    this.assertValid(breakdown);

    const guestToken = actor.userId ? null : randomToken(24);
    const config = await this.prisma.configuration.create({
      data: {
        userId: actor.userId ?? null,
        productId: product.id,
        variantId,
        materialId: this.deriveMaterialId(detail, selections),
        name: input.name?.trim() || 'Custom configuration',
        selections: selections as unknown as Prisma.InputJsonValue,
        dimensions: dimensions as Prisma.InputJsonValue,
        calculatedPrice: breakdown.total,
        configurationVersion: 1,
        guestToken,
      },
      include: CONFIG_PRODUCT_INCLUDE,
    });
    return this.mapConfiguration(config, breakdown, true);
  }

  async update(id: string, actor: ConfigActor, input: UpdateConfigurationInput): Promise<ConfigurationDto> {
    const existing = await this.loadConfig(id);
    if (!this.canEdit(existing, actor)) throw new ForbiddenException('You cannot edit this configuration.');
    const { product, detail } = await this.products.getPricingProduct(existing.productId);

    const selections = input.selections ? this.cleanSelection(input.selections) : this.parseSelections(existing.selections);
    const dimensionsInput = input.dimensions ?? this.parseDimensions(existing.dimensions);
    const dimensions = this.normaliseDimensions(detail, dimensionsInput);
    const breakdown = this.calculateForDetail(detail, selections, dimensions);
    this.assertValid(breakdown);

    let variantId = existing.variantId;
    if (input.variantId !== undefined) {
      if (input.variantId === null) {
        variantId = product.variants[0]?.id ?? null;
      } else {
        const variant = product.variants.find((item) => item.id === input.variantId);
        if (!variant) throw new BadRequestException('The selected variant does not belong to this product.');
        variantId = variant.id;
      }
    }

    const config = await this.prisma.configuration.update({
      where: { id },
      data: {
        variantId,
        materialId: this.deriveMaterialId(detail, selections),
        name: input.name === undefined ? existing.name : input.name,
        selections: selections as unknown as Prisma.InputJsonValue,
        dimensions: dimensions as Prisma.InputJsonValue,
        calculatedPrice: breakdown.total,
        configurationVersion: { increment: 1 },
      },
      include: CONFIG_PRODUCT_INCLUDE,
    });
    return this.mapConfiguration(config, breakdown);
  }

  /**
   * Authoritative price + compatibility calculation.
   * Always re-reads product rules, option modifiers and compatibility rules from the database.
   */
  async calculate(id: string, actor: ConfigActor, input: CalculateConfigurationInput = {}): Promise<ConfigurationDto> {
    const existing = await this.loadConfig(id);
    const hasOverrides = Boolean(input.selections || input.dimensions);
    if (hasOverrides && !this.canEdit(existing, actor)) {
      throw new ForbiddenException('You cannot recalculate overrides for this configuration.');
    }
    const { product, detail } = await this.products.getPricingProduct(existing.productId);

    const selections = input.selections
      ? this.cleanSelection(input.selections)
      : this.parseSelections(existing.selections);
    const dimensions = this.normaliseDimensions(detail, input.dimensions ?? this.parseDimensions(existing.dimensions));
    const breakdown = this.calculateForDetail(detail, selections, dimensions);
    this.assertValid(breakdown);

    let variantId = existing.variantId;
    if (input.selections && input.selections.values) {
      // If a required value is selected and the stored variant became invalid, fall back to the default.
      if (!variantId || !product.variants.some((variant) => variant.id === variantId)) {
        variantId = product.variants.find((variant) => variant.isDefault)?.id ?? product.variants[0]?.id ?? null;
      }
    }

    const config = await this.prisma.configuration.update({
      where: { id },
      data: {
        variantId,
        materialId: this.deriveMaterialId(detail, selections),
        selections: selections as unknown as Prisma.InputJsonValue,
        dimensions: dimensions as Prisma.InputJsonValue,
        calculatedPrice: breakdown.total,
        configurationVersion: { increment: 1 },
      },
      include: CONFIG_PRODUCT_INCLUDE,
    });
    return this.mapConfiguration(config, breakdown);
  }

  async get(id: string): Promise<ConfigurationDto> {
    const config = await this.loadConfig(id);
    return this.mapConfiguration(config);
  }

  async listMine(userId: string): Promise<ConfigurationDto[]> {
    const configs = await this.prisma.configuration.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: CONFIG_PRODUCT_INCLUDE,
    });
    return configs.map((config) => this.mapConfiguration(config));
  }

  /** Create a user-owned copy of any shared configuration (used by "Save to my account"). */
  async duplicateForUser(userId: string, id: string, name?: string): Promise<ConfigurationDto> {
    const source = await this.loadConfig(id);
    const { detail } = await this.products.getPricingProduct(source.productId);
    const selections = this.parseSelections(source.selections);
    const dimensions = this.normaliseDimensions(detail, this.parseDimensions(source.dimensions));
    const breakdown = this.calculateForDetail(detail, selections, dimensions);
    this.assertValid(breakdown);
    const config = await this.prisma.configuration.create({
      data: {
        userId,
        productId: source.productId,
        variantId: source.variantId,
        materialId: this.deriveMaterialId(detail, selections),
        name: name?.trim() || source.name || 'Saved configuration',
        selections: selections as unknown as Prisma.InputJsonValue,
        dimensions: dimensions as Prisma.InputJsonValue,
        calculatedPrice: breakdown.total,
        configurationVersion: 1,
        guestToken: null,
      },
      include: CONFIG_PRODUCT_INCLUDE,
    });
    return this.mapConfiguration(config, breakdown);
  }

  async deleteMine(userId: string, id: string): Promise<{ success: boolean }> {
    const existing = await this.loadConfig(id);
    if (existing.userId !== userId) throw new ForbiddenException('You cannot delete this configuration.');
    const [activeCartItems, projectItems] = await Promise.all([
      this.prisma.cartItem.count({ where: { configurationId: id, cart: { status: 'ACTIVE' } } }),
      this.prisma.b2BProjectItem.count({ where: { configurationId: id } }),
    ]);
    if (activeCartItems > 0 || projectItems > 0) {
      throw new ConflictException('Remove this configuration from your cart and B2B projects before deleting it.');
    }
    await this.prisma.configuration.delete({ where: { id } });
    return { success: true };
  }

  // ── Internal helpers used by cart / checkout / B2B ─────────────────────────

  /**
   * Re-price a stored configuration without mutating it (used for cart display).
   * Returns null breakdown when product rules no longer allow the stored selection.
   */
  async evaluateStored(configId: string): Promise<{
    config: ConfigWithProduct;
    detail: ProductDetail;
    selections: ConfigurationSelection;
    dimensions: ConfigurationDimensions;
    breakdown: PriceBreakdown;
    summary: string;
  }> {
    const config = await this.loadConfig(configId);
    const { detail } = await this.products.getPricingProduct(config.productId);
    const selections = this.parseSelections(config.selections);
    const dimensions = this.normaliseDimensions(detail, this.parseDimensions(config.dimensions));
    const breakdown = this.calculateForDetail(detail, selections, dimensions);
    return {
      config,
      detail,
      selections,
      dimensions,
      breakdown,
      summary: this.selectionSummary(detail, selections, dimensions),
    };
  }

  /**
   * Authoritative persisted recalculation used at checkout / quote creation.
   * Increments the configuration version and stores the validated price.
   */
  async recalculateForOrder(configId: string): Promise<{
    configuration: ConfigurationDto;
    detail: ProductDetail;
    selections: ConfigurationSelection;
    dimensions: ConfigurationDimensions;
    breakdown: PriceBreakdown;
    summary: string;
  }> {
    const evaluated = await this.evaluateStored(configId);
    this.assertValid(evaluated.breakdown);
    const config = await this.prisma.configuration.update({
      where: { id: configId },
      data: {
        materialId: this.deriveMaterialId(evaluated.detail, evaluated.selections),
        calculatedPrice: evaluated.breakdown.total,
        configurationVersion: { increment: 1 },
      },
      include: CONFIG_PRODUCT_INCLUDE,
    });
    return {
      configuration: this.mapConfiguration(config, evaluated.breakdown),
      detail: evaluated.detail,
      selections: evaluated.selections,
      dimensions: evaluated.dimensions,
      breakdown: evaluated.breakdown,
      summary: evaluated.summary,
    };
  }
}
