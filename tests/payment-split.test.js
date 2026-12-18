const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs, state, USER } = require('./helpers')
const { parseSplit, formatSplit, applyPayments, totalsByMethod, normalizeMethod } = loadTs('lib/paymentSplit.ts')
const { resolveOperations } = loadTs('lib/agentPlan.ts')
const { buildLedger, balances } = loadTs('lib/ledger.ts')

const stored = (id, module, data) => ({ id, fields: { Module: module, 'Record Data': JSON.stringify(data) } })

test('method names are understood: gpay, phonepe, debit card, neft, nagad', () => {
  assert.equal(normalizeMethod('GPay'), 'UPI')
  assert.equal(normalizeMethod('phonepe'), 'UPI')
  assert.equal(normalizeMethod('debit card'), 'Card')
  assert.equal(normalizeMethod('NEFT'), 'Bank Transfer')
  assert.equal(normalizeMethod('cash'), 'Cash')
})

test('split text reads in several spellings and adds the same method up', () => {
  assert.deepEqual(parseSplit('Cash 300; UPI 500'), [{ method: 'Cash', amount: 300 }, { method: 'UPI', amount: 500 }])
  assert.deepEqual(parseSplit('Cash: 300, 200 cash'.replace(',', ';')), [{ method: 'Cash', amount: 500 }])
  assert.deepEqual(parseSplit('500 by upi'), [{ method: 'UPI', amount: 500 }])
  assert.equal(formatSplit(parseSplit('cash 100;upi 50;cash 20')), 'Cash 120; UPI 50')
  assert.deepEqual(parseSplit(''), [])
})

test('part cash, part UPI covering the bill marks it Paid with the split kept', () => {
  const s = applyPayments(800, '', 0, [{ method: 'Cash', amount: 300 }, { method: 'UPI', amount: 500 }])
  assert.equal(s.settled, true)
  assert.equal(s.fields['Payment Status'], 'Paid')
  assert.equal(s.fields['Balance Due'], 0)
  assert.equal(s.fields['Payment Split'], 'Cash 300; UPI 500')
})

test('a payment short of the total stays Unpaid with the balance due; a second payment finishes it', () => {
  const a = applyPayments(1000, '', 0, [{ method: 'Cash', amount: 400 }])
  assert.equal(a.settled, false)
  assert.equal(a.fields['Payment Status'], 'Unpaid')
  assert.equal(a.fields['Balance Due'], 600)
  const b = applyPayments(1000, a.fields['Payment Split'], a.fields['Amount Received'], [{ method: 'UPI', amount: 600 }])
  assert.equal(b.settled, true)
  assert.equal(b.fields['Payment Split'], 'Cash 400; UPI 600')
})

test('extra cash handed over is change, not income', () => {
  const s = applyPayments(450, '', 0, [{ method: 'Cash', amount: 500 }])
  assert.equal(s.overpaid, 50)
  assert.equal(s.fields['Amount Received'], 450)
  assert.equal(s.fields['Payment Split'], 'Cash 450')
})

test('day-end totals per method, old paid invoices counted as Unspecified', () => {
  const t = totalsByMethod([
    { 'Payment Split': 'Cash 300; UPI 500', 'Payment Status': 'Paid' },
    { 'Payment Split': 'Cash 100', 'Payment Status': 'Unpaid' },
    { Total: 250, 'Payment Status': 'Paid' },
    { Total: 999, 'Payment Status': 'Unpaid' },
  ])
  const by = Object.fromEntries(t.map(x => [x.method, x.amount]))
  assert.deepEqual(by, { UPI: 500, Cash: 400, Unspecified: 250 })
})

test('chat: "Sharma paid 300 cash and 500 UPI" settles an 800 invoice with the split', async () => {
  state.rows = [stored('recINV0000000001', 'Invoices', { 'Client Name': 'Sharma', Amount: 800, 'Payment Status': 'Unpaid' })]
  const r = await resolveOperations(USER, [{ op: 'mark_paid', find: 'Sharma', payments: [{ method: 'cash', amount: 300 }, { method: 'gpay', amount: 500 }] }])
  const up = r.actions.find(a => a.type === 'update')
  assert.equal(up.changes['Payment Status'], 'Paid')
  assert.equal(up.changes['Payment Split'], 'Cash 300; UPI 500')
  assert.equal(up.kind, 'mark_paid')
})

test('chat: a smaller split payment keeps the invoice open with the balance', async () => {
  state.rows = [stored('recINV0000000001', 'Invoices', { 'Client Name': 'Sharma', Amount: 1000, Total: 1180, 'Payment Status': 'Unpaid' })]
  const r = await resolveOperations(USER, [{ op: 'mark_paid', find: 'Sharma', payments: [{ method: 'cash', amount: 500 }] }])
  const up = r.actions.find(a => a.type === 'update')
  assert.equal(up.changes['Payment Status'], 'Unpaid')
  assert.equal(up.changes['Balance Due'], 680)
  assert.equal(up.kind, 'edit')
})

test('books: a split invoice posts the received money to cash', () => {
  const rows = [{ id: 'a', data: { 'Client Name': 'X', Amount: 800, 'Tax Amount': 0, 'Issue Date': '2026-12-18', 'Payment Status': 'Paid', 'Payment Split': 'Cash 300; UPI 500' } }]
  const list = balances(buildLedger({ Invoices: rows }))
  assert.equal(list.find(b => b.account === 'Cash and Bank').balance, 800)
})
