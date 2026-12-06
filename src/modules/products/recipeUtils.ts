export interface RecipeQuantityItem {
  quantity: string | number;
  unit?: string;
}

/**
 * Normalizes an ingredient quantity into the finished product's base unit
 * (supports KG <-> GM and LITRE/LTR/L <-> ML).
 */
export function normalizeToBaseUnit(
  quantity: string | number,
  itemUnit: string | undefined,
  baseUnit: string
): number {
  const q = parseFloat(String(quantity)) || 0;
  const u = (itemUnit || baseUnit).trim().toUpperCase();
  const base = (baseUnit || 'KG').trim().toUpperCase();

  if (base === 'KG') {
    if (u === 'GRAM' || u === 'GM' || u === 'G') return q / 1000;
    return q;
  }
  if (base === 'GRAM' || base === 'GM' || base === 'G') {
    if (u === 'KG') return q * 1000;
    return q;
  }
  if (base === 'LITRE' || base === 'LTR' || base === 'L') {
    if (u === 'ML') return q / 1000;
    return q;
  }
  if (base === 'ML') {
    if (u === 'LITRE' || u === 'LTR' || u === 'L') return q * 1000;
    return q;
  }
  return q;
}

export function calculateRecipeTotal(items: RecipeQuantityItem[], baseUnit: string): number {
  let sum = 0;
  for (const item of items) {
    sum += normalizeToBaseUnit(item.quantity, item.unit, baseUnit);
  }
  return Math.round(sum * 10000) / 10000;
}
