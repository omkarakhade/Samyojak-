const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs, state, USER } = require('./helpers')
const { isWeighed, stepFor, presetsFor, formatQty, normalizeUnit } = loadTs('lib/units.ts')
const { SHOP_TEMPLATES, templateById } = loadTs('lib/shopTemplates.ts')
const { resolveOperations } = loadTs('lib/agentPlan.ts')
const { postProduction } = loadTs('lib/production.ts', { realStock: true })

const stored = (id, module, data) => ({ id, fields: { Module: module, 'Record Data': JSON.stringify(data) } })

test('units: loose goods are weighed, items are not', () => {
  for (const u of ['kg', 'Kilo', 'g', 'litre', 'L', 'ml']) assert.equal(isWeighed(u), true, u)
  for (const u of ['pcs', 'pack', 'dozen', '', undefined]) assert.equal(isWeighed(u), false, String(u))
  assert.equal(stepFor('kg'), 0.25)
  assert.equal(stepFor('pcs'), 1)
  assert.deepEqual(presetsFor('kg'), [0.25, 0.5, 1, 2])
  assert.deepEqual(presetsFor('pcs'), [])
  assert.equal(normalizeUnit('Kilograms'), 'kg')
  assert.equal(formatQty(0.5, 'kg'), '0.5 kg')
  assert.equal(formatQty(2, 'pcs'), '2')
  assert.equal(formatQty(0.30000000000000004, 'kg'), '0.3 kg')
})

test('shop templates: every row has exactly as many cells as headers, and the Counter columns exist', () => {
  assert.ok(SHOP_TEMPLATES.length >= 4)
  for (const t of SHOP_TEMPLATES) {
    for (const h of ['Item Name', 'SKU', 'Unit', 'Unit Price', 'Current Stock']) assert.ok(t.headers.includes(h), t.id + ' ' + h)
    for (const r of t.rows) assert.equal(r.length, t.headers.length, t.id + ' ' + r[0])
  }
  assert.equal(templateById('nope').id, 'general')
})

test('selling loose goods: 0.5 kg off the stock leaves clean numbers', async () => {
  const { deductStock } = loadTs('lib/stockSync.ts', { realStock: true })
  state.rows = [stored('recINV0000000001', 'Inventory', { 'Item Name': 'Rice', 'Current Stock': 10, Unit: 'kg' })]
  const r = await deductStock(USER, 'Rice x0.3 @60; Rice x0.1 @60')
  assert.equal(r.changes[0].after, 9.6)
})

test('production: rejected units use materials but add no stock', async () => {
  state.rows = [
    stored('recBOM0000000001', 'Bills of Materials', { Product: 'Bracket', Components: 'Steel sheet x2' }),
    stored('recINV0000000001', 'Inventory', { 'Item Name': 'Steel sheet', 'Current Stock': 100 }),
    stored('recINV0000000002', 'Inventory', { 'Item Name': 'Bracket', 'Current Stock': 0 }),
  ]
  const r = await postProduction(USER, { Product: 'Bracket' }, 8, 2)
  assert.equal(r.delta, 8)
  assert.equal(r.deltaRejected, 2)
  assert.match(r.notes.join(' '), /Materials used for 10 Bracket \(8 good, 2 rejected\)/)
  assert.match(r.notes.join(' '), /2 Bracket rejected/)
})

test('production: only rejects reported later posts only the new rejects', async () => {
  state.rows = [
    stored('recBOM0000000001', 'Bills of Materials', { Product: 'Bracket', Components: 'Steel sheet x2' }),
    stored('recINV0000000001', 'Inventory', { 'Item Name': 'Steel sheet', 'Current Stock': 100 }),
  ]
  const r = await postProduction(USER, { Product: 'Bracket', 'Stock Posted Qty': 8, 'Stock Posted Rejected': 2 }, 8, 5)
  assert.equal(r.delta, 0)
  assert.equal(r.deltaRejected, 3)
  assert.match(r.notes.join(' '), /Materials used for 3 Bracket/)
})

test('chat: "480 made, 20 rejected" saves both and logs a Quality Issue', async () => {
  state.rows = [stored('recJOB0000000001', 'Production Jobs', { 'Job No': 'J1', Product: 'Bracket', 'Quantity Planned': 500, Status: 'In Progress' })]
  const r = await resolveOperations(USER, [{ op: 'finish_job', find: 'bracket', made: 480, rejected: 20, done: true }])
  const up = r.actions.find(a => a.type === 'update')
  assert.equal(up.changes['Quantity Made'], 480)
  assert.equal(up.changes['Quantity Rejected'], 20)
  const q = r.actions.find(a => a.type === 'add' && a.module === 'Quality Issues')
  assert.equal(q.records[0]['Quantity Affected'], 20)
})

test('chat: "20 came out bad" alone does not mark the job finished', async () => {
  state.rows = [stored('recJOB0000000001', 'Production Jobs', { 'Job No': 'J1', Product: 'Bracket', 'Quantity Planned': 500, Status: 'In Progress' })]
  const r = await resolveOperations(USER, [{ op: 'finish_job', find: 'bracket', rejected: 20 }])
  const up = r.actions.find(a => a.type === 'update')
  assert.equal(up.changes['Status'], 'In Progress')
  assert.equal(up.changes['Quantity Rejected'], 20)
})
