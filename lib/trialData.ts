import { createSupabaseAdminClient } from '@/lib/supabaseAdmin'
import { DATA_KEEP_DAYS, nextJourneyEmail } from '@/lib/trialLogic'

/**
 * Trial data lifecycle. All data lives in Supabase (public.records), for trial and paid accounts alike.
 *  - Paid        : nothing to move, the data simply stays (and is never auto-deleted)
 *  - No payment  : notices on days 7, 12, 14, 25; data deleted on day 30 (purgeExpiredTrials)
 */

const DAY = 24 * 60 * 60 * 1000
const NOTICE_DAYS = [7, 12, 14, 25]

/** Delete trial data of people who never paid, 30 days after their trial started. */
export async function purgeExpiredTrials(): Promise<number> {
  const supabase = createSupabaseAdminClient()
  const cutoff = new Date(Date.now() - DATA_KEEP_DAYS * DAY).toISOString()
  const { data: subs } = await supabase
    .from('subscriptions')
    .select('user_id, email, notices_sent')
    .eq('data_store', 'supabase')
    .is('payment_completed_at', null) // anyone who has ever paid keeps their data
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

// ───────────── renewal reminders (people who paid before) ─────────────

function renewalText(step: 'r0' | 'r7' | 'r30') {
  const link = 'https://www.samyojak-erp.com/pricing'
  if (step === 'r0') {
    return {
      subject: 'Your Samyojak plan has ended. Your data is safe',
      body: 'Your plan has ended, but nothing has been deleted. Everything you added is kept exactly as it was. Renew whenever you are ready and carry on where you stopped. A weekly plan is there if money is tight this month.',
      link,
    }
  }
  if (step === 'r7') {
    return {
      subject: 'Your Samyojak data is waiting for you',
      body: 'A quick note that your records are still safe with us. Whenever you want to come back, choose a plan and everything is there. A weekly plan lets you pay week by week.',
      link,
    }
  }
  return {
    subject: 'Still here when you need us',
    body: 'Your Samyojak records are still safe and untouched. If things got busy or money is tight, a weekly plan is the easiest way back. Just pick a plan and carry on.',
    link,
  }
}

/**
 * People who paid at some point and whose plan has lapsed (a missed weekly payment, a cancellation).
 * They get up to three gentle reminders (on the day we notice, after 7 days, after 30 days).
 * Their data is never deleted. If they pay again, the cycle starts fresh at the next lapse.
 */
export async function sendRenewalReminders(): Promise<{ sent: number }> {
  const key = process.env.RESEND_API_KEY
  const from = process.env.TRIAL_EMAIL_FROM
  if (!key || !from) return { sent: 0 }

  const supabase = createSupabaseAdminClient()
  const { data: subs } = await supabase
    .from('subscriptions')
    .select('user_id, email, notices_sent, subscription_status, payment_completed_at')
    .eq('data_store', 'supabase')
    .not('payment_completed_at', 'is', null)
    .in('subscription_status', ['expired', 'cancelled'])
    .limit(500)

  let sent = 0
  for (const s of subs || []) {
    if (!s.email) continue
    let done: Record<string, string> = { ...((s as any).notices_sent || {}) }
    const paidAt = new Date(s.payment_completed_at as string).getTime()
    const seen = done.lapse_seen ? new Date(done.lapse_seen).getTime() : 0
    // a payment after the last lapse means this is a new lapse: start the reminders again
    if (seen && paidAt > seen) {
      for (const k of ['lapse_seen', 'r0', 'r7', 'r30']) delete done[k]
    }
    const now = Date.now()
    if (!done.lapse_seen) done.lapse_seen = new Date(now).toISOString()
    const days = Math.floor((now - new Date(done.lapse_seen).getTime()) / DAY)
    const due: ('r0' | 'r7' | 'r30') | null = !done.r0 ? 'r0' : days >= 30 && !done.r30 ? 'r30' : days >= 7 && !done.r7 && !done.r30 ? 'r7' : null

    if (due) {
      const t = renewalText(due)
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
        if (!res.ok) { console.error('renewal email failed:', res.status); continue }
        done[due] = new Date(now).toISOString()
        sent++
      } catch (e: any) {
        console.error('renewal email error:', e?.message)
        continue
      }
    }
    await supabase.from('subscriptions').update({ notices_sent: done }).eq('user_id', s.user_id)
  }
  return { sent }
}

// ───────────── reminder emails ─────────────

function noticeText(day: number, deleteOn: string, daysLeft: number) {
  const link = 'https://www.samyojak-erp.com/pricing'
  if (day < 14) {
    const left = Math.max(1, Math.min(14 - day, daysLeft))
    return {
      subject: `${left} ${left === 1 ? 'day' : 'days'} left in your Samyojak trial`,
      body: `Your free trial ends in ${left} ${left === 1 ? 'day' : 'days'}. Choose a plan any time and everything you have added stays right where it is. Short on budget? A weekly plan lets you pay week by week and keep your data.`,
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
    .is('payment_completed_at', null) // trial reminders are for people who have never paid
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
    .is('payment_completed_at', null)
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
