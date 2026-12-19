// Split payments: one invoice can be paid part in cash, part by UPI/online, part by card.
// Stored as one readable text field so it survives CSV import, the AI agent and the table view:
//   "Cash 300; UPI 500; Card 200"
// Pure functions (no storage, no network).

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer', 'Online', 'Cheque', 'Wallet', 'Platform'] as const

export interface PaymentPart {
  method: string
  amount: number
}

const money = (n: number) => Math.round(n * 100) / 100

function toNum(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0
  const n = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, ''))
  return Number.isFinite(n) ? n : 0
}

/** "gpay", "phonepe", "paytm", "upi" -> UPI; "debit card" -> Card; "neft"/"imps"/"rtgs" -> Bank Transfer; and so on. */
export function normalizeMethod(raw: unknown): string {
  const t = String(raw ?? '').toLowerCase().trim()
  if (!t) return 'Other'
  if (/zomato|swiggy|platform|aggregator|dunzo|ubereats|uber eats|doordash|deliveroo|just ?eat/.test(t)) return 'Platform'
  if (/cash|nagad|naqad|hand/.test(t)) return 'Cash'
  if (/upi|gpay|google ?pay|phone ?pe|paytm|bhim|qr/.test(t)) return 'UPI'
  if (/card|credit|debit|visa|master|rupay|pos|swipe/.test(t)) return 'Card'
  if (/neft|imps|rtgs|bank|transfer|wire|ach|sepa/.test(t)) return 'Bank Transfer'
  if (/cheque|check/.test(t)) return 'Cheque'
  if (/wallet/.test(t)) return 'Wallet'
  if (/online|net ?bank|internet/.test(t)) return 'Online'
  return t.replace(/[;:]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).slice(0, 20)
}

/** Reads "Cash 300; UPI 500" (also "Cash: 300, UPI: 500" and "300 cash"). Same method twice is added up. */
export function parseSplit(text: unknown): PaymentPart[] {
  if (typeof text !== 'string' || !text.trim()) return []
  const out: PaymentPart[] = []
  for (const raw of text.split(/[;\n|]+/)) {
    const part = raw.trim()
    if (!part) continue
    const a = part.match(/^(.*?)[\s:=-]*([\d,]+(?:\.\d+)?)\s*$/)
    const b = part.match(/^([\d,]+(?:\.\d+)?)\s*(?:in|by|via|through)?\s*(.+)$/i)
    let method = ''
    let amount = 0
    if (a && a[1].trim()) { method = a[1]; amount = toNum(a[2]) }
    else if (b) { method = b[2]; amount = toNum(b[1]) }
    else continue
    if (!(amount > 0)) continue
    out.push({ method: normalizeMethod(method), amount: money(amount) })
  }
  return mergeParts(out)
}

export function mergeParts(parts: PaymentPart[]): PaymentPart[] {
  const map = new Map<string, number>()
  for (const p of parts) {
    if (!(p.amount > 0)) continue
    const m = normalizeMethod(p.method)
    map.set(m, money((map.get(m) || 0) + p.amount))
  }
  return Array.from(map, ([method, amount]) => ({ method, amount }))
}

export function formatSplit(parts: PaymentPart[]): string {
  return mergeParts(parts).map(p => `${p.method} ${money(p.amount)}`).join('; ')
}

export function splitTotal(parts: PaymentPart[]): number {
  return money(parts.reduce((s, p) => s + (p.amount > 0 ? p.amount : 0), 0))
}

export interface PaymentState {
  /** Fields to write on the invoice. */
  fields: Record<string, string | number>
  received: number
  balance: number
  /** True when the full amount is now covered. */
  settled: boolean
  /** Money offered beyond the invoice total (change to give back). */
  overpaid: number
}

/**
 * Adds new payments to what an invoice already received and works out the invoice fields.
 * total = what the customer owes (with tax). A part payment keeps the invoice Unpaid with a Balance Due,
 * the same convention the rest of the app uses.
 */
export function applyPayments(total: number, existingSplit: unknown, existingReceived: unknown, add: PaymentPart[]): PaymentState {
  const before = parseSplit(existingSplit)
  const already = Math.max(toNum(existingReceived), splitTotal(before))
  const addTotal = splitTotal(add)
  let received = money(already + addTotal)
  const overpaid = total > 0 && received > total ? money(received - total) : 0

  // If cash was over-tendered, the change is not income: take it off the cash part so the split adds up to the total.
  let merged = mergeParts([...before, ...add])
  if (overpaid > 0) {
    let excess = overpaid
    merged = merged.map(p => {
      if (p.method === 'Cash' && excess > 0) {
        const cut = Math.min(p.amount, excess)
        excess = money(excess - cut)
        return { method: p.method, amount: money(p.amount - cut) }
      }
      return p
    }).filter(p => p.amount > 0)
    received = total
  }

  const balance = total > 0 ? money(Math.max(total - received, 0)) : 0
  const settled = total > 0 && balance <= 0.004
  const fields: Record<string, string | number> = {
    'Payment Split': formatSplit(merged),
    'Amount Received': received,
    'Balance Due': settled ? 0 : balance,
    'Payment Status': settled ? 'Paid' : 'Unpaid',
  }
  if (settled) fields['Paid Date'] = new Date().toISOString().split('T')[0]
  return { fields, received, balance, settled, overpaid }
}

/** Totals per method across many invoices (day-end closing). */
export function totalsByMethod(rows: Record<string, any>[]): { method: string; amount: number }[] {
  const all: PaymentPart[] = []
  for (const d of rows) {
    const split = parseSplit(d['Payment Split'])
    if (split.length) {
      all.push(...split)
    } else if (/^paid$/i.test(String(d['Payment Status'] ?? '')) ) {
      // Older invoices have no split: count the whole amount under the method the owner wrote, or "Unspecified".
      const amt = toNum(d['Total']) || toNum(d['Amount'])
      const m = String(d['Payment Method'] ?? '').trim()
      if (amt > 0) all.push({ method: m ? normalizeMethod(m) : 'Unspecified', amount: amt })
    }
  }
  return mergeParts(all).sort((a, b) => b.amount - a.amount)
}

/** The spoken form for chat answers: "Cash 300, UPI 500". */
export function describeSplit(parts: PaymentPart[]): string {
  return mergeParts(parts).map(p => `${p.method} ${money(p.amount)}`).join(', ')
}
