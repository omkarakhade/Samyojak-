import { createSupabaseAdminClient } from '@/lib/supabaseAdmin'
import { airtableCreateRaw, forgetStoreKind, rowToRecord } from '@/lib/store'
import { DATA_KEEP_DAYS, nextJourneyEmail } from '@/lib/trialLogic'

/**
 * Trial data lifecycle.
 *  - Free trial  : data lives in Supabase (public.records)
 *  - Payment     : data is copied to Airtable, then removed from Supabase (migrateTrialData)
 *  - No payment  : notices on days 7, 12, 14, 25; data deleted on day 30 (purgeExpiredTrials)
 */

const DAY = 24 * 60 * 60 * 1000
const MOVE_CHUNK = 10 // rows per Airtable request; marked as moved right after each one
const MOVE_TO_AIRTABLE = false
const NOTICE_DAYS = [7, 12, 14, 25]

/** Only one mover per user at a time (webhook and daily job can overlap). */
async function claimLock(userId: string): Promise<boolean> {
  const supabase = createSupabaseAdminClient()
  const stale = new Date(Date.now() - 2 * 60 * 1000).toISOString()
  const { data } = await supabase
    .from('subscriptions')
    .update({ migration_lock: new Date().toISOString() })
    .eq('user_id', userId)
    .or(`migration_lock.is.null,migration_lock.lt.${stale}`)
    .select('id')
  return !!data && data.length > 0
}

async function releaseLock(userId: string) {
  await createSupabaseAdminClient().from('subscriptions').update({ migration_lock: null }).eq('user_id', userId)
}

export interface MoveResult {
  done: boolean
  moved: number
  skipped?: string
}

/**
 * Copy a paid user's trial data from Supabase to Airtable.
 * Safe to run again: rows already copied are marked, and the user keeps reading from
 * Supabase until the very last step flips subscriptions.data_store to 'airtable'.
 */
export async function migrateTrialData(userId: string, budgetMs = 40_000): Promise<MoveResult> {
  const supabase = createSupabaseAdminClient()
  const started = Date.now()

  const { data: sub } = await supabase
    .from('subscriptions')
    .select('data_store, subscription_status')
    .eq('user_id', userId)
    .maybeSingle()
  if (!sub) return { done: false, moved: 0, skipped: 'no subscription' }
  if (sub.data_store !== 'supabase') return { done: true, moved: 0, skipped: 'already on Airtable' }
  if (sub.subscription_status !== 'active') return { done: false, moved: 0, skipped: 'not paid' }
  // Paid accounts keep their data in Supabase (no record cap, nothing to move).
  if (!MOVE_TO_AIRTABLE) return { done: true, moved: 0, skipped: 'stays on Supabase' }

  if (!(await claimLock(userId))) return { done: false, moved: 0, skipped: 'another move is running' }

  let moved = 0
  try {
    while (Date.now() - started < budgetMs) {
      const { data: rows, error } = await supabase
        .from('records')
        .select('*')
        .eq('user_id', userId)
        .eq('moved', false)
        .order('created_at', { ascending: true })
        .limit(MOVE_CHUNK)
      if (error) throw new Error(error.message)

      if (!rows || rows.length === 0) {
        // Everything is in Airtable. Remove the Supabase copy and switch over.
        await supabase.from('records').delete().eq('user_id', userId)
        await supabase.from('subscriptions').update({ data_store: 'airtable' }).eq('user_id', userId)
        forgetStoreKind(userId)
        return { done: true, moved }
      }

      await airtableCreateRaw(rows.map(r => ({ fields: rowToRecord(r).fields })))
      await supabase.from('records').update({ moved: true }).in('id', rows.map((r: any) => r.id))
      moved += rows.length
    }
    return { done: false, moved }
  } catch (e: any) {
    console.error('migrateTrialData error:', userId, e?.message)
    return { done: false, moved, skipped: e?.full ? 'Airtable full' : 'error' }
  } finally {
    await releaseLock(userId)
  }
}

/** Delete trial data of people who never paid, 30 days after their trial started. */
export async function purgeExpiredTrials(): Promise<number> {
  const supabase = createSupabaseAdminClient()
  const cutoff = new Date(Date.now() - DATA_KEEP_DAYS * DAY).toISOString()
  const { data: subs } = await supabase
    .from('subscriptions')
    .select('user_id, email, notices_sent')
    .eq('data_store', 'supabase')
    .neq('subscription_status', 'active')
    .is('data_deleted_at', null)
    .lt('trial_start_date', cutoff)
    .limit(200)

  let purged = 0
  for (const s of subs || []) {
    // We promised a warning before deleting. If we have their email but the final warning never went out
    // (for example the email service is misconfigured), keep their data rather than delete it silently.
    const done: Record<string, string> = (s as any).notices_sent || {}
    if ((s as any).email && !done['d25']) {
      console.error('purge skipped, final warning not sent:', s.user_id)
      continue
    }
    const { error } = await supabase.from('records').delete().eq('user_id', s.user_id)
    if (error) {
      console.error('purge error:', s.user_id, error.message)
      continue
    }
    await supabase
      .from('subscriptions')
      .update({ data_deleted_at: new Date().toISOString(), subscription_status: 'expired' })
      .eq('user_id', s.user_id)
    purged++
  }
  return purged
}

// ───────────── reminder emails ─────────────

