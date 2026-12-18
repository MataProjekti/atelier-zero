import { z } from 'zod';

// ── Primitive helpers ────────────────────────────────────────────────────────
export const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(90)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens only.');

const keySchema = z
  .string()
  .trim()
  .min(2)
  .max(50)
  .regex(/^[a-z][a-zA-Z0-9_]*$/, 'Use camelCase keys starting with a lowercase letter.');

const moneySchema = z.number().finite().min(0).max(10_000_000);
const modifierSchema = z.number().finite().min(-1_000_000).max(1_000_000);

const id = z.string().trim().min(1).max(80);

const booleanQuery = z.preprocess((value) => {
  if (value === true || value === 'true' || value === '1') return true;
  if (value === false || value === 'false' || value === '0') return false;
  return undefined;
}, z.boolean().optional());

// ── Auth & account ───────────────────────────────────────────────────────────
export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(160),
  password: z
    .string()
    .min(8, 'Use at least 8 characters.')
    .max(72, 'Use 72 characters or fewer.')
    .regex(/[A-Za-z]/, 'Include at least one letter.')
    .regex(/[0-9]/, 'Include at least one number.'),
  name: z.string().trim().min(1, 'Enter your name.').max(100),
  phone: z.string().trim().max(40).optional().nullable(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.').max(72),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    phone: z.string().trim().max(40).optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update.');
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const addressSchema = z.object({
  label: z.string().trim().max(40).optional().nullable(),
  street: z.string().trim().min(3).max(160),
  line2: z.string().trim().max(160).optional().nullable(),
  city: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().max(24).optional().nullable(),
  country: z.string().trim().min(2).max(80),
  isDefaultShipping: z.boolean().optional(),
  isDefaultBilling: z.boolean().optional(),
});
export type AddressInputSchema = z.infer<typeof addressSchema>;

// ── Catalog ──────────────────────────────────────────────────────────────────
export const productQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(90).optional(),
  material: z.string().trim().max(90).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(['featured', 'price-asc', 'price-desc', 'newest', 'name']).default('featured'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
  featured: booleanQuery,
});
export type ProductQuery = z.infer<typeof productQuerySchema>;

export const dimensionRuleSchema = z
  .object({
    key: keySchema,
    label: z.string().trim().min(1).max(60),
    min: z.number().finite().min(0),
    max: z.number().finite().positive(),
    step: z.number().finite().positive(),
    defaultValue: z.number().finite().min(0),
    unit: z.string().trim().min(1).max(10),
    pricePerStep: z.number().finite().min(-100_000).max(100_000),
  })
  .refine((rule) => rule.max > rule.min, { message: 'Maximum must be greater than minimum.' })
  .refine((rule) => rule.defaultValue >= rule.min && rule.defaultValue <= rule.max, {
    message: 'Default value must be inside the allowed range.',
  })
  .refine(
    (rule) => Math.abs((rule.defaultValue - rule.min) / rule.step - Math.round((rule.defaultValue - rule.min) / rule.step)) < 1e-6,
    { message: 'Default value must align to the step grid.' },
  );
export type DimensionRuleInput = z.infer<typeof dimensionRuleSchema>;

const dimensionRulesSchema = z.array(dimensionRuleSchema).max(6);

const productFields = {
  name: z.string().trim().min(2).max(120),
  slug: slugSchema.optional(),
  description: z.string().trim().min(10).max(4000),
  story: z.string().trim().max(8000).optional().nullable(),
  basePrice: moneySchema,
  currency: z.string().trim().length(3).default('EUR'),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  modelUrl: z.string().trim().max(500).optional().nullable(),
  gallery: z.array(z.string().trim().max(500)).max(10).optional(),
  isFeatured: z.boolean().optional(),
  leadTimeDays: z.number().int().min(1).max(365).optional(),
  categoryIds: z.array(id).max(12).optional(),
  stock: z.number().int().min(0).max(1_000_000).optional(),
  sku: z.string().trim().min(3).max(60).optional(),
  variantName: z.string().trim().min(1).max(60).optional(),
  dimensionRules: dimensionRulesSchema.optional(),
  specs: z.record(z.string(), z.string().max(300)).optional(),
};

export const adminProductCreateSchema = z.object({
  ...productFields,
  currency: productFields.currency.default('EUR'),
  gallery: productFields.gallery.default([]),
  isFeatured: productFields.isFeatured.default(false),
  leadTimeDays: productFields.leadTimeDays.default(28),
  categoryIds: productFields.categoryIds.default([]),
  stock: productFields.stock.default(0),
  dimensionRules: productFields.dimensionRules.default([]),
  specs: productFields.specs.default({}),
});
export type AdminProductCreateInput = z.infer<typeof adminProductCreateSchema>;

