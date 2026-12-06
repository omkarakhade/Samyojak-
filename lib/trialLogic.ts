// Trial calculation and status logic for Samyojak
// Weekly plans: 7 paid days + 7 bonus days = 14 days before next payment required
// Monthly/Yearly plans: 14-day free trial before first payment

/** Trial data is kept this many days after the trial STARTS (14 days trial + 16 days grace). */
export const DATA_KEEP_DAYS = 30

export type PlanType = 'weekly' | 'monthly' | 'yearly'
export type PlanTier = 'starter' | 'basic' | 'business' | 'complete'
export type SubscriptionStatus = 'trial' | 'active' | 'expired' | 'cancelled'

export interface UserSubscriptionData {
  planType: PlanType
  planTier: PlanTier
  trialStartDate: string
  trialEndDate: string
  subscriptionStatus: SubscriptionStatus
  paymentCompletedAt: string | null
  lastPaymentId: string | null
  dodoSubscriptionId: string | null
}

export interface TrialStatus {
  isLocked: boolean
  daysRemaining: number
  hoursRemaining: number
  status: SubscriptionStatus
  message: string
  showBanner: boolean
}

export function calculateTrialEndDate(planType: PlanType, startDate: Date): Date {
  const end = new Date(startDate)
  // All plans get 14 days total before payment is required
  end.setDate(end.getDate() + 14)
  return end
}

export function createNewSubscription(planType: PlanType, planTier: PlanTier): UserSubscriptionData {
  const now = new Date()
  const trialEnd = calculateTrialEndDate(planType, now)

  return {
    planType,
    planTier,
    trialStartDate: now.toISOString(),
    trialEndDate: trialEnd.toISOString(),
    subscriptionStatus: 'trial',
    paymentCompletedAt: null,
    lastPaymentId: null,
    dodoSubscriptionId: null,
  }
}

export function getTrialStatus(sub: UserSubscriptionData | null | undefined): TrialStatus {
  if (!sub) {
    return {
      isLocked: true,
      daysRemaining: 0,
      hoursRemaining: 0,
      status: 'expired',
      message: 'No active plan found. Please choose a plan to continue.',
      showBanner: false,
    }
  }

  if (sub.subscriptionStatus === 'active') {
    return {
      isLocked: false,
      daysRemaining: 0,
      hoursRemaining: 0,
      status: 'active',
      message: 'Subscription active',
      showBanner: false,
    }
  }

  if (sub.subscriptionStatus === 'cancelled') {
    return {
      isLocked: true,
      daysRemaining: 0,
      hoursRemaining: 0,
      status: 'expired',
      message: 'Your subscription was cancelled. Resubscribe to continue.',
      showBanner: false,
    }
  }

  const now = new Date()
  const trialEnd = new Date(sub.trialEndDate)
  const msRemaining = trialEnd.getTime() - now.getTime()

  if (msRemaining <= 0) {
    const deleteOn = new Date(new Date(sub.trialStartDate).getTime() + DATA_KEEP_DAYS * 24 * 60 * 60 * 1000)
    const kept = deleteOn.getTime() > now.getTime()
    const dateText = deleteOn.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    return {
      isLocked: true,
      daysRemaining: 0,
      hoursRemaining: 0,
      status: 'expired',
      message: kept
        ? `Your free trial has ended. Your data is kept safe until ${dateText}. Choose a plan before then and everything is restored. On a tight budget? A weekly plan lets you keep going and pay week by week.`
        : 'Your free trial has ended and the trial data has been deleted. Choose a plan to start again.',
      showBanner: false,
    }
  }

  const daysRemaining = Math.ceil(msRemaining / (1000 * 60 * 60 * 24))
  const hoursRemaining = Math.ceil(msRemaining / (1000 * 60 * 60))
  const trialLabel = sub.planType === 'weekly' ? 'bonus period' : 'free trial'

  return {
    isLocked: false,
    daysRemaining,
    hoursRemaining,
    status: 'trial',
    message: daysRemaining > 1
      ? `${daysRemaining} days left in your ${trialLabel}`
      : `${hoursRemaining} hours left in your ${trialLabel}`,
    showBanner: true,
  }
}

export function formatPlanName(tier: PlanTier): string {
  const names: Record<PlanTier, string> = {
    starter: 'CRM Starter',
    basic: 'ERP Basic',
    business: 'Business',
    complete: 'Complete ERP',
  }
  return names[tier]
    }

/** A signup who added nothing: one personal-style nudge between 1 and 10 days after the trial started, never twice. */
export function shouldNudgeFirstUse(trialStartMs: number, nowMs: number, noticesSent: Record<string, string> | null | undefined, recordCount: number): boolean {
  if (!Number.isFinite(trialStartMs) || recordCount > 0) return false
  if (noticesSent && noticesSent.nudge) return false
  const days = (nowMs - trialStartMs) / (24 * 60 * 60 * 1000)
  return days >= 1 && days <= 10
}