function noticeText(day: number, deleteOn: string, daysLeft: number) {
  const link = 'https://www.samyojak-erp.com/pricing'
  if (day < 14) {
    const left = Math.max(1, Math.min(14 - day, daysLeft))
    return {
      subject: `${left} ${left === 1 ? 'day' : 'days'} left in your Samyojak trial`,
      body: `Your free trial ends in ${left} ${left === 1 ? 'day' : 'days'}. Choose a plan any time and everything you have added moves with you automatically. Short on budget? A weekly plan lets you pay week by week and keep your data.`,
      link,
    }
  }
  if (day === 14) {
    return {
      subject: 'Your Samyojak trial has ended. Your data is safe',
      body: `Your free trial ended today. Your data is kept safe until ${deleteOn}. Choose a plan before then and everything is restored. Short on budget? A weekly plan lets you keep going.`,
      link,
    }
  }
  return {
    subject: `Your Samyojak data will be deleted on ${deleteOn}`,
    body: `Your trial data will be permanently deleted on ${deleteOn}. Choose a plan before then to keep it. Short on budget? A weekly plan is the easiest way to keep your data and your work going.`,
    link,
  }
}

/**
 * Send the next due reminder. Needs RESEND_API_KEY and TRIAL_EMAIL_FROM
 * (an address on a domain verified in Resend). Without them nothing is sent or marked.
 */
export async function sendTrialNotices(): Promise<{ sent: number; configured: boolean }> {
  const key = process.env.RESEND_API_KEY
  const from = process.env.TRIAL_EMAIL_FROM
  if (!key || !from) return { sent: 0, configured: false }

  const supabase = createSupabaseAdminClient()
  const { data: subs } = await supabase
    .from('subscriptions')
    .select('user_id, email, trial_start_date, notices_sent, subscription_status')
    .eq('data_store', 'supabase')
    .neq('subscription_status', 'active')
    .neq('subscription_status', 'cancelled')
    .is('data_deleted_at', null)
    .limit(500)

  let sent = 0
  for (const s of subs || []) {
    if (!s.email) continue
    const startMs = new Date(s.trial_start_date).getTime()
    const day = Math.floor((Date.now() - startMs) / DAY)
    const reached = NOTICE_DAYS.filter(d => day >= d)
    if (reached.length === 0) continue
    const latest = reached[reached.length - 1]
    const done: Record<string, string> = s.notices_sent || {}
    if (done[`d${latest}`]) continue

    const deleteOn = new Date(startMs + DATA_KEEP_DAYS * DAY).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'long', year: 'numeric',
    })
    const daysLeft = Math.ceil((startMs + 14 * DAY - Date.now()) / DAY)
    const t = noticeText(latest, deleteOn, daysLeft)
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to: [s.email],
          subject: t.subject,
          html: `<div style="font-family:sans-serif;max-width:520px"><p>${t.body}</p><p><a href="${t.link}">Choose a plan</a></p><p style="color:#64748B;font-size:12px">Samyojak</p></div>`,
        }),
      })
      if (!res.ok) {
        console.error('notice email failed:', res.status)
        continue
      }
      // mark this and every earlier reminder as handled, so nobody gets a pile of emails
      const next = { ...done }
      for (const d of reached) next[`d${d}`] = new Date().toISOString()
      await supabase.from('subscriptions').update({ notices_sent: next }).eq('user_id', s.user_id)
      sent++
    } catch (e: any) {
      console.error('notice email error:', e?.message)
    }
  }
  return { sent, configured: true }
}

/** One-time nudge to trial users who signed up but never added a record. Uses the same sender as the trial notices. */
export async function sendFirstUseNudges(): Promise<{ sent: number }> {
  const key = process.env.RESEND_API_KEY
  const from = process.env.TRIAL_EMAIL_FROM
  if (!key || !from) return { sent: 0 }

  const supabase = createSupabaseAdminClient()
  const { data: subs } = await supabase
    .from('subscriptions')
    .select('user_id, email, trial_start_date, notices_sent, subscription_status')
    .eq('data_store', 'supabase')
    .eq('subscription_status', 'trial')
    .is('data_deleted_at', null)
    .limit(200)

  let sent = 0
  for (const s of subs || []) {
    if (!s.email) continue
    const startMs = new Date(s.trial_start_date).getTime()
    const done: Record<string, string> = s.notices_sent || {}
    const { count } = await supabase.from('records').select('id', { count: 'exact', head: true }).eq('user_id', s.user_id)
    let invoices = 0
    if ((count || 0) > 0) {
      const inv = await supabase.from('records').select('id', { count: 'exact', head: true }).eq('user_id', s.user_id).eq('module', 'Invoices')
      invoices = inv.count || 0
    }
    const mail = nextJourneyEmail({ trialStartMs: startMs, nowMs: Date.now(), noticesSent: done, recordCount: count || 0, invoiceCount: invoices })
    if (!mail) continue
    try {
      const html = '<div style="font-family:sans-serif;max-width:520px">' +
        mail.body.split('\n\n').map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('') +
        '<p><a href="https://www.samyojak-erp.com/dashboard">Open Samyojak</a></p><p style="color:#64748B;font-size:12px">Samyojak</p></div>'
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [s.email], subject: mail.subject, html, text: mail.body }),
      })
      if (!res.ok) { console.error('journey email failed:', res.status); continue }
      await supabase.from('subscriptions').update({ notices_sent: { ...done, [mail.key]: new Date().toISOString() } }).eq('user_id', s.user_id)
      sent++
    } catch (e: any) {
      console.error('journey email error:', e?.message)
    }
  }
  return { sent }
}
