import type {
  ConfigurationDimensions,
  ConfigurationSelection,
  ConfiguratorOptionDto,
  DimensionPriceLine,
  DimensionRule,
  OptionPriceLine,
  PriceBreakdown,
  PricingInput,
} from '@atelier-zero/shared-types';

export interface PricedSelection {
  selection: ConfigurationSelection;
  dimensions: ConfigurationDimensions;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function defaultDimensions(rules: DimensionRule[]): ConfigurationDimensions {
  return Object.fromEntries(rules.map((rule) => [rule.key, rule.defaultValue]));
}

/**
 * Produce a complete, valid starting selection for a product.
 */
export function defaultSelection(options: PricingInput['options']): ConfigurationSelection {
  const values: Record<string, string | string[]> = {};
  for (const option of options) {
    const first = option.values[0];
    if (option.multiple) {
      values[option.key] = [];
    } else if (option.required && first) {
      values[option.key] = first.key;
    }
  }
  return { values, lightingPreset: 'studio' };
}

/** Normalise a selection into stable value keys per option. */
export function normaliseValues(
  options: PricingInput['options'],
  selection: ConfigurationSelection,
): Record<string, string[]> {
  const raw = selection.values ?? {};
  const result: Record<string, string[]> = {};
  for (const option of options) {
    const value = raw[option.key];
    if (value === null || value === undefined || value === '') {
      result[option.key] = [];
    } else if (Array.isArray(value)) {
      result[option.key] = value.filter((item): item is string => typeof item === 'string' && item.length > 0);
    } else if (typeof value === 'string') {
      result[option.key] = [value];
    } else {
      result[option.key] = [];
    }
  }
  return result;
}

/**
 * Authoritative pricing and compatibility engine.
 *
 * This pure function is shared by the NestJS API (the source of truth) and by
 * the web client for instant, optimistic feedback. The API always re-runs it
 * against database records before a configuration is priced, saved or ordered.
 */
export function calculateConfigurationPrice(
  product: PricingInput,
  selection: ConfigurationSelection,
  dimensions: ConfigurationDimensions = {},
  currency = 'EUR',
): PriceBreakdown {
  const errors: string[] = [];
  const optionLines: OptionPriceLine[] = [];
  const dimensionLines: DimensionPriceLine[] = [];
  const optionsByKey = new Map(product.options.map((option) => [option.key, option]));

  // Reject selections that reference options the product no longer has.
  for (const key of Object.keys(selection.values ?? {})) {
    if (!optionsByKey.has(key)) {
      errors.push(`Unknown option "${key}".`);
    }
  }

  const selectedValueIds = new Set<string>();
  const selectedByOption = new Map<string, Set<string>>();
  const normalised = normaliseValues(product.options, selection);

  for (const option of product.options) {
    const keys = normalised[option.key] ?? [];
    const valueByKey = new Map(option.values.map((value) => [value.key, value]));
    const uniqueKeys = Array.from(new Set(keys));
    if (uniqueKeys.length !== keys.length) {
      errors.push(`${option.label}: a value is selected more than once.`);
    }

    if (!option.multiple) {
      if (uniqueKeys.length > 1) {
        errors.push(`${option.label}: only one value can be selected.`);
      }
      if (option.required && uniqueKeys.length === 0) {
        errors.push(`${option.label} is required.`);
      }
    } else if (option.required && uniqueKeys.length === 0) {
      errors.push(`Select at least one ${option.label.toLowerCase()}.`);
    }

    const valueKeySet = new Set<string>();
    for (const valueKey of uniqueKeys) {
      const value = valueByKey.get(valueKey);
      if (!value) {
        errors.push(`${option.label}: "${valueKey}" is not an available option.`);
        continue;
      }
      valueKeySet.add(valueKey);
      selectedValueIds.add(value.id);
      optionLines.push({
        optionKey: option.key,
        optionLabel: option.label,
        valueId: value.id,
        valueKey: value.key,
        valueLabel: value.label,
        amount: roundMoney(value.priceModifier),
      });
    }
    selectedByOption.set(option.key, valueKeySet);
  }

  // Compatibility rules between configuration values.
  for (const rule of product.compatibilityRules ?? []) {
    const hasA = selectedValueIds.has(rule.valueAId);
    const hasB = selectedValueIds.has(rule.valueBId);
    if (rule.ruleType === 'FORBIDDEN' && hasA && hasB) {
      errors.push(rule.message || 'These options cannot be combined.');
    }
    if (rule.ruleType === 'REQUIRES' && hasA && !hasB) {
      errors.push(rule.message || 'This option requires another option.');
    }
  }

  // Dimensions — validated against min/max/step boundaries.
  for (const rule of product.dimensionRules ?? []) {
    const provided = dimensions[rule.key];
    const value = provided === undefined || provided === null ? rule.defaultValue : Number(provided);
    if (!Number.isFinite(value)) {
      errors.push(`${rule.label} must be a number.`);
      continue;
    }
    if (value < rule.min - 1e-9 || value > rule.max + 1e-9) {
      errors.push(`${rule.label} must be between ${rule.min} and ${rule.max} ${rule.unit}.`);
      continue;
    }
    if (rule.step > 0) {
      const stepsFromMin = (value - rule.min) / rule.step;
      if (Math.abs(stepsFromMin - Math.round(stepsFromMin)) > 1e-6) {
        errors.push(`${rule.label} must move in increments of ${rule.step} ${rule.unit}.`);
        continue;
      }
      const priceSteps = Math.round((value - rule.defaultValue) / rule.step);
      dimensionLines.push({
        key: rule.key,
        label: rule.label,
        value,
        unit: rule.unit,
        amount: roundMoney(priceSteps * rule.pricePerStep),
      });
    }
  }

  const basePrice = roundMoney(Number(product.basePrice) || 0);
  const optionsTotal = roundMoney(optionLines.reduce((sum, line) => sum + line.amount, 0));
  const dimensionsTotal = roundMoney(dimensionLines.reduce((sum, line) => sum + line.amount, 0));
  const subtotal = roundMoney(basePrice + optionsTotal + dimensionsTotal);

  return {
    currency,
    basePrice,
    optionLines,
    dimensionLines,
    subtotal,
    total: Math.max(0, subtotal),
    valid: errors.length === 0,
    errors: Array.from(new Set(errors)),
  };
}

/** A short human-readable summary for carts, orders and emails. */
export function describeSelection(
  options: Pick<ConfiguratorOptionDto, 'key' | 'label' | 'values'>[],
  selection: ConfigurationSelection,
  dimensions: ConfigurationDimensions,
): string {
  const parts: string[] = [];
  const normalised = normaliseValues(
    options.map((option) => ({ ...option, optionType: '', id: '', required: false, multiple: false })),
    selection,
  );
  for (const option of options) {
    const keys = normalised[option.key] ?? [];
    if (keys.length === 0) continue;
    const labels = keys
      .map((key) => option.values.find((value) => value.key === key)?.label)
      .filter((label): label is string => Boolean(label));
    if (labels.length) parts.push(labels.join(' + '));
  }
  for (const [key, value] of Object.entries(dimensions ?? {})) {
    parts.push(`${key} ${value}`);
  }
  return parts.join(' · ');
}
