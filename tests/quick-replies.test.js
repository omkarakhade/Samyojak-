const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs } = require('./helpers')
const { askedForDetail, DONT_HAVE_IT } = loadTs('lib/quickReplies.ts')

test('offers the skip button only for a question that asks for a detail', () => {
  assert.equal(askedForDetail("What is Raj's phone number?"), true)
  assert.equal(askedForDetail('Which supplier did you buy from, and what is the bill number?'), true)
  assert.equal(askedForDetail('Saved. Anything else?'), false)
  assert.equal(askedForDetail("Raj's phone number is 123"), false)
  assert.equal(askedForDetail(''), false)
})

test('the skip text is one the declined check understands', () => {
  assert.match(DONT_HAVE_IT, /^(i\s*)?(don'?t|do not|dont)\s+(have|know)/i)
})