export const adminProductUpdateSchema = z
  .object({
    name: productFields.name.optional(),
    slug: productFields.slug,
    description: productFields.description.optional(),
    story: productFields.story,
    basePrice: productFields.basePrice.optional(),
    currency: productFields.currency.optional(),
    imageUrl: productFields.imageUrl,
    modelUrl: productFields.modelUrl,
    gallery: productFields.gallery,
    isFeatured: productFields.isFeatured,
    leadTimeDays: productFields.leadTimeDays,
    categoryIds: productFields.categoryIds,
    dimensionRules: productFields.dimensionRules,
    specs: productFields.specs,
    isArchived: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update.');
export type AdminProductUpdateInput = z.infer<typeof adminProductUpdateSchema>;

export const configurationValueInputSchema = z.object({
  key: keySchema,
  label: z.string().trim().min(1).max(80),
  priceModifier: modifierSchema.default(0),
  swatch: z.string().trim().max(30).optional().nullable(),
  modelKey: z.string().trim().max(60).optional().nullable(),
  materialId: id.optional().nullable(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});
export type ConfigurationValueInput = z.infer<typeof configurationValueInputSchema>;

export const adminOptionSchema = z.object({
  optionType: z.enum(['MATERIAL', 'FINISH', 'COLOR', 'BASE', 'COMPONENT', 'SHADE', 'SIZE', 'OTHER']),
  key: keySchema,
  label: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).optional().nullable(),
  required: z.boolean().default(true),
  multiple: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(999).optional(),
  values: z.array(configurationValueInputSchema).min(1).max(24),
});
export type AdminOptionInput = z.infer<typeof adminOptionSchema>;

export const adminOptionUpdateSchema = z
  .object({
    label: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(500).optional().nullable(),
    required: z.boolean().optional(),
    multiple: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(999).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update.');

export const adminValueUpdateSchema = z
  .object({
    label: z.string().trim().min(1).max(80).optional(),
    priceModifier: modifierSchema.optional(),
    swatch: z.string().trim().max(30).optional().nullable(),
    modelKey: z.string().trim().max(60).optional().nullable(),
    materialId: id.optional().nullable(),
    sortOrder: z.number().int().min(0).max(999).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update.');
export type AdminValueUpdateInput = z.infer<typeof adminValueUpdateSchema>;

export const compatibilityRuleSchema = z
  .object({
    valueAId: id,
    valueBId: id,
    ruleType: z.enum(['FORBIDDEN', 'REQUIRES']),
    message: z.string().trim().min(3).max(240),
  })
  .refine((data) => data.valueAId !== data.valueBId, 'Pick two different values.');
export type CompatibilityRuleInput = z.infer<typeof compatibilityRuleSchema>;

export const adminInventorySchema = z
  .object({
    quantity: z.number().int().min(0).max(1_000_000).optional(),
    reservedQuantity: z.number().int().min(0).max(1_000_000).optional(),
    lowStockThreshold: z.number().int().min(0).max(10_000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update.');
export type AdminInventoryInput = z.infer<typeof adminInventorySchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: slugSchema.optional(),
  description: z.string().trim().max(500).optional().nullable(),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});
export const categoryUpdateSchema = categorySchema.partial().refine((d) => Object.keys(d).length > 0, 'Nothing to update.');
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;

export const materialSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: slugSchema.optional(),
  priceModifier: modifierSchema.default(0),
  description: z.string().trim().max(500).optional().nullable(),
  swatch: z.string().trim().max(30).optional().nullable(),
  finishType: z.string().trim().max(60).optional().nullable(),
});
export const materialUpdateSchema = materialSchema.partial().refine((d) => Object.keys(d).length > 0, 'Nothing to update.');
export type MaterialUpdateInput = z.infer<typeof materialUpdateSchema>;

// ── Configurator ─────────────────────────────────────────────────────────────
export const lightingPresetSchema = z.enum(['studio', 'warm', 'dramatic']);

export const selectionValuesSchema = z.record(
  z.string().max(50),
  z.union([z.string().max(80), z.array(z.string().max(80)).max(24), z.null()]),
);

export const configurationSelectionsSchema = z.object({
  values: selectionValuesSchema.default({}),
  lightingPreset: lightingPresetSchema.optional(),
});

export const dimensionsSchema = z.record(z.string().max(50), z.number().finite().min(0).max(100_000));

export const createConfigurationSchema = z.object({
  productId: id,
  variantId: id.optional().nullable(),
  name: z.string().trim().min(1).max(90).optional(),
  selections: configurationSelectionsSchema,
  dimensions: dimensionsSchema.optional().default({}),
});
export type CreateConfigurationInput = z.infer<typeof createConfigurationSchema>;

export const updateConfigurationSchema = z
  .object({
    variantId: id.optional().nullable(),
    name: z.string().trim().min(1).max(90).optional().nullable(),
    selections: configurationSelectionsSchema.optional(),
    dimensions: dimensionsSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update.');
export type UpdateConfigurationInput = z.infer<typeof updateConfigurationSchema>;

export const calculateConfigurationSchema = z.object({
  selections: configurationSelectionsSchema.optional(),
  dimensions: dimensionsSchema.optional(),
});
export type CalculateConfigurationInput = z.infer<typeof calculateConfigurationSchema>;

// ── Cart & checkout ──────────────────────────────────────────────────────────
export const cartAddSchema = z
  .object({
    variantId: id.optional().nullable(),
    configurationId: id.optional().nullable(),
    quantity: z.number().int().min(1).max(10).default(1),
  })
  .refine((data) => Boolean(data.variantId) !== Boolean(data.configurationId), 'Provide either a variantId or a configurationId.');
export type CartAddInput = z.infer<typeof cartAddSchema>;

export const cartUpdateSchema = z.object({
  quantity: z.number().int().min(1).max(10),
});
export type CartUpdateInput = z.infer<typeof cartUpdateSchema>;

export const orderAddressSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  street: z.string().trim().min(3).max(160),
  line2: z.string().trim().max(160).optional().nullable(),
  city: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(2).max(24),
  country: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(40).optional().nullable(),
});
export type OrderAddressInput = z.infer<typeof orderAddressSchema>;

export const checkoutSchema = z.object({
  email: z.string().trim().toLowerCase().email().optional(),
  shippingAddress: orderAddressSchema,
  billingAddress: orderAddressSchema.optional(),
  saveAddress: z.boolean().optional(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const demoConfirmSchema = z.object({
  orderId: id,
  token: z.string().trim().min(8).max(200).optional(),
});

// ── Orders / admin ───────────────────────────────────────────────────────────
export const adminOrderStatusSchema = z.object({
  status: z.enum(['PENDING_PAYMENT', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED']),
  trackingNumber: z.string().trim().max(80).optional().nullable(),
});
export const refundSchema = z.object({
  amount: z.number().finite().positive().max(1_000_000).optional(),
  reason: z.string().trim().max(300).optional(),
});
export type RefundInput = z.infer<typeof refundSchema>;
export const adminUserRoleSchema = z.object({
  role: z.enum(['CUSTOMER', 'B2B', 'ADMIN']),
});

// ── B2B ──────────────────────────────────────────────────────────────────────
export const businessApplicationSchema = z.object({
  companyName: z.string().trim().min(2).max(140),
  vatNumber: z.string().trim().max(40).optional().nullable(),
  contactName: z.string().trim().max(100).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
});
export type BusinessApplicationInput = z.infer<typeof businessApplicationSchema>;

export const projectSchema = z.object({
  name: z.string().trim().min(2).max(140),
  clientName: z.string().trim().max(140).optional().nullable(),
  status: z.enum(['ACTIVE', 'ON_HOLD', 'COMPLETED']).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
});
export const projectUpdateSchema = projectSchema.partial().refine((d) => Object.keys(d).length > 0, 'Nothing to update.');
export type ProjectInput = z.infer<typeof projectSchema>;

export const projectItemSchema = z.object({
  configurationId: id,
  quantity: z.number().int().min(1).max(50).default(1),
  note: z.string().trim().max(300).optional().nullable(),
});

export const quoteSchema = z
  .object({
    projectId: id.optional().nullable(),
    title: z.string().trim().max(140).optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    validUntil: z.string().trim().max(40).optional().nullable(),
    items: z
      .array(
        z.object({
          configurationId: id,
          quantity: z.number().int().min(1).max(50).default(1),
        }),
      )
      .max(40)
      .optional(),
  })
  .refine((data) => Boolean(data.projectId) || (data.items && data.items.length > 0), 'Pick a project or add at least one configured object.');
export type QuoteInput = z.infer<typeof quoteSchema>;

export const quoteStatusSchema = z.object({
  status: z.enum(['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED']),
});

export const bespokeSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(20).max(4000),
  budget: z.number().finite().min(0).max(100_000_000).optional().nullable(),
  targetDate: z.string().trim().max(40).optional().nullable(),
  attachments: z.array(z.string().trim().max(500)).max(8).optional(),
});
export type BespokeInput = z.infer<typeof bespokeSchema>;

export const bespokeUpdateSchema = z.object({
  status: z.enum(['SUBMITTED', 'REVIEWING', 'QUOTED', 'APPROVED', 'DECLINED']),
  adminResponse: z.string().trim().max(3000).optional().nullable(),
});

export const b2bAccountReviewSchema = z
  .object({
    approvalStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
    discountRate: z.number().finite().min(0).max(0.5).optional(),
    priceList: z.string().trim().max(60).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, 'Nothing to update.');
