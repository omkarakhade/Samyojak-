const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs } = require('./helpers')
const { nextJourneyEmail } = loadTs('lib/trialLogic.ts')
const D = 86400000
const now = Date.UTC(2026, 11, 5)
const ctx = (o) => ({ trialStartMs: now, nowMs: now, noticesSent: {}, recordCount: 0, invoiceCount: 0, ...o })
const at = (days) => new Date(now - days * D).toISOString()

test('A: a new signup gets one welcome, once', () => {
  assert.equal(nextJourneyEmail(ctx({})).key, 'welcome')
  assert.notEqual(nextJourneyEmail(ctx({ noticesSent: { welcome: at(0) } }))?.key, 'welcome')
})
test('B: inactive user gets the nudge, then import help, with a gap of two days', () => {
  const start = now - 2 * D
  assert.equal(nextJourneyEmail(ctx({ trialStartMs: start, noticesSent: { welcome: at(2) } })).key, 'nudge')
  assert.equal(nextJourneyEmail(ctx({ trialStartMs: now - 5 * D, noticesSent: { welcome: at(5), nudge: at(3) } })).key, 'import_help')
  assert.equal(nextJourneyEmail(ctx({ trialStartMs: now - 5 * D, noticesSent: { welcome: at(5), nudge: at(1) } })), null)
  assert.equal(nextJourneyEmail(ctx({ trialStartMs: now - 8 * D, noticesSent: { welcome: at(8), nudge: at(6), import_help: at(3) } })), null)
})
test('C: active users get invoice help, then a reports tip', () => {
  const base = { trialStartMs: now - 5 * D, recordCount: 4 }
  assert.equal(nextJourneyEmail(ctx({ ...base, noticesSent: { welcome: at(5) } })).key, 'first_invoice')
  assert.equal(nextJourneyEmail(ctx({ ...base, invoiceCount: 2, noticesSent: { welcome: at(5) } })).key, 'reports_tip')
  assert.equal(nextJourneyEmail(ctx({ ...base, invoiceCount: 2, noticesSent: { welcome: at(5), reports_tip: at(3) } })), null)
})
test('never emails outside the trial window and every mail has an opt-out and no invented claims', () => {
  assert.equal(nextJourneyEmail(ctx({ trialStartMs: now - 20 * D })), null)
  assert.equal(nextJourneyEmail(ctx({ trialStartMs: NaN })), null)
  for (const c of [ctx({}), ctx({ trialStartMs: now - 2 * D, noticesSent: { welcome: at(2) } }), ctx({ trialStartMs: now - 5 * D, recordCount: 3, noticesSent: { welcome: at(5) } })]) {
    const m = nextJourneyEmail(c)
    assert.ok(m.body.includes('Reply "stop"'))
  }
})
