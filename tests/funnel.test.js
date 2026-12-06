const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs } = require('./helpers')
const { funnelStage, funnelCounts } = loadTs('lib/funnel.ts')

test('stage follows the furthest thing a person has done', () => {
  assert.equal(funnelStage({}), 'signed_up')
  assert.equal(funnelStage({ records: 3 }), 'added_data')
  assert.equal(funnelStage({ records: 3, invoices: 1 }), 'made_invoice')
  assert.equal(funnelStage({ records: 3, invoices: 1, subscription_status: 'active' }), 'paying')
  assert.equal(funnelStage({ subscription_status: 'trial' }), 'signed_up')
})

test('counts are cumulative and leave the owner out', () => {
  const c = funnelCounts([
    { is_admin: true, records: 27, invoices: 7 },
    {}, {}, { records: 2 }, { records: 5, invoices: 2 }, { records: 5, invoices: 2, subscription_status: 'active' },
  ])
  assert.deepEqual(c, { signed_up: 5, added_data: 3, made_invoice: 2, paying: 1 })
})

const { funnelInsights, biggestDropOff } = loadTs('lib/funnel.ts')
test('insights count stuck, active and ending-soon people, owner excluded', () => {
  const now = Date.UTC(2026, 11, 5)
  const D = 86400000
  const iso = (ms) => new Date(ms).toISOString()
  const r = funnelInsights([
    { is_admin: true, records: 9, created_at: iso(now - 50 * D) },
    { records: 0, created_at: iso(now - 3 * D), trial_end_date: iso(now + 2 * D), subscription_status: 'trial' },
    { records: 4, created_at: iso(now - 5 * D), last_activity: iso(now - D), trial_end_date: iso(now + 9 * D), subscription_status: 'trial' },
    { records: 1, created_at: iso(now - 30 * D), trial_end_date: iso(now - 16 * D), subscription_status: 'trial' },
    { records: 2, created_at: iso(now - 30 * D), subscription_status: 'active', last_activity: iso(now - 2 * D) },
  ], now)
  assert.deepEqual(r, { stuckNoData: 1, activeWeek: 2, trialEndingSoon: 1, expiredUnpaid: 1, trialing: 2 })
})
test('biggest drop-off names the step with the most people lost', () => {
  assert.match(biggestDropOff({ signed_up: 10, added_data: 3, made_invoice: 2, paying: 1 }), /signed up.*added data.*7 of 10/)
  assert.equal(biggestDropOff({ signed_up: 0, added_data: 0, made_invoice: 0, paying: 0 }), 'No signups yet.')
})
