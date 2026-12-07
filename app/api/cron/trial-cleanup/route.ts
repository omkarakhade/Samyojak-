import { NextRequest, NextResponse } from 'next/server'
import { purgeExpiredTrials, sendTrialNotices, sendFirstUseNudges, sendRenewalReminders } from '@/lib/trialData'

export const maxDuration = 60

/**
 * Daily job (see vercel.json).
 * 1. send trial reminder emails (only if TRIAL_EMAIL_FROM is configured)
 * 2. nudge trial users who have added nothing yet
 * 2b. remind people whose paid plan lapsed (their data is never deleted)
 * 3. delete trial data 30 days after the trial started
 * Protected: Vercel sends "Authorization: Bearer <CRON_SECRET>". With no secret set, it refuses to run.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const notices = await sendTrialNotices()
  const nudges = await sendFirstUseNudges()
  const renewals = await sendRenewalReminders()
  const purged = await purgeExpiredTrials()

  return NextResponse.json({ ok: true, notices, nudges, renewals, purged })
}
