const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs } = require('./helpers')
const { enqueueSale, loadQueue, syncQueue } = loadTs('lib/offlineQueue.ts')

const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v } } }

test('sales taken offline are kept, in order, with their ref', () => {
  const s = mem()
  enqueueSale(s, 'C1', { 'Client Name': 'A' })
  enqueueSale(s, 'C2', { 'Client Name': 'B' })
  const q = loadQueue(s)
  assert.equal(q.length, 2)
  assert.equal(q[0].record['Offline Ref'], 'C1')
})

test('the same ref is never queued twice', () => {
  const s = mem()
  enqueueSale(s, 'C1', { a: '1' }); enqueueSale(s, 'C1', { a: '2' })
  assert.equal(loadQueue(s).length, 1)
})

test('sync sends oldest first, removes only accepted sales and stops on network failure', async () => {
  const s = mem()
  enqueueSale(s, 'C1', {}); enqueueSale(s, 'C2', {}); enqueueSale(s, 'C3', {})
  const seen = []
  const r = await syncQueue(s, async sale => { seen.push(sale.ref); return sale.ref === 'C2' ? 'network' : 'ok' })
  assert.deepEqual(seen, ['C1', 'C2'])
  assert.equal(r.sent, 1)
  assert.deepEqual(loadQueue(s).map(x => x.ref), ['C2', 'C3'])
  const r2 = await syncQueue(s, async () => 'ok')
  assert.equal(r2.sent, 2); assert.equal(r2.left, 0)
})

test('a refused sale is dropped from retry and counted', async () => {
  const s = mem()
  enqueueSale(s, 'C1', {})
  const r = await syncQueue(s, async () => 'rejected')
  assert.equal(r.rejected, 1); assert.equal(r.left, 0)
})

test('broken saved data does not crash', () => {
  const s = { getItem: () => '{not json', setItem() {} }
  assert.deepEqual(loadQueue(s), [])
})
