import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUser, ADMIN_EMAIL } from '@/lib/serverAuth'
import { createSupabaseAdminClient } from '@/lib/supabaseAdmin'
import { MAX_TRIAL_ROWS, MAX_PAID_ROWS } from '@/lib/store'

export const maxDuration = 30

/** Admin only: is the database reachable, can it read and write, and is everything the app needs configured? */
export async function GET(req: NextRequest) {
  const me = await getAuthedUser(req)
  if (!me || me.email !== ADMIN_EMAIL) {
    return NextResponse.json({ error: 'Admin only.' }, { status: 403 })
  }

  const db = createSupabaseAdminClient()
  const out: Record<string, any> = { checkedAt: new Date().toISOString() }

  // Which settings exist (names only, never values)
  const names = [
    'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY',
    'GROQ_API_KEY', 'DODO_PAYMENTS_API_KEY', 'DODO_PAYMENTS_WEBHOOK_SECRET', 'DODO_ENV',
    'RESEND_API_KEY', 'TRIAL_EMAIL_FROM', 'CRON_SECRET', 'NEXT_PUBLIC_APP_URL',
  ]
  out.settings = Object.fromEntries(names.map(n => [n, !!process.env[n]]))

  // Read test
  const t0 = Date.now()
  const { count: recordCount, error: readErr } = await db.from('records').select('id', { count: 'exact', head: true })
  out.read = readErr ? { ok: false, error: readErr.message } : { ok: true, ms: Date.now() - t0, records: recordCount || 0, cap: MAX_TRIAL_ROWS, paidCap: MAX_PAID_ROWS }

  // Write, read back, delete (a throw-away row for the admin account)
  try {
    const ins = await db.from('records')
      .insert({ user_id: me.id, module: '_health', data: { ping: 'ok' }, meta: {}, source: 'health_check' })
      .select('id').single()
    if (ins.error) throw new Error(ins.error.message)
    const back = await db.from('records').select('id,data').eq('id', ins.data.id).maybeSingle()
    const del = await db.from('records').delete().eq('id', ins.data.id)
    out.write = { ok: !back.error && back.data?.data?.ping === 'ok' && !del.error, error: back.error?.message || del.error?.message }
  } catch (e: any) {
    out.write = { ok: false, error: e?.message || 'write failed' }
  }

  // Accounts by status, and what the daily job will do next
  const { data: subs, error: subErr } = await db
    .from('subscriptions')
    .select('subscription_status, payment_completed_at, trial_start_date, data_deleted_at')
  if (subErr) {
    out.accounts = { ok: false, error: subErr.message }
  } else {
    const by: Record<string, number> = {}
    let neverPaid = 0, paidEver = 0, dueForCleanup = 0
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000
    for (const s of subs || []) {
      by[s.subscription_status] = (by[s.subscription_status] || 0) + 1
      if (s.payment_completed_at) { paidEver++; continue }
      neverPaid++
      if (s.subscription_status !== 'active' && !s.data_deleted_at && new Date(s.trial_start_date).getTime() < cutoff) dueForCleanup++
    }
    out.accounts = { ok: true, byStatus: by, neverPaid, paidEver, dueForCleanup }
  }

  out.allOk = !!out.read?.ok && !!out.write?.ok && !!out.accounts?.ok &&
    ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'].every(k => out.settings[k])
  return NextResponse.json(out)
}
