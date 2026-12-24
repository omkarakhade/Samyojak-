const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs } = require('./helpers')
const { bomComponents, productCosts, canMake, materialNeeds } = loadTs('lib/productionPlan.ts')
const { computeInsight, pickInsightByKeywords } = loadTs('lib/insights.ts')
const { buildLedger, balances } = loadTs('lib/ledger.ts')
const { normalizeMethod } = loadTs('lib/paymentSplit.ts')

const row = (id, data) => ({ id, data })
const inv = [row('i1', { 'Item Name': 'Steel sheet', 'Current Stock': 100, 'Unit Price': 50 }), row('i2', { 'Item Name': 'Bolt', 'Current Stock': 30, 'Unit Price': 2 })]
const bom = [row('b1', { Product: 'Bracket', Components: 'Steel sheet x2; Bolt x8', 'Labour Cost': 20, 'Overhead Cost': 10, 'Wastage %': 10 })]

test('wastage % raises every part quantity; cost includes wastage, labour and overhead', () => {
  const c = bomComponents(bom[0].data)
  assert.equal(c[0].qty, 2.2)
  assert.equal(c[1].qty, 8.8)
  const cost = productCosts(bom, inv)[0]
  assert.equal(cost.material, 127.6)
  assert.equal(cost.overhead, 10)
  assert.equal(cost.total, 127.6 + 20 + 10)
})

test('without wastage nothing changes', () => {
  assert.equal(bomComponents({ Product: 'X', Components: 'Bolt x4' })[0].qty, 4)
})

test('can make: whole units from the scarcest part, named', () => {
  const r = canMake(bom, inv)[0]
  assert.equal(r.units, 3) // bolts: 30 / 8.8 = 3.4 ; sheets: 100/2.2 = 45
  assert.equal(r.limitedBy, 'Bolt')
})

test('can make is zero when a part is not in Inventory at all', () => {
  const r = canMake([row('b', { Product: 'Gadget', Components: 'Chip x1' })], inv)[0]
  assert.equal(r.units, 0)
  assert.deepEqual(r.missing, ['Chip'])
})

test('material needs count wastage too', () => {
  const plan = materialNeeds([row('j', { Product: 'Bracket', 'Quantity Planned': 10, 'Quantity Made': 0, Status: 'Open' })], bom, inv)
  assert.equal(plan.needs.find(n => n.name === 'Steel sheet').need, 22)
})

test('questions route to the new reports', () => {
  assert.equal(pickInsightByKeywords('how many brackets can i make'), 'can_make')
  assert.equal(pickInsightByKeywords('how much did zomato bring this month'), 'sales_by_channel')
})

test('sales by channel: this month, platform fee kept apart', () => {
  const month = new Date().toISOString().slice(0, 7)
  const invoices = [
    row('a', { 'Issue Date': month + '-02', Total: 500, 'Sales Channel': 'Zomato', 'Platform Fee': 100 }),
    row('b', { 'Issue Date': month + '-03', Total: 300, 'Sales Channel': 'Zomato', 'Platform Fee': 60 }),
    row('c', { 'Issue Date': month + '-03', Total: 200 }),
    row('d', { 'Issue Date': '2020-01-01', Total: 999, 'Sales Channel': 'Swiggy' }),
  ]
  const card = computeInsight('sales_by_channel', { Invoices: invoices })
  assert.equal(card.rows.length, 2)
  assert.equal(card.rows[0][0], 'Zomato')
  assert.equal(card.rows[0][1], '2')
})

test('platform fee is an expense and only the rest reaches cash', () => {
  const rows = [row('a', { 'Client Name': 'Ravi', Amount: 500, 'Tax Amount': 0, 'Issue Date': '2026-12-18', 'Payment Status': 'Paid', 'Platform Fee': 110 })]
  const list = balances(buildLedger({ Invoices: rows }))
  assert.equal(list.find(b => b.account === 'Cash and Bank').balance, 390)
  assert.equal(list.find(b => b.account === 'Platform Fees').balance, 110)
  assert.equal(list.find(b => b.account === 'Accounts Receivable').balance, 0)
})

test('zomato and swiggy are recognised as platform payments', () => {
  assert.equal(normalizeMethod('Zomato payout'), 'Platform')
})

test('items by channel: which dish sold on which app this month', () => {
  const month = new Date().toISOString().slice(0, 7)
  const invoices = [
    row('a', { 'Issue Date': month + '-02', 'Line Items': 'Paneer Tikka x2 @250; Naan x4 @40', 'Sales Channel': 'Zomato' }),
    row('b', { 'Issue Date': month + '-03', 'Line Items': 'Paneer Tikka x1 @250', 'Sales Channel': 'Swiggy' }),
    row('c', { 'Issue Date': month + '-03', 'Line Items': 'Paneer Tikka x1 @250' }),
    row('d', { 'Issue Date': '2020-01-01', 'Line Items': 'Old x1 @1', 'Sales Channel': 'Zomato' }),
  ]
  const card = computeInsight('items_by_channel', { Invoices: invoices })
  assert.equal(card.rows.length, 4)
  const z = card.rows.find(r => r[0] === 'Paneer Tikka' && r[1] === 'Zomato')
  assert.equal(z[2], '2')
  assert.ok(card.rows.some(r => r[1] === 'Swiggy') && card.rows.some(r => r[1] === 'Direct'))
  assert.equal(pickInsightByKeywords('which items sell most on zomato vs swiggy'), 'items_by_channel')
  assert.equal(pickInsightByKeywords('how much did zomato bring this month'), 'sales_by_channel')
})

test('profit by channel: app charges and cost of items come off what you keep', () => {
  const month = new Date().toISOString().slice(0, 7)
  const inventory = [row('i1', { 'Item Name': 'Paneer Tikka', 'Cost Price': 80, 'Unit Price': 250 })]
  const invoices = [
    row('a', { 'Issue Date': month + '-02', Total: 500, 'Line Items': 'Paneer Tikka x2 @250', 'Sales Channel': 'Zomato', 'Platform Fee': 125 }),
    row('b', { 'Issue Date': month + '-03', Total: 250, 'Line Items': 'Paneer Tikka x1 @250' }),
  ]
  const card = computeInsight('channel_profit', { Invoices: invoices, Inventory: inventory })
  const z = card.rows.find(r => r[0] === 'Zomato')
  assert.equal(z[4].replace(/[^0-9]/g, ''), '215') // 500 - 125 - 160
  assert.equal(z[5], '43%')
  assert.equal(pickInsightByKeywords('what is my real profit on zomato'), 'channel_profit')
  assert.equal(pickInsightByKeywords('which items sell most on zomato vs swiggy'), 'items_by_channel')
})