export function firstUseNudgeText(): { subject: string; body: string } {
  return {
    subject: 'Your first record in Samyojak takes one sentence',
    body:
      'Hi, you signed up for Samyojak but have not added anything yet, so here is the quickest way to see it work.\n\n' +
      'Open the chat, tap one of the example sentences (or type something like "sold 10 items to Raj at 100 each, he paid"). ' +
      'You will see a preview, and nothing is saved until you confirm.\n\n' +
      'If you hit anything confusing, just reply to this email and we will help. Your 14-day free trial is running.',
  }
}


// ---- Email journeys (sent from the daily cron, at most one email per person per run) ----
// A: new registration -> welcome. B: inactive trial user -> nudge, then import help.
// C: active trial user -> first invoice, then reports. The trial-ending notices live in lib/trialData.ts.
export type JourneyKey = 'welcome' | 'nudge' | 'import_help' | 'first_invoice' | 'reports_tip'

export interface JourneyContext {
  trialStartMs: number
  nowMs: number
  noticesSent: Record<string, string> | null | undefined
  recordCount: number
  invoiceCount: number
}

const DAY_MS = 24 * 60 * 60 * 1000
const OPT_OUT = '\n\nDo not want these tips? Reply "stop" and we will not send any more.'

/** Picks the single next journey email for a trial user, or null. Each key is sent once, never twice. */
export function nextJourneyEmail(c: JourneyContext): { key: JourneyKey; subject: string; body: string } | null {
  if (!Number.isFinite(c.trialStartMs)) return null
  const done = c.noticesSent || {}
  const days = (c.nowMs - c.trialStartMs) / DAY_MS
  if (days < 0 || days > 12) return null
  // Never send two journey emails less than two days apart.
  const keys: JourneyKey[] = ['welcome', 'nudge', 'import_help', 'first_invoice', 'reports_tip']
  const lastSent = Math.max(0, ...keys.map(k => (done[k] ? new Date(done[k]).getTime() || 0 : 0)))
  if (lastSent && c.nowMs - lastSent < 2 * DAY_MS) return null

  if (!done.welcome && days < 3) {
    return {
      key: 'welcome',
      subject: 'Welcome to Samyojak: two ways to get started',
      body:
        'Hi, welcome to Samyojak. Your 14-day free trial is running.\n\n' +
        'There are two quick ways to see it work with your own business:\n' +
        '1. Bring your data: upload an Excel or CSV file, check the preview, and confirm.\n' +
        '2. Meet the assistant: type a sentence such as "sold 10 items to Raj at 100 each, he paid". You see a preview first and nothing is saved until you confirm.\n\n' +
        'If anything is unclear, reply to this email and we will help.' + OPT_OUT,
    }
  }
  if (c.recordCount === 0) {
    if (!done.nudge && days >= 1) {
      const t = firstUseNudgeText()
      return { key: 'nudge', subject: t.subject, body: t.body + OPT_OUT }
    }
    if (done.nudge && !done.import_help && days >= 4) {
      return {
        key: 'import_help',
        subject: 'Already keep your records in a spreadsheet?',
        body:
          'Hi, if your customers, stock or invoices already live in Excel or Google Sheets, you do not need to retype anything.\n\n' +
          'Open the import page, upload the file, and check the preview before anything is saved. Then ask the assistant a question such as "which customers have not paid?"\n\n' +
          'Stuck on a file? Reply with what it looks like and we will tell you how to import it.' + OPT_OUT,
      }
    }
    return null
  }
  if (c.invoiceCount === 0) {
    if (!done.first_invoice && days >= 3) {
      return {
        key: 'first_invoice',
        subject: 'Your data is in. Next: send your first invoice',
        body:
          'Hi, you have started adding data to Samyojak, which is the hard part.\n\n' +
          'The next step that usually matters most is a first invoice: open Invoices, pick a customer, add the items, and tax is worked out for your country. You can then share it with the customer.\n\n' +
          'Reply to this email if you want help setting it up.' + OPT_OUT,
      }
    }
    return null
  }
  if (!done.reports_tip && days >= 4) {
    return {
      key: 'reports_tip',
      subject: 'See how your business is doing in one screen',
      body:
        'Hi, you have created invoices in Samyojak, so your reports now have real numbers behind them.\n\n' +
        'Open Reports to see revenue, paid and unpaid invoices, and your leads in one place. You can also ask the assistant "what are my sales this month?" or "which customers have not paid?"\n\n' +
        'Your free trial is still running. If something is missing for your business, reply and tell us.' + OPT_OUT,
    }
  }
  return null
}
