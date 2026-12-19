// Selling by weight or volume: kg, g, litre, ml, metre... A product's "Unit" in Inventory decides how the Counter
// asks for quantity (0.25 kg) and how stock is shown. Pure functions.

const WEIGHED = /^(kg|kgs|kilo|kilos|kilogram|kilograms|g|gm|gms|gram|grams|l|ltr|litre|litres|liter|liters|ml|m|mtr|meter|meters|metre|metres|ft|feet|yard|yards|lb|lbs|oz)$/i

export function normalizeUnit(raw: unknown): string {
  const t = String(raw ?? '').trim().toLowerCase().replace(/\./g, '')
  if (!t) return ''
  if (/^(kg|kgs|kilo|kilos|kilogram|kilograms)$/.test(t)) return 'kg'
  if (/^(g|gm|gms|gram|grams)$/.test(t)) return 'g'
  if (/^(l|ltr|litre|litres|liter|liters)$/.test(t)) return 'L'
  if (/^(pc|pcs|piece|pieces|nos|no|unit|units|each)$/.test(t)) return 'pcs'
  if (/^(pack|packs|packet|packets|box|boxes)$/.test(t)) return 'pack'
  if (/^(dozen|doz)$/.test(t)) return 'dozen'
  return t.slice(0, 12)
}

/** True for units that are sold in fractions (0.5 kg), false for whole items (pcs, pack, dozen). */
export function isWeighed(unit: unknown): boolean {
  return WEIGHED.test(String(unit ?? '').trim().replace(/\./g, '')) || /^(kg|g|L)$/.test(normalizeUnit(unit))
}

/** Step of the + and - buttons: 0.25 for loose goods, 1 for items. */
export function stepFor(unit: unknown): number {
  return isWeighed(unit) ? 0.25 : 1
}

/** Quick quantity buttons shown for loose goods. */
export function presetsFor(unit: unknown): number[] {
  const u = normalizeUnit(unit)
  if (u === 'kg' || u === 'L') return [0.25, 0.5, 1, 2]
  if (u === 'g' || u === 'ml') return [100, 250, 500]
  return []
}

/** "0.5 kg", "2 pcs"; no unit means just the number. Rounds away float noise. */
export function formatQty(qty: number, unit: unknown): string {
  const q = Math.round(qty * 1000) / 1000
  const u = normalizeUnit(unit)
  return u && u !== 'pcs' ? `${q} ${u}` : String(q)
}
