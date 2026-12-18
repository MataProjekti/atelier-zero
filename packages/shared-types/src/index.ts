/**
 * ATELIER ZERO — shared domain types.
 * Used by the NestJS API, the Next.js web app, tests and tooling.
 */

export type Role = 'CUSTOMER' | 'B2B' | 'ADMIN';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type CartStatus = 'ACTIVE' | 'CONVERTED' | 'ABANDONED';
export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';
export type PaymentStatus =
  | 'PENDING'
  | 'REQUIRES_ACTION'
  | 'PAID'
  | 'FAILED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';
export type QuoteStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
export type BespokeStatus = 'SUBMITTED' | 'REVIEWING' | 'QUOTED' | 'APPROVED' | 'DECLINED';
export type CompatibilityRuleType = 'FORBIDDEN' | 'REQUIRES';
export type LightingPreset = 'studio' | 'warm' | 'dramatic';
export type ProjectStatus = 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';

export const ROLES: Role[] = ['CUSTOMER', 'B2B', 'ADMIN'];
export const LIGHTING_PRESETS: LightingPreset[] = ['studio', 'warm', 'dramatic'];
export const ORDER_STATUSES: OrderStatus[] = [
  'PENDING_PAYMENT',
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
];
export const COMPATIBILITY_RULE_TYPES: CompatibilityRuleType[] = ['FORBIDDEN', 'REQUIRES'];

export interface ApiErrorShape {
  statusCode: number;
  message: string | string[];
  error?: string;
}

export interface UserDto {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  role: Role;
  createdAt: string;
  businessAccount?: BusinessAccountDto | null;
}

export interface AuthResponse {
  user: UserDto;
  accessToken?: string;
}

export interface AddressDto {
  id: string;
  userId: string;
  label: string | null;
  street: string;
  line2: string | null;
  city: string;
  postalCode: string | null;
  country: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
}

export interface AddressInput {
  label?: string | null;
  street: string;
  line2?: string | null;
  city: string;
  postalCode?: string | null;
  country: string;
  isDefaultShipping?: boolean;
  isDefaultBilling?: boolean;
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  sortOrder?: number;
  productCount?: number;
}

export interface MaterialDto {
  id: string;
  name: string;
  slug: string;
  priceModifier: number;
  description?: string | null;
  swatch?: string | null;
  finishType?: string | null;
  productCount?: number;
}

export interface DimensionRule {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit: string;
  pricePerStep: number;
}

export interface CompatibilityRuleDto {
  id: string;
  productId: string;
  valueAId: string;
  valueBId: string;
  valueALabel?: string;
  valueBLabel?: string;
  ruleType: CompatibilityRuleType;
  message: string;
}

export interface ConfigurationValueDto {
  id: string;
  optionId: string;
  key: string;
  label: string;
  priceModifier: number;
  swatch: string | null;
  modelKey: string | null;
  materialId: string | null;
  sortOrder: number;
}

export interface ConfiguratorOptionDto {
  id: string;
  productId: string;
  optionType: string;
  key: string;
  label: string;
  description: string | null;
  required: boolean;
  multiple: boolean;
  sortOrder: number;
  values: ConfigurationValueDto[];
}

export interface ProductVariantDto {
  id: string;
  productId: string;
  sku: string;
  name: string;
  stock: number;
  priceModifier: number;
  isDefault: boolean;
  availableStock?: number;
  inventoryId?: string;
  lowStockThreshold?: number;
}

export interface ProductSummary {
  id: string;
  name: string;
  slug: string;
  description: string;
  basePrice: number;
  currency: string;
  imageUrl: string | null;
  modelUrl: string | null;
  gallery: string[];
  isFeatured: boolean;
  isArchived?: boolean;
  leadTimeDays: number;
  categories: CategoryDto[];
  configurable: boolean;
  inStock: boolean;
  variants: ProductVariantDto[];
  materialNames?: string[];
}

export interface ProductDetail extends ProductSummary {
  story: string | null;
  specs: Record<string, string>;
  dimensionRules: DimensionRule[];
  options: ConfiguratorOptionDto[];
  compatibilityRules: CompatibilityRuleDto[];
}

export type ProductDto = ProductSummary;

export interface ProductListResponse {
  items: ProductSummary[];
  total: number;
  page: number;
  limit: number;
  facets: {
    categories: CategoryDto[];
    materials: { id: string; name: string; swatch?: string | null }[];
    priceRange: { min: number; max: number };
  };
}

export interface ConfigurationSelection {
  values: Record<string, string | string[] | null>;
  lightingPreset?: LightingPreset;
}

export type ConfigurationDimensions = Record<string, number>;

export interface OptionPriceLine {
  optionKey: string;
  optionLabel: string;
  valueId: string;
  valueKey: string;
  valueLabel: string;
  amount: number;
}

export interface DimensionPriceLine {
  key: string;
  label: string;
  value: number;
  unit: string;
  amount: number;
}

export interface PriceBreakdown {
  currency: string;
  basePrice: number;
  optionLines: OptionPriceLine[];
  dimensionLines: DimensionPriceLine[];
  subtotal: number;
  total: number;
  valid: boolean;
  errors: string[];
}

/** Minimal shape needed by the shared pricing engine (also satisfied by ProductDetail). */
export interface PricingInput {
  basePrice: number;
  options: Array<
    Pick<ConfiguratorOptionDto, 'id' | 'key' | 'label' | 'optionType' | 'required' | 'multiple' | 'values'>
  >;
  dimensionRules: DimensionRule[];
  compatibilityRules: Array<
    Pick<CompatibilityRuleDto, 'valueAId' | 'valueBId' | 'ruleType' | 'message'>
  >;
}

