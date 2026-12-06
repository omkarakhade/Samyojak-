// The path from signup to paying, worked out from data we already keep (no tracking script needed).
// signed up -> added data (any record) -> made an invoice -> paying (active subscription).

export type FunnelStage = 'signed_up' | 'added_data' | 'made_invoice' | 'paying'

export const FUNNEL_STAGES: { id: FunnelStage; label: string }[] = [
  { id: 'signed_up', label: 'Signed up' },
  { id: 'added_data', label: 'Added data' },
  { id: 'made_invoice', label: 'Made an invoice' },
  { id: 'paying', label: 'Paying' },
]

export interface FunnelUser {
  records?: number
  invoices?: number
  subscription_status?: string | null
  is_admin?: boolean
}

export function funnelStage(u: FunnelUser): FunnelStage {
  if (u.subscription_status === 'active') return 'paying'
  if ((u.invoices || 0) > 0) return 'made_invoice'
  if ((u.records || 0) > 0) return 'added_data'
  return 'signed_up'
}

const ORDER: FunnelStage[] = ['signed_up', 'added_data', 'made_invoice', 'paying']

/** How many users reached AT LEAST each stage (the owner's own account is left out). */
export function funnelCounts(users: FunnelUser[]): Record<FunnelStage, number> {
  const out: Record<FunnelStage, number> = { signed_up: 0, added_data: 0, made_invoice: 0, paying: 0 }
  for (const u of users) {
    if (u.is_admin) continue
    const reached = ORDER.indexOf(funnelStage(u))
    for (let i = 0; i <= reached; i++) out[ORDER[i]]++
  }
  return out
}

export interface InsightUser extends FunnelUser {
  created_at?: string | null
  last_activity?: string | null
  trial_end_date?: string | null
}

/** Plain-language numbers for the owner: who is stuck, who is active, who is about to run out. Owner account excluded. */
export function funnelInsights(users: InsightUser[], nowMs: number) {
  const DAY = 24 * 60 * 60 * 1000
  let stuckNoData = 0, activeWeek = 0, trialEndingSoon = 0, expiredUnpaid = 0, trialing = 0
  for (const u of users) {
    if (u.is_admin) continue
    const created = u.created_at ? new Date(u.created_at).getTime() : NaN
    const last = u.last_activity ? new Date(u.last_activity).getTime() : NaN
    if (Number.isFinite(last) && nowMs - last <= 7 * DAY) activeWeek++
    if (u.subscription_status === 'active') continue
    if ((u.records || 0) === 0 && Number.isFinite(created) && nowMs - created >= DAY) stuckNoData++
    const end = u.trial_end_date ? new Date(u.trial_end_date).getTime() : NaN
    if (Number.isFinite(end)) {
      if (end < nowMs) expiredUnpaid++
      else { trialing++; if (end - nowMs <= 3 * DAY) trialEndingSoon++ }
    }
  }
  return { stuckNoData, activeWeek, trialEndingSoon, expiredUnpaid, trialing }
}

/** The one sentence the owner needs: where the biggest share of people stop. */
export function biggestDropOff(counts: Record<FunnelStage, number>): string {
  let worst: { from: FunnelStage; to: FunnelStage; lost: number } | null = null
  for (let i = 1; i < ORDER.length; i++) {
    const lost = counts[ORDER[i - 1]] - counts[ORDER[i]]
    if (lost > 0 && (!worst || lost > worst.lost)) worst = { from: ORDER[i - 1], to: ORDER[i], lost }
  }
  if (!worst) return counts.signed_up === 0 ? 'No signups yet.' : 'Nobody has dropped between steps yet.'
  const label = (id: FunnelStage) => FUNNEL_STAGES.find(s => s.id === id)!.label.toLowerCase()
  return `Most people stop between "${label(worst.from)}" and "${label(worst.to)}" (${worst.lost} of ${counts[worst.from]}).`
}
