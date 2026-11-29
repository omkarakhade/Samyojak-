const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs } = require('./helpers')
const { shouldNudgeFirstUse, firstUseNudgeText } = loadTs('lib/trialLogic.ts')
const DAY = 24 * 60 * 60 * 1000
const now = Date.UTC(2026, 10, 29)

test('nudges once, only after a day, only with no records', () => {
  assert.equal(shouldNudgeFirstUse(now - 2 * DAY, now, {}, 0), true)
  assert.equal(shouldNudgeFirstUse(now - 2 * DAY, now, {}, 3), false)
  assert.equal(shouldNudgeFirstUse(now - 0.5 * DAY, now, {}, 0), false)
  assert.equal(shouldNudgeFirstUse(now - 20 * DAY, now, {}, 0), false)
  assert.equal(shouldNudgeFirstUse(now - 2 * DAY, now, { nudge: 'x' }, 0), false)
  assert.equal(shouldNudgeFirstUse(NaN, now, null, 0), false)
})

test('nudge text asks nothing of the owner except trying one sentence', () => {
  const t = firstUseNudgeText()
  assert.ok(t.subject.length > 5 && t.body.includes('nothing is saved until you confirm'))
})
