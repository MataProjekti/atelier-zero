/**
 * ATELIER ZERO — demo seed.
 * Resets commerce data and creates the studio catalogue, configurator rules,
 * demo accounts, saved configurations, a B2B project + quotation and order history.
 *
 * Run with: npm run db:seed   (from the repository root)
 */
import 'dotenv/config';
import { PrismaClient, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { calculateConfigurationPrice, describeSelection } from '@atelier-zero/shared-validation';

const prisma = new PrismaClient();

type SeedValue = {
  key: string;
  label: string;
  priceModifier: number;
  swatch?: string;
  modelKey?: string;
  materialSlug?: string;
};

type SeedOption = {
  optionType: 'MATERIAL' | 'FINISH' | 'COLOR' | 'BASE' | 'COMPONENT' | 'SHADE' | 'SIZE' | 'OTHER';
  key: string;
  label: string;
  description?: string;
  required?: boolean;
  multiple?: boolean;
  values: SeedValue[];
};

type SeedRule = { optionA: string; valueA: string; optionB: string; valueB: string; ruleType: 'FORBIDDEN' | 'REQUIRES'; message: string };

interface SeedProduct {
  name: string;
  slug: string;
  sku: string;
  description: string;
  story: string;
  basePrice: number;
  imageUrl: string;
  modelUrl: string;
  categorySlugs: string[];
  isFeatured: boolean;
  leadTimeDays: number;
  stock: number;
  specs: Record<string, string>;
  dimensionRules?: Prisma.InputJsonValue;
  options?: SeedOption[];
  rules?: SeedRule[];
}

function num(value: Prisma.Decimal | number): number {
  return typeof value === 'number' ? value : Number(value.toString());
}

async function priceConfig(productId: string, values: Record<string, string | string[]>, dimensions: Record<string, number>) {
  const product = await prisma.product.findUniqueOrThrow({
    where: { id: productId },
    include: {
      options: { include: { values: true }, orderBy: { sortOrder: 'asc' } },
      compatibilityRules: true,
    },
  });
  const detail = {
    basePrice: num(product.basePrice),
    currency: product.currency,
    options: product.options.map((option) => ({
      ...option,
      values: option.values.map((value) => ({ ...value, priceModifier: num(value.priceModifier) })),
    })),
    dimensionRules: (product.dimensionRules as unknown as Array<Record<string, number | string>>).map((rule) => ({
      key: String(rule.key),
      label: String(rule.label),
      min: Number(rule.min),
      max: Number(rule.max),
      step: Number(rule.step),
      defaultValue: Number(rule.defaultValue),
      unit: String(rule.unit),
      pricePerStep: Number(rule.pricePerStep),
    })),
    compatibilityRules: product.compatibilityRules,
  };
  const breakdown = calculateConfigurationPrice(detail, { values, lightingPreset: 'studio' }, dimensions, product.currency);
  if (!breakdown.valid) throw new Error(`Seed configuration invalid for ${product.name}: ${breakdown.errors.join('; ')}`);
  const summary = describeSelection(detail.options, { values, lightingPreset: 'studio' }, dimensions);
  return { product, breakdown, summary };
}

async function main(): Promise<void> {
  console.log('Clearing existing demo data…');
  await prisma.paymentEvent.deleteMany();
  await prisma.refund.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.wishlistItem.deleteMany();
  await prisma.wishlist.deleteMany();
  await prisma.b2BQuote.deleteMany();
  await prisma.b2BProjectItem.deleteMany();
  await prisma.b2BProject.deleteMany();
  await prisma.bespokeRequest.deleteMany();
  await prisma.businessAccount.deleteMany();
  await prisma.address.deleteMany();
  await prisma.configuration.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.compatibilityRule.deleteMany();
  await prisma.configurationValue.deleteMany();
  await prisma.configuratorOption.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.productCategory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.material.deleteMany();
  await prisma.user.deleteMany();

  // ── Accounts ───────────────────────────────────────────────────────────────
  const year = new Date().getFullYear();
  const [adminHash, b2bHash, customerHash] = await Promise.all([
    bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || 'Admin123!', 12),
    bcrypt.hash(process.env.SEED_B2B_PASSWORD || 'Studio123!', 12),
    bcrypt.hash(process.env.SEED_CUSTOMER_PASSWORD || 'Client123!', 12),
  ]);

  const admin = await prisma.user.create({
    data: { email: 'admin@atelierzero.studio', passwordHash: adminHash, name: 'Studio Director', role: 'ADMIN' },
  });
  const b2bUser = await prisma.user.create({
    data: { email: 'studio@northlight.archi', passwordHash: b2bHash, name: 'Inês Moreira', role: 'B2B' },
  });
  const customer = await prisma.user.create({
    data: { email: 'client@atelierzero.studio', passwordHash: customerHash, name: 'Mara Voss', phone: '+351 910 000 000', role: 'CUSTOMER' },
  });
  void admin;

  const businessAccount = await prisma.businessAccount.create({
    data: {
      userId: b2bUser.id,
      companyName: 'Northlight Architects',
      vatNumber: 'PT 509 118 220',
      contactName: 'Inês Moreira',
      phone: '+351 213 000 100',
      approvalStatus: 'APPROVED',
      discountRate: 0.15,
      priceList: 'ARCHITECT',
      reviewedAt: new Date(),
    },
  });

  const customerAddress = {
    fullName: 'Mara Voss',
    street: 'Rua das Flores 108',
    line2: '3º Esquerdo',
    city: 'Lisbon',
    postalCode: '1200-192',
    country: 'Portugal',
    phone: '+351 910 000 000',
  };
  await prisma.address.create({
    data: {
      userId: customer.id,
      label: 'Home',
      street: customerAddress.street,
      line2: customerAddress.line2,
      city: customerAddress.city,
      postalCode: customerAddress.postalCode,
      country: customerAddress.country,
      isDefaultShipping: true,
      isDefaultBilling: true,
    },
  });

  // ── Materials & categories ─────────────────────────────────────────────────
  const materialSpecs = [
    { name: 'Aluminium', slug: 'aluminium', priceModifier: 0, swatch: '#C9CDD2', finishType: 'Anodised', description: 'Bead-blasted, anodised aluminium with a soft metallic grain.' },
    { name: 'Brushed Steel', slug: 'brushed-steel', priceModifier: 80, swatch: '#B7BCC2', finishType: 'Brushed', description: 'Hand-brushed stainless steel with directional satin reflection.' },
    { name: 'Walnut', slug: 'walnut', priceModifier: 180, swatch: '#5C3A24', finishType: 'Oiled', description: 'Solid European walnut, hand-oiled to a deep umber.' },
    { name: 'Natural Oak', slug: 'natural-oak', priceModifier: 0, swatch: '#C8A97E', finishType: 'Oiled', description: 'Quarter-sawn oak with a pale honey tone.' },
    { name: 'Blackened Steel', slug: 'blackened-steel', priceModifier: 140, swatch: '#24262A', finishType: 'Blackened', description: 'Hot-blackened steel with a velvety matte surface.' },
    { name: 'Cast Iron', slug: 'cast-iron', priceModifier: 90, swatch: '#2E3033', finishType: 'Sand cast', description: 'Sand-cast iron with a fine, tactile grain.' },
    { name: 'Travertine', slug: 'travertine', priceModifier: 0, swatch: '#D8CDBA', finishType: 'Honed', description: 'Honed Roman travertine with open natural pores.' },
  ];
  const materials = await Promise.all(
    materialSpecs.map((material) => prisma.material.create({ data: { ...material, priceModifier: material.priceModifier } })),
  );
  const mat = Object.fromEntries(materials.map((material) => [material.slug, material]));

  const categorySpecs = [
    { name: 'Lighting', slug: 'lighting', description: 'Sculptural fixtures for architectural interiors.', sortOrder: 0, imageUrl: '/images/orbit-pendant.jpg' },
    { name: 'Furniture', slug: 'furniture', description: 'Considered pieces in wood, stone and steel.', sortOrder: 1, imageUrl: '/images/velo-lounge-chair.jpg' },
    { name: 'Objects', slug: 'objects', description: 'Limited interior objects and editions.', sortOrder: 2, imageUrl: '/images/axis-mirror.svg' },
  ];
  const categories = await Promise.all(categorySpecs.map((category) => prisma.category.create({ data: category })));
  const cat = Object.fromEntries(categories.map((category) => [category.slug, category]));

  // ── Products ───────────────────────────────────────────────────────────────
  async function createProduct(input: SeedProduct) {
    const product = await prisma.product.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description,
        story: input.story,
        basePrice: input.basePrice,
        currency: 'EUR',
        imageUrl: input.imageUrl,
        modelUrl: input.modelUrl,
        gallery: [] as Prisma.InputJsonValue,
        isFeatured: input.isFeatured,
        leadTimeDays: input.leadTimeDays,
        specs: input.specs as Prisma.InputJsonValue,
        dimensionRules: (input.dimensionRules ?? []) as Prisma.InputJsonValue,
        categories: { create: input.categorySlugs.map((slug) => ({ categoryId: cat[slug].id })) },
        variants: {
          create: {
            sku: input.sku,
            name: 'Standard',
            stock: input.stock,
            priceModifier: 0,
            isDefault: true,
            inventory: { create: { quantity: input.stock, reservedQuantity: 0, lowStockThreshold: 3 } },
          },
        },
        ...(input.options
          ? {
              options: {
                create: input.options.map((option, optionIndex) => ({
                  optionType: option.optionType,
                  key: option.key,
                  label: option.label,
                  description: option.description ?? null,
                  required: option.required ?? true,
                  multiple: option.multiple ?? false,
                  sortOrder: optionIndex,
                  values: {
                    create: option.values.map((value, valueIndex) => ({
                      key: value.key,
                      label: value.label,
                      priceModifier: value.priceModifier,
                      swatch: value.swatch ?? null,
                      modelKey: value.modelKey ?? null,
                      materialId: value.materialSlug ? mat[value.materialSlug]?.id ?? null : null,
                      sortOrder: valueIndex,
                    })),
                  },
                })),
              },
            }
          : {}),
      },
      include: {
        variants: true,
        options: { include: { values: true }, orderBy: { sortOrder: 'asc' } },
      },
    });

    for (const rule of input.rules ?? []) {
      const optionA = product.options.find((option) => option.key === rule.optionA);
      const optionB = product.options.find((option) => option.key === rule.optionB);
      const valueA = optionA?.values.find((value) => value.key === rule.valueA);
      const valueB = optionB?.values.find((value) => value.key === rule.valueB);
      if (!valueA) throw new Error(`Seed rule refers to a missing value: ${rule.optionA}.${rule.valueA}`);
      if (!valueB) throw new Error(`Seed rule refers to a missing value: ${rule.optionB}.${rule.valueB}`);
      await prisma.compatibilityRule.create({
        data: { productId: product.id, valueAId: valueA.id, valueBId: valueB.id, ruleType: rule.ruleType, message: rule.message },
      });
    }
    return product;
  }

  const halo = await createProduct({
    name: 'Halo N°01 Floor Lamp',
    slug: 'halo-n01-floor-lamp',
    sku: 'AZ-HALO-01',
    description:
      'A tall, fluted column of light topped by a floating opaline shade. Halo is drawn as a single vertical gesture — balanced on a solid weighted base and tuned for generous, glare-free illumination.',
    story:
      'Halo began as a study of proportion: the relationship between a standing body and the pool of light it creates. Each column is machined and hand-finished in our Lisbon atelier, then individually tested for balance and light temperature. The result is a floor lamp that reads as architecture at rest.',
    basePrice: 1480,
    imageUrl: '/images/halo-floor-lamp.jpg',
    modelUrl: '/models/lamp.glb',
    categorySlugs: ['lighting'],
    isFeatured: true,
    leadTimeDays: 35,
    stock: 14,
    specs: {
      Height: '110–200 cm',
      Diameter: '24–60 cm',
      'Light source': 'E27 LED · 2700K · dimmable',
      Cable: '2.4 m textile cable',
      Assembly: 'Hand-assembled in Lisbon',
    },
    dimensionRules: [
      { key: 'height', label: 'Height', min: 110, max: 200, step: 10, defaultValue: 150, unit: 'cm', pricePerStep: 45 },
      { key: 'diameter', label: 'Shade diameter', min: 24, max: 60, step: 4, defaultValue: 36, unit: 'cm', pricePerStep: 30 },
    ],
    options: [
      {
        optionType: 'MATERIAL',
        key: 'body',
        label: 'Body material',
        description: 'The structural column, machined from solid metal.',
        values: [
          { key: 'aluminium', label: 'Aluminium', priceModifier: 0, swatch: '#C9CDD2', modelKey: 'aluminium', materialSlug: 'aluminium' },
          { key: 'brushed-steel', label: 'Brushed Steel', priceModifier: 80, swatch: '#B7BCC2', modelKey: 'brushed-steel', materialSlug: 'brushed-steel' },
        ],
      },
      {
        optionType: 'FINISH',
        key: 'finish',
        label: 'Surface finish',
        description: 'The final surface treatment applied to the column.',
        values: [
          { key: 'matte-black', label: 'Matte Black', priceModifier: 0, swatch: '#1B1C1F', modelKey: 'finish-matte' },
          { key: 'chrome', label: 'Chrome', priceModifier: 45, swatch: '#E8ECF0', modelKey: 'finish-chrome' },
        ],
      },
      {
        optionType: 'BASE',
        key: 'base',
        label: 'Base',
        description: 'A weighted plinth that grounds the fixture.',
        values: [
          { key: 'premium-wood', label: 'Premium Wood', priceModifier: 120, swatch: '#5C3A24', modelKey: 'wood-walnut', materialSlug: 'walnut' },
          { key: 'cast-iron', label: 'Cast Iron', priceModifier: 90, swatch: '#2E3033', modelKey: 'cast-iron', materialSlug: 'cast-iron' },
        ],
      },
      {
        optionType: 'COLOR',
        key: 'accent',
        label: 'Accent colour',
        description: 'A single precision accent inside the shade and on the cable.',
        values: [
          { key: 'bone', label: 'Bone', priceModifier: 0, swatch: '#EDE8DC', modelKey: 'accent-bone' },
          { key: 'signal-blue', label: 'Signal Blue', priceModifier: 15, swatch: '#1F4BFF', modelKey: 'accent-signal-blue' },
          { key: 'oxide', label: 'Oxide', priceModifier: 15, swatch: '#A4472E', modelKey: 'accent-oxide' },
        ],
      },
      {
        optionType: 'COMPONENT',
        key: 'components',
        label: 'Components',
        description: 'Add or remove individual components. Every component can be toggled independently.',
        required: false,
        multiple: true,
        values: [
          { key: 'diffuser', label: 'Opal diffuser', priceModifier: 60, swatch: '#F4F1EA', modelKey: 'comp-diffuser' },
          { key: 'uplight', label: 'Uplight module', priceModifier: 90, swatch: '#FFE2A8', modelKey: 'comp-uplight' },
          { key: 'counterweight', label: 'Stone counterweight', priceModifier: 75, swatch: '#B8B0A1', modelKey: 'comp-counterweight' },
        ],
      },
    ],
    rules: [
      {
        optionA: 'body',
        valueA: 'brushed-steel',
        optionB: 'finish',
        valueB: 'chrome',
        ruleType: 'FORBIDDEN',
        message: 'Chrome finish requires an aluminium body. Choose Aluminium or switch to Matte Black.',
      },
    ],
  });

  const orbit = await createProduct({
    name: 'Orbit N°02 Pendant',
    slug: 'orbit-n02-pendant',
    sku: 'AZ-ORBIT-02',
    description:
      'A suspended ring of light with an adjustable drop. Orbit is designed to cluster over long tables and double-height voids, casting a clean halo without visible hardware.',
    story:
      'Orbit takes its geometry from the arc of a planet around its centre. The shade is spun from a single aluminium disc, then finished by hand. Suspended on a hairline steel cable, the pendant appears to float — an effect we spent four prototypes perfecting.',
    basePrice: 980,
    imageUrl: '/images/orbit-pendant.jpg',
    modelUrl: '/models/pendant.glb',
    categorySlugs: ['lighting'],
    isFeatured: true,
    leadTimeDays: 30,
    stock: 9,
    specs: {
      Drop: '80–220 cm',
      Width: '20–70 cm',
      'Light source': 'Integrated LED · 3000K · 18W',
      Dimming: 'Phase-cut / DALI on request',
      Canopy: 'Flush ceiling rose, graphite',
    },
    dimensionRules: [
      { key: 'drop', label: 'Drop', min: 80, max: 220, step: 10, defaultValue: 120, unit: 'cm', pricePerStep: 28 },
      { key: 'width', label: 'Width', min: 20, max: 70, step: 5, defaultValue: 40, unit: 'cm', pricePerStep: 18 },
    ],
    options: [
      {
        optionType: 'MATERIAL',
        key: 'body',
        label: 'Body material',
        values: [
          { key: 'aluminium', label: 'Aluminium', priceModifier: 0, swatch: '#C9CDD2', modelKey: 'aluminium', materialSlug: 'aluminium' },
          { key: 'brushed-steel', label: 'Brushed Steel', priceModifier: 60, swatch: '#B7BCC2', modelKey: 'brushed-steel', materialSlug: 'brushed-steel' },
        ],
      },
      {
        optionType: 'FINISH',
        key: 'finish',
        label: 'Surface finish',
        values: [
          { key: 'matte-black', label: 'Matte Black', priceModifier: 0, swatch: '#1B1C1F', modelKey: 'finish-matte' },
          { key: 'satin-brass', label: 'Satin Brass', priceModifier: 55, swatch: '#C7A76A', modelKey: 'finish-satin-brass' },
        ],
      },
      {
        optionType: 'COLOR',
        key: 'accent',
        label: 'Accent colour',
        values: [
          { key: 'bone', label: 'Bone', priceModifier: 0, swatch: '#EDE8DC', modelKey: 'accent-bone' },
          { key: 'signal-blue', label: 'Signal Blue', priceModifier: 10, swatch: '#1F4BFF', modelKey: 'accent-signal-blue' },
        ],
      },
      {
        optionType: 'COMPONENT',
        key: 'components',
        label: 'Components',
        required: false,
        multiple: true,
        values: [
          { key: 'diffuser', label: 'Opal diffuser', priceModifier: 45, swatch: '#F4F1EA', modelKey: 'comp-diffuser' },
          { key: 'uplight', label: 'Uplight halo', priceModifier: 60, swatch: '#FFE2A8', modelKey: 'comp-uplight' },
        ],
      },
    ],
    rules: [
      {
        optionA: 'body',
        valueA: 'brushed-steel',
        optionB: 'finish',
        valueB: 'satin-brass',
        ruleType: 'FORBIDDEN',
        message: 'Satin Brass is reserved for the aluminium body. Choose Aluminium or switch to Matte Black.',
      },
    ],
  });

  const monolith = await createProduct({
    name: 'Monolith Console',
    slug: 'monolith-console',
    sku: 'AZ-MONO-03',
    description:
      'A low, architectural console in solid timber, stone or blackened steel. Monolith is built to anchor a room — with optional drawer volumes and a concealed cable channel for integrated lighting.',
    story:
      'Monolith is an exercise in mass and shadow. Each top is selected for grain, then joined and finished by a single cabinetmaker. The proportions follow the golden section, giving the piece a quiet, monumental presence whether placed against a wall or floating in an open plan.',
    basePrice: 3200,
    imageUrl: '/images/monolith-console.jpg',
    modelUrl: '/models/console.glb',
    categorySlugs: ['furniture'],
    isFeatured: true,
    leadTimeDays: 56,
    stock: 4,
    specs: {
      Width: '180–260 cm',
      Depth: '40–55 cm',
      Height: '72–82 cm',
      Construction: 'Solid timber, hand-joined',
      Finish: 'Hard-wax oil or water-based lacquer',
    },
    dimensionRules: [
      { key: 'width', label: 'Width', min: 180, max: 260, step: 20, defaultValue: 220, unit: 'cm', pricePerStep: 120 },
      { key: 'depth', label: 'Depth', min: 40, max: 55, step: 5, defaultValue: 45, unit: 'cm', pricePerStep: 60 },
      { key: 'height', label: 'Height', min: 72, max: 82, step: 2, defaultValue: 76, unit: 'cm', pricePerStep: 25 },
    ],
    options: [
      {
        optionType: 'MATERIAL',
        key: 'body',
        label: 'Body material',
        values: [
          { key: 'natural-oak', label: 'Natural Oak', priceModifier: 0, swatch: '#C8A97E', modelKey: 'oak-natural', materialSlug: 'natural-oak' },
          { key: 'walnut', label: 'Walnut', priceModifier: 180, swatch: '#5C3A24', modelKey: 'wood-walnut', materialSlug: 'walnut' },
          { key: 'blackened-steel', label: 'Blackened Steel', priceModifier: 140, swatch: '#24262A', modelKey: 'blackened-steel', materialSlug: 'blackened-steel' },
        ],
      },
      {
        optionType: 'FINISH',
        key: 'surface',
        label: 'Surface treatment',
        values: [
          { key: 'oiled', label: 'Hand-oiled', priceModifier: 0, swatch: '#B99A72', modelKey: 'finish-oiled' },
          { key: 'lacquered', label: 'Satin lacquer', priceModifier: 60, swatch: '#D6C3A5', modelKey: 'finish-lacquered' },
        ],
      },
      {
        optionType: 'COLOR',
        key: 'accent',
        label: 'Hardware finish',
        values: [
          { key: 'blackened', label: 'Blackened', priceModifier: 0, swatch: '#24262A', modelKey: 'accent-blackened' },
          { key: 'brass', label: 'Aged Brass', priceModifier: 40, swatch: '#B08D57', modelKey: 'accent-brass' },
        ],
      },
      {
        optionType: 'COMPONENT',
        key: 'components',
        label: 'Components',
        required: false,
        multiple: true,
        values: [
          { key: 'drawer', label: 'Integrated drawer module', priceModifier: 240, swatch: '#B99A72', modelKey: 'comp-drawer' },
          { key: 'cable-channel', label: 'Concealed cable channel', priceModifier: 60, swatch: '#6B6E75', modelKey: 'comp-channel' },
        ],
      },
    ],
    rules: [
      {
        optionA: 'body',
        valueA: 'blackened-steel',
        optionB: 'surface',
        valueB: 'lacquered',
        ruleType: 'FORBIDDEN',
        message: 'Lacquered finish is not applied to blackened steel. Choose Hand-oiled.',
      },
    ],
  });

  const arc = await createProduct({
    name: 'Arc N°03 Table Lamp',
    slug: 'arc-n03-table-lamp',
    sku: 'AZ-ARC-03',
    description: 'A compact table lamp with a hand-blown opal globe resting on a brushed aluminium stem. Warm, intimate light for desks, consoles and bedside tables.',
    story: 'Arc reduces the lamp to two gestures: a line and a sphere. Each glass globe is blown in small batches, so no two are perfectly alike.',
    basePrice: 640,
    imageUrl: '/images/arc-table-lamp.jpg',
    modelUrl: '/models/table-lamp.glb',
    categorySlugs: ['lighting'],
    isFeatured: false,
    leadTimeDays: 21,
    stock: 18,
    specs: { Height: '42 cm', Diameter: '28 cm', 'Light source': 'E27 LED · 6W · 2700K', Cable: '1.8 m braided', Material: 'Brushed aluminium, opal glass' },
  });

  const meridian = await createProduct({
    name: 'Meridian N°04 Sconce',
    slug: 'meridian-n04-sconce',
    sku: 'AZ-MERIDIAN-04',
    description: 'A vertical wall sconce in graphite steel, designed to graze plaster walls with a soft wash of uplight and downlight.',
    story: 'Meridian was developed for a hotel corridor in Porto, where light had to guide without glare. Its louvred body shapes two precise beams.',
    basePrice: 520,
    imageUrl: '/images/meridian-sconce.jpg',
    modelUrl: '/models/sconce.glb',
    categorySlugs: ['lighting'],
    isFeatured: false,
    leadTimeDays: 21,
    stock: 12,
    specs: { Height: '36 cm', Width: '9 cm', Projection: '7 cm', 'Light source': 'Integrated LED · 9W · 2700K', Finish: 'Graphite powder coat' },
  });

  const velo = await createProduct({
    name: 'Velo Lounge Chair',
    slug: 'velo-lounge-chair',
    sku: 'AZ-VELO-05',
    description: 'A low lounge chair with a bent-steel frame and a tailored wool bouclé sling. Velo is light enough to move, considered enough to keep for a lifetime.',
    story: 'The frame is bent by hand over a single jig, then powder-coated in graphite. The sling is cut from a single length of Portuguese wool bouclé and tensioned by leather thongs.',
    basePrice: 2450,
    imageUrl: '/images/velo-lounge-chair.jpg',
    modelUrl: '/models/chair.glb',
    categorySlugs: ['furniture'],
    isFeatured: true,
    leadTimeDays: 42,
    stock: 6,
    specs: { Width: '72 cm', Depth: '82 cm', Height: '70 cm', Seat: '38 cm', Material: 'Bent steel, wool bouclé, vegetable-tanned leather' },
  });

  const mirror = await createProduct({
    name: 'Axis Mirror',
    slug: 'axis-mirror',
    sku: 'AZ-AXIS-06',
    description: 'A circular mirror held in a slim, hand-brushed steel frame. Axis is designed to be hung low, doubling the light and depth of an interior.',
    story: 'Axis is the simplest object in the collection: a true circle, a shallow frame, and glass selected for colour neutrality. Each mirror is silvered in Portugal.',
    basePrice: 890,
    imageUrl: '/images/axis-mirror.svg',
    modelUrl: '/models/mirror.glb',
    categorySlugs: ['objects'],
    isFeatured: false,
    leadTimeDays: 21,
    stock: 10,
    specs: { Diameter: '90 cm', Depth: '3.5 cm', Frame: 'Brushed stainless steel', Glass: '5 mm float glass, copper-free silver', Mounting: 'French cleat, included' },
  });

  const veloVariant = (await prisma.productVariant.findFirstOrThrow({ where: { productId: velo.id } })).id;

  // ── Saved configurations ───────────────────────────────────────────────────
  const haloSelection = {
    values: { body: 'brushed-steel', finish: 'matte-black', base: 'premium-wood', accent: 'signal-blue', components: ['uplight'] },
    lightingPreset: 'warm',
  };
  const haloDimensions = { height: 180, diameter: 40 };
  const haloPriced = await priceConfig(halo.id, haloSelection.values, haloDimensions);
  const haloConfig = await prisma.configuration.create({
    data: {
      userId: customer.id,
      productId: halo.id,
      variantId: halo.variants[0].id,
      materialId: mat['brushed-steel'].id,
      name: 'Halo for the Lisbon apartment',
      selections: haloSelection as unknown as Prisma.InputJsonValue,
      dimensions: haloDimensions as Prisma.InputJsonValue,
      calculatedPrice: haloPriced.breakdown.total,
      configurationVersion: 2,
    },
  });

  const haloStudioSelection = {
    values: { body: 'aluminium', finish: 'chrome', base: 'cast-iron', accent: 'bone', components: ['diffuser'] },
    lightingPreset: 'studio',
  };
  const haloStudioDimensions = { height: 150, diameter: 36 };
  const haloStudioPriced = await priceConfig(halo.id, haloStudioSelection.values, haloStudioDimensions);
  await prisma.configuration.create({
    data: {
      userId: customer.id,
      productId: halo.id,
      variantId: halo.variants[0].id,
      materialId: mat['aluminium'].id,
      name: 'Halo — studio edition',
      selections: haloStudioSelection as unknown as Prisma.InputJsonValue,
      dimensions: haloStudioDimensions as Prisma.InputJsonValue,
      calculatedPrice: haloStudioPriced.breakdown.total,
      configurationVersion: 1,
    },
  });

  const orbitSelection = {
    values: { body: 'brushed-steel', finish: 'matte-black', accent: 'signal-blue', components: ['diffuser'] },
    lightingPreset: 'warm',
  };
  const orbitDimensions = { drop: 120, width: 45 };
  const orbitPriced = await priceConfig(orbit.id, orbitSelection.values, orbitDimensions);
  const orbitConfig = await prisma.configuration.create({
    data: {
      userId: b2bUser.id,
      productId: orbit.id,
      variantId: orbit.variants[0].id,
      materialId: mat['brushed-steel'].id,
      name: 'Orbit — Casa Atlântico lobby',
      selections: orbitSelection as unknown as Prisma.InputJsonValue,
      dimensions: orbitDimensions as Prisma.InputJsonValue,
      calculatedPrice: orbitPriced.breakdown.total,
      configurationVersion: 2,
    },
  });

  // ── Wishlist ───────────────────────────────────────────────────────────────
  const wishlist = await prisma.wishlist.create({ data: { userId: customer.id } });
  await prisma.wishlistItem.createMany({
    data: [
      { wishlistId: wishlist.id, productId: halo.id },
      { wishlistId: wishlist.id, productId: velo.id },
    ],
  });

  // ── B2B project + quotation ────────────────────────────────────────────────
  const project = await prisma.b2BProject.create({
    data: {
      businessAccountId: businessAccount.id,
      name: 'Casa Atlântico — Lobby',
      clientName: 'Atlântico Residences',
      status: 'ACTIVE',
      notes: 'Six-pendant cluster over the reception desk. Client prefers warm 2700K output and a quiet brass-free palette.',
      items: {
        create: [{ configurationId: orbitConfig.id, quantity: 6, note: 'Lobby cluster — 6 drops at staggered heights' }],
      },
    },
  });

  const discountRate = 0.15;
  const listUnit = orbitPriced.breakdown.total;
  const b2bUnit = Math.round(listUnit * (1 - discountRate) * 100) / 100;
  const quantity = 6;
  const quoteSubtotal = Math.round(listUnit * quantity * 100) / 100;
  const quoteTotal = Math.round(b2bUnit * quantity * 100) / 100;
  const quoteDiscount = Math.round((quoteSubtotal - quoteTotal) * 100) / 100;
  await prisma.b2BQuote.create({
    data: {
      quoteNumber: `AZ-Q-${year}-SEED01`,
      businessAccountId: businessAccount.id,
      projectId: project.id,
      title: 'Casa Atlântico — Lobby pendant cluster',
      status: 'DRAFT',
      subtotal: quoteSubtotal,
      discountRate,
      discountAmount: quoteDiscount,
      total: quoteTotal,
      currency: 'EUR',
      validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      notes: 'Lead time: 8–10 weeks from signed approval. Includes white-glove delivery to Lisbon and on-site commissioning by the studio.',
      items: [
        {
          configurationId: orbitConfig.id,
          productId: orbit.id,
          productName: 'Orbit N°02 Pendant',
          productSlug: 'orbit-n02-pendant',
          imageUrl: '/images/orbit-pendant.jpg',
          configurationSummary: orbitPriced.summary,
          configurationVersion: 2,
          listUnitPrice: listUnit,
          b2bUnitPrice: b2bUnit,
          quantity,
          lineTotal: quoteTotal,
        },
      ] as unknown as Prisma.InputJsonValue,
    },
  });

  // ── Order history for analytics + account demo ─────────────────────────────
  const order1 = await prisma.order.create({
    data: {
      orderNumber: `AZ-${year}-SEED01`,
      userId: customer.id,
      email: customer.email,
      status: 'DELIVERED',
      subtotal: 2450,
      discount: 0,
      shipping: 0,
      tax: 0,
      total: 2450,
      currency: 'EUR',
      shippingAddress: customerAddress as unknown as Prisma.InputJsonValue,
      billingAddress: customerAddress as unknown as Prisma.InputJsonValue,
      idempotencyKey: 'seed-order-velo-0001',
      trackingNumber: 'AZ-DEMO-8841',
      createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
      paidAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
      items: {
        create: [
          {
            productId: velo.id,
            variantId: veloVariant,
            productName: 'Velo Lounge Chair',
            productSlug: 'velo-lounge-chair',
            productImageUrl: '/images/velo-lounge-chair.jpg',
            sku: 'AZ-VELO-05',
            unitPrice: 2450,
            quantity: 1,
          },
        ],
      },
      payments: {
        create: [
          {
            provider: 'stripe',
            providerReference: 'seed_cs_velo_0001',
            providerPaymentIntent: 'seed_pi_velo_0001',
            status: 'PAID',
            amount: 2450,
            currency: 'EUR',
            idempotencyKey: 'seed-pay-velo-0001',
            metadata: { seeded: true } as Prisma.InputJsonValue,
          },
        ],
      },
    },
    include: { payments: true },
  });
  await prisma.paymentEvent.create({
    data: {
      paymentId: order1.payments[0].id,
      eventId: 'seed_evt_velo_0001',
      type: 'checkout.session.completed',
      payload: { seeded: true } as Prisma.InputJsonValue,
    },
  });

  const order2 = await prisma.order.create({
    data: {
      orderNumber: `AZ-${year}-SEED02`,
      userId: customer.id,
      email: customer.email,
      status: 'PROCESSING',
      subtotal: haloPriced.breakdown.total,
      discount: 0,
      shipping: 0,
      tax: 0,
      total: haloPriced.breakdown.total,
      currency: 'EUR',
      shippingAddress: customerAddress as unknown as Prisma.InputJsonValue,
      billingAddress: customerAddress as unknown as Prisma.InputJsonValue,
      idempotencyKey: 'seed-order-halo-0002',
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      paidAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      items: {
        create: [
          {
            productId: halo.id,
            variantId: halo.variants[0].id,
            configurationId: haloConfig.id,
            productName: halo.name,
            productSlug: halo.slug,
            productImageUrl: '/images/halo-floor-lamp.jpg',
            sku: 'AZ-HALO-01',
            unitPrice: haloPriced.breakdown.total,
            quantity: 1,
            configurationSummary: haloPriced.summary,
            configurationSnapshot: {
              selections: haloSelection,
              dimensions: haloDimensions,
              summary: haloPriced.summary,
              configurationVersion: 2,
            } as unknown as Prisma.InputJsonValue,
          },
        ],
      },
      payments: {
        create: [
          {
            provider: 'stripe',
            providerReference: 'seed_cs_halo_0002',
            providerPaymentIntent: 'seed_pi_halo_0002',
            status: 'PAID',
            amount: haloPriced.breakdown.total,
            currency: 'EUR',
            idempotencyKey: 'seed-pay-halo-0002',
            metadata: { seeded: true } as Prisma.InputJsonValue,
          },
        ],
      },
    },
    include: { payments: true },
  });
  await prisma.paymentEvent.create({
    data: {
      paymentId: order2.payments[0].id,
      eventId: 'seed_evt_halo_0002',
      type: 'checkout.session.completed',
      payload: { seeded: true } as Prisma.InputJsonValue,
    },
  });

  console.log('Seed complete.');
  console.log(`  Admin:    admin@atelierzero.studio / ${process.env.SEED_ADMIN_PASSWORD || 'Admin123!'}`);
  console.log(`  B2B:      studio@northlight.archi / ${process.env.SEED_B2B_PASSWORD || 'Studio123!'}`);
  console.log(`  Customer: client@atelierzero.studio / ${process.env.SEED_CUSTOMER_PASSWORD || 'Client123!'}`);
  console.log(`  Halo configuration total: €${haloPriced.breakdown.total}`);
  console.log(`  Orbit B2B quotation: list €${quoteSubtotal} → partner €${quoteTotal}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
