const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs } = require('./helpers')
const { mergeTranscript, nextLang, langShort } = loadTs('lib/voice.ts')

test('spoken words are added after what was typed, with one space', () => {
  assert.equal(mergeTranscript('Invoice Sharma ', '  2 laptops   at 50k '), 'Invoice Sharma 2 laptops at 50k')
  assert.equal(mergeTranscript('', 'new lead Neha'), 'new lead Neha')
  assert.equal(mergeTranscript('keep this', '   '), 'keep this')
})

test('language button cycles and wraps', () => {
  let c = 'en-IN'; const seen = new Set()
  for (let i = 0; i < 6; i++) { seen.add(c); c = nextLang(c) }
  assert.equal(seen.size, 5)
  assert.equal(c, 'hi-IN')
  assert.equal(langShort('mr-IN'), 'मरा')
  assert.equal(langShort('xx'), 'EN')
})
