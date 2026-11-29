/** When the assistant asks the owner for one missing detail, offer a one-tap "I don't have it" so nobody gets stuck. */
export function askedForDetail(text: string | undefined | null): boolean {
  const t = String(text || '').trim()
  if (!t || t.length > 600 || !/\?\s*$/.test(t)) return false
  return /\b(phone|mobile|whatsapp|contact number|bill no|bill number|invoice number|supplier|gst number|gstin|email|address)\b/i.test(t)
}

export const DONT_HAVE_IT = "I don't have it"