export interface ConfigurationDto {
  id: string;
  userId: string | null;
  productId: string;
  productName?: string;
  productSlug?: string;
  productImageUrl?: string | null;
  variantId: string | null;
  materialId: string | null;
  name: string | null;
  selections: ConfigurationSelection;
  dimensions: ConfigurationDimensions;
  calculatedPrice: number;
  configurationVersion: number;
  createdAt: string;
  updatedAt: string;
  priceBreakdown?: PriceBreakdown;
  editToken?: string;
}

export interface CartItemDto {
  id: string;
  cartId: string;
  variantId: string;
  quantity: number;
  configurationId: string | null;
  productId: string;
  productName: string;
  productSlug: string;
  productImageUrl: string | null;
  variantName: string;
  sku: string;
  unitPrice: number;
  lineTotal: number;
  availableStock: number;
  availability: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  configurationSummary: string | null;
  configurationSelections?: ConfigurationSelection | null;
  configurationDimensions?: ConfigurationDimensions | null;
}

export interface CartDto {
  id: string;
  status: CartStatus;
  items: CartItemDto[];
  subtotal: number;
  itemCount: number;
  currency: string;
  updatedAt: string;
}

export interface OrderAddress {
  fullName: string;
  street: string;
  line2?: string | null;
  city: string;
  postalCode: string;
  country: string;
  phone?: string | null;
}

export interface PaymentDto {
  id: string;
  orderId: string;
  provider: string;
  providerReference: string | null;
  status: PaymentStatus;
  amount: number;
  currency: string;
  refundedAmount: number;
  checkoutUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItemDto {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  productImageUrl: string | null;
  variantId: string | null;
  sku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  configurationId: string | null;
  configurationSummary: string | null;
  configurationSelections?: ConfigurationSelection | null;
  configurationDimensions?: ConfigurationDimensions | null;
  configurationVersion?: number | null;
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  userId: string | null;
  email: string;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  currency: string;
  shippingAddress: OrderAddress;
  billingAddress: OrderAddress;
  items: OrderItemDto[];
  payment: PaymentDto | null;
  reservationExpiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  trackingNumber?: string | null;
  customerName?: string | null;
}

export interface CheckoutRequest {
  email?: string;
  shippingAddress: OrderAddress;
  billingAddress?: OrderAddress;
  saveAddress?: boolean;
  idempotencyKey?: string;
}

export interface CheckoutResponse {
  orderId: string;
  orderNumber: string;
  total: number;
  currency: string;
  checkoutUrl: string | null;
  demo: boolean;
  reservationExpiresAt: string;
  orderToken?: string;
}

export interface WishlistItemDto {
  id: string;
  productId: string;
  createdAt: string;
  product: ProductSummary;
}

export interface WishlistDto {
  id: string;
  items: WishlistItemDto[];
}

export interface BusinessAccountDto {
  id: string;
  userId: string;
  companyName: string;
  vatNumber: string | null;
  contactName: string | null;
  phone: string | null;
  approvalStatus: ApprovalStatus;
  discountRate: number;
  priceList: string;
  reviewedAt: string | null;
  createdAt: string;
  user?: Pick<UserDto, 'id' | 'email' | 'name' | 'role'>;
}

export interface B2BProjectItemDto {
  id: string;
  projectId: string;
  configurationId: string;
  quantity: number;
  note: string | null;
  configuration?: ConfigurationDto;
}

export interface B2BProjectDto {
  id: string;
  businessAccountId: string;
  name: string;
  clientName: string | null;
  status: ProjectStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: B2BProjectItemDto[];
}

export interface B2BQuoteItemDto {
  configurationId: string;
  productId: string;
  productName: string;
  productSlug: string;
  imageUrl: string | null;
  configurationSummary: string;
  configurationVersion: number;
  listUnitPrice: number;
  b2bUnitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface B2BQuoteDto {
  id: string;
  quoteNumber: string;
  businessAccountId: string;
  projectId: string | null;
  title: string | null;
  status: QuoteStatus;
  subtotal: number;
  discountRate: number;
  discountAmount: number;
  total: number;
  currency: string;
  notes: string | null;
  validUntil: string | null;
  items: B2BQuoteItemDto[];
  createdAt: string;
  updatedAt: string;
}

export interface BespokeRequestDto {
  id: string;
  businessAccountId: string;
  title: string;
  description: string;
  budget: number | null;
  targetDate: string | null;
  status: BespokeStatus;
  adminResponse: string | null;
  attachments: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminStats {
  revenue: number;
  orderCount: number;
  paidOrderCount: number;
  customerCount: number;
  productCount: number;
  lowStockCount: number;
  pendingB2bCount: number;
  averageOrderValue: number;
  revenueByDay: { date: string; revenue: number; orders: number }[];
  ordersByStatus: { status: OrderStatus; count: number }[];
  topProducts: {
    productId: string;
    name: string;
    imageUrl: string | null;
    unitsSold: number;
    revenue: number;
  }[];
  recentOrders: OrderDto[];
  lowStock: {
    variantId: string;
    productName: string;
    sku: string;
    quantity: number;
    reservedQuantity: number;
    available: number;
    threshold: number;
  }[];
}

export interface AdminUserDto extends UserDto {
  orderCount: number;
  totalSpent: number;
  businessAccount?: BusinessAccountDto | null;
}
