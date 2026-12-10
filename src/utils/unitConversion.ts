/**
 * Converts a quantity from one measurement unit to a target base unit.
 * Supports weight (KG <-> GM/GRAM/G) and volume (LITRE/LTR/L <-> ML).
 */
export function normalizeQuantityUnit(
  quantity: number | string | { toString(): string },
  fromUnit: string | undefined | null,
  toUnit: string | undefined | null
): number {
  const q = Number(quantity) || 0;
  const from = (fromUnit || toUnit || 'KG').trim().toUpperCase();
  const to = (toUnit || fromUnit || 'KG').trim().toUpperCase();

  if (to === 'KG') {
    if (from === 'GRAM' || from === 'GM' || from === 'G') return q / 1000;
    return q;
  }
  if (to === 'GRAM' || to === 'GM' || to === 'G') {
    if (from === 'KG') return q * 1000;
    return q;
  }
  if (to === 'LITRE' || to === 'LTR' || to === 'L') {
    if (from === 'ML') return q / 1000;
    return q;
  }
  if (to === 'ML') {
    if (from === 'LITRE' || from === 'LTR' || from === 'L') return q * 1000;
    return q;
  }
  return q;
}

/**
 * Computes equivalent quantity in the product's base unit (e.g. KG) from an order line.
 * When a pack variant is selected (e.g. 10 packs of 0.200 KG), multiplies quantity * packWeight.
 */
export function computeBaseQuantity(params: {
  quantity: number | string | { toString(): string };
  unit?: string | null;
  baseUnit?: string | null;
  variantPackWeight?: number | string | { toString(): string } | null;
}): number {
  const qty = Number(params.quantity) || 0;
  const packWeight = Number(params.variantPackWeight || 0);
  if (packWeight > 0) {
    return Math.round(qty * packWeight * 10000) / 10000;
  }
  return Math.round(normalizeQuantityUnit(qty, params.unit, params.baseUnit) * 10000) / 10000;
}
