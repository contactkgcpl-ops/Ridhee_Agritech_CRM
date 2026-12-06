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
