import { describe, expect, it } from 'vitest';
import {
  calculateConfigurationPrice,
  configurationSelectionsSchema,
  defaultDimensions,
  defaultSelection,
  roundMoney,
} from '../src/index';
import type { PricingInput } from '@atelier-zero/shared-types';

const product: PricingInput = {
  basePrice: 1480,
  options: [
    {
      id: 'opt-body',
      key: 'body',
      label: 'Body material',
      optionType: 'MATERIAL',
      required: true,
      multiple: false,
      values: [
        { id: 'val-aluminium', key: 'aluminium', label: 'Aluminium', priceModifier: 0 } as never,
        { id: 'val-steel', key: 'brushed-steel', label: 'Brushed Steel', priceModifier: 80 } as never,
      ],
    },
    {
      id: 'opt-finish',
      key: 'finish',
      label: 'Surface finish',
      optionType: 'FINISH',
      required: true,
      multiple: false,
      values: [
        { id: 'val-matte', key: 'matte-black', label: 'Matte Black', priceModifier: 0 } as never,
        { id: 'val-chrome', key: 'chrome', label: 'Chrome', priceModifier: 45 } as never,
      ],
    },
    {
      id: 'opt-base',
      key: 'base',
      label: 'Base',
      optionType: 'BASE',
      required: true,
      multiple: false,
      values: [
        { id: 'val-wood', key: 'premium-wood', label: 'Premium Wood', priceModifier: 120 } as never,
        { id: 'val-iron', key: 'cast-iron', label: 'Cast Iron', priceModifier: 90 } as never,
      ],
    },
    {
      id: 'opt-components',
      key: 'components',
      label: 'Components',
      optionType: 'COMPONENT',
      required: false,
      multiple: true,
      values: [
        { id: 'val-diffuser', key: 'diffuser', label: 'Diffuser', priceModifier: 60 } as never,
        { id: 'val-uplight', key: 'uplight', label: 'Uplight', priceModifier: 90 } as never,
      ],
    },
  ],
  dimensionRules: [
    { key: 'height', label: 'Height', min: 110, max: 200, step: 10, defaultValue: 150, unit: 'cm', pricePerStep: 45 },
  ],
  compatibilityRules: [
    {
      valueAId: 'val-steel',
      valueBId: 'val-chrome',
      ruleType: 'FORBIDDEN',
      message: 'Chrome finish requires an aluminium body.',
    },
  ],
};

describe('calculateConfigurationPrice', () => {
  it('prices the reference table: Aluminium 0 + Matte Black 0 + Premium Wood 120', () => {
    const breakdown = calculateConfigurationPrice(
      product,
      { values: { body: 'aluminium', finish: 'matte-black', base: 'premium-wood', components: [] } },
      { height: 150 },
    );
    expect(breakdown.valid).toBe(true);
    expect(breakdown.basePrice).toBe(1480);
    expect(breakdown.optionLines.reduce((sum, line) => sum + line.amount, 0)).toBe(120);
    expect(breakdown.total).toBe(1600);
  });

  it('adds modifiers for material, finish, base, components and dimensions', () => {
    const breakdown = calculateConfigurationPrice(
      product,
      {
        values: {
          body: 'aluminium',
          finish: 'chrome',
          base: 'premium-wood',
          components: ['diffuser', 'uplight'],
        },
      },
      { height: 180 },
    );
    // 1480 + 0 + 45 + 120 + 60 + 90 + (3 steps * 45)
    expect(breakdown.valid).toBe(true);
    expect(breakdown.total).toBe(1930);
    expect(breakdown.optionLines).toHaveLength(5);
    expect(breakdown.dimensionLines[0].amount).toBe(135);
  });

  it('rejects incompatible option combinations', () => {
    const breakdown = calculateConfigurationPrice(
      product,
      { values: { body: 'brushed-steel', finish: 'chrome', base: 'premium-wood', components: [] } },
      { height: 150 },
    );
    expect(breakdown.valid).toBe(false);
    expect(breakdown.errors).toContain('Chrome finish requires an aluminium body.');
  });

  it('rejects dimensions outside the min/max boundaries and off the step grid', () => {
    const tooTall = calculateConfigurationPrice(
      product,
      { values: { body: 'aluminium', finish: 'matte-black', base: 'premium-wood' } },
      { height: 240 },
    );
    expect(tooTall.valid).toBe(false);
    expect(tooTall.errors[0]).toMatch(/between 110 and 200/);

    const offGrid = calculateConfigurationPrice(
      product,
      { values: { body: 'aluminium', finish: 'matte-black', base: 'premium-wood' } },
      { height: 155 },
    );
    expect(offGrid.valid).toBe(false);
    expect(offGrid.errors[0]).toMatch(/increments of 10/);
  });

  it('reports missing required options and unknown options', () => {
    const breakdown = calculateConfigurationPrice(product, { values: { body: 'unobtainium', mystery: 'x' } }, {});
    expect(breakdown.valid).toBe(false);
    expect(breakdown.errors.join(' ')).toContain('Body material: "unobtainium" is not an available option.');
    expect(breakdown.errors.join(' ')).toContain('Unknown option "mystery".');
    expect(breakdown.errors.join(' ')).toContain('Base is required.');
  });

  it('builds a valid default selection and defaults dimensions', () => {
    const selection = defaultSelection(product.options);
    expect(selection.values.body).toBe('aluminium');
    expect(selection.values.components).toEqual([]);
    const dims = defaultDimensions(product.dimensionRules);
    const breakdown = calculateConfigurationPrice(product, selection, dims);
    expect(breakdown.valid).toBe(true);
    expect(breakdown.total).toBe(1600);
  });

  it('rounds money to two decimals', () => {
    expect(roundMoney(10.005)).toBe(10.01);
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
  });
});

describe('configurationSelectionsSchema', () => {
  it('accepts single, multi and null selections', () => {
    const parsed = configurationSelectionsSchema.safeParse({
      values: { body: 'aluminium', components: ['diffuser'], optional: null },
      lightingPreset: 'warm',
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects unknown lighting presets', () => {
    const parsed = configurationSelectionsSchema.safeParse({ values: {}, lightingPreset: 'neon' });
    expect(parsed.success).toBe(false);
  });
});
