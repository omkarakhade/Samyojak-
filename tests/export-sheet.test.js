const test = require('node:test')
const assert = require('node:assert/strict')
const zlib = require('node:zlib')
const { loadTs } = require('./helpers')
const {
  orderedColumns, recordsToTable, buildCsv, toCsv, buildXlsx, columnName, safeSheetName, exportFileName, crc32,
} = loadTs('lib/exportSheet.ts')

// Reads the files out of a zip (stored or deflated) so the test can look inside the workbook.
function unzip(buf) {
  const b = Buffer.from(buf)
  let eocd = -1
  for (let i = b.length - 22; i >= 0; i--) if (b.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  assert.ok(eocd >= 0, 'zip end record found')
  const count = b.readUInt16LE(eocd + 10)
  let p = b.readUInt32LE(eocd + 16)
  const files = {}
  for (let n = 0; n < count; n++) {
    assert.equal(b.readUInt32LE(p), 0x02014b50)
    const method = b.readUInt16LE(p + 10)
    const crc = b.readUInt32LE(p + 16)
    const csize = b.readUInt32LE(p + 20)
    const nameLen = b.readUInt16LE(p + 28)
    const extraLen = b.readUInt16LE(p + 30)
    const commentLen = b.readUInt16LE(p + 32)
    const local = b.readUInt32LE(p + 42)
    const name = b.slice(p + 46, p + 46 + nameLen).toString('utf8')
    const lnLen = b.readUInt16LE(local + 26)
    const leLen = b.readUInt16LE(local + 28)
    const raw = b.slice(local + 30 + lnLen + leLen, local + 30 + lnLen + leLen + csize)
    const data = method === 8 ? zlib.inflateRawSync(raw) : raw
    assert.equal(crc32(new Uint8Array(data)), crc, `crc of ${name}`)
    files[name] = data.toString('utf8')
    p += 46 + nameLen + extraLen + commentLen
  }
  return files
}

const records = [
  { data: { Name: 'Asha Traders', Phone: '09130558049', Amount: '1200.50', Qty: 0 } },
  { data: { Name: 'Mehta & Sons', City: 'Pune', Amount: 300, _hidden: 'x' } },
  { data: {} },
]

test('columns keep first-seen order across old and new records and skip internal ones', () => {
  assert.deepEqual(orderedColumns(records), ['Name', 'Phone', 'Amount', 'Qty', 'City'])
  assert.deepEqual(orderedColumns(records, ['City', 'Name']), ['City', 'Name', 'Phone', 'Amount', 'Qty'])
})

test('a zero stays a zero and empty cells stay empty', () => {
  const t = recordsToTable(records)
  assert.equal(t.headers.length, 5)
  assert.equal(t.rows[0][3], 0)
  assert.equal(t.rows[1][3], '')
  assert.deepEqual(t.rows[2], ['', '', '', '', ''])
})

test('csv starts with a byte-order mark, quotes commas, quotes and line breaks, and uses CRLF', () => {
  const csv = buildCsv({ headers: ['A', 'B'], rows: [['x, y', 'say "hi"'], ['line\nbreak', 5]] })
  assert.ok(csv.startsWith('﻿'))
  assert.ok(csv.includes('"x, y","say ""hi"""\r\n'))
  assert.ok(csv.includes('"line\nbreak",5\r\n'))
})

test('csv does not let a cell run as a formula, but leaves phone numbers and negatives alone', () => {
  const csv = buildCsv({ headers: ['A'], rows: [['=1+1'], ['@SUM(A1)'], ['+91 98765 43210'], ['-12.5'], ['-cmd']] })
  assert.ok(csv.includes("'=1+1"))
  assert.ok(csv.includes("'@SUM(A1)"))
  assert.ok(csv.includes('+91 98765 43210'))
  assert.ok(!csv.includes("'+91"))
  assert.ok(csv.includes('-12.5'))
  assert.ok(!csv.includes("'-12.5"))
  assert.ok(csv.includes("'-cmd"))
})

test('plain toCsv keeps imported data as it is (no formula guard, no byte-order mark)', () => {
  assert.equal(toCsv([['a', '=b'], [1, 2]]), 'a,=b\r\n1,2\r\n')
})

test('xlsx is a valid zip with the parts Excel needs', () => {
  const files = unzip(buildXlsx(recordsToTable(records), 'Invoices'))
  for (const name of ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml']) {
    assert.ok(files[name], `${name} present`)
  }
  assert.ok(files['xl/workbook.xml'].includes('name="Invoices"'))
})

test('xlsx has a bold header row, frozen, with filters, and rows in the right columns', () => {
  const sheet = unzip(buildXlsx(recordsToTable(records), 'Data'))['xl/worksheets/sheet1.xml']
  assert.ok(sheet.includes('state="frozen"'))
  assert.ok(sheet.includes('<autoFilter ref="A1:E4"/>'))
  assert.ok(sheet.includes('<c r="A1" s="1" t="inlineStr"><is><t xml:space="preserve">Name</t></is></c>'))
  assert.ok(sheet.includes('Mehta &amp; Sons'))
  assert.ok(sheet.includes('<c r="D2"><v>0</v></c>'), 'zero is a number, not blank')
})

test('numbers are numbers, but phone numbers and codes keep their leading zeros as text', () => {
  const sheet = unzip(buildXlsx(recordsToTable(records), 'Data'))['xl/worksheets/sheet1.xml']
  assert.ok(sheet.includes('<c r="C2"><v>1200.50</v></c>'), 'amount typed as text becomes a number')
  assert.ok(sheet.includes('<c r="C3"><v>300</v></c>'))
  assert.ok(sheet.includes('<is><t xml:space="preserve">09130558049</t></is>'), 'phone stays text with its leading zero')
})

test('xlsx escapes markup and drops control characters', () => {
  const sheet = unzip(buildXlsx({ headers: ['Note'], rows: [['<b>"hi" & \u0001bye</b>']] }, 'S'))['xl/worksheets/sheet1.xml']
  assert.ok(sheet.includes('&lt;b&gt;&quot;hi&quot; &amp; bye&lt;/b&gt;'))
  assert.ok(!sheet.includes('\u0001'))
})

test('an empty table still makes a valid workbook', () => {
  const sheet = unzip(buildXlsx({ headers: [], rows: [] }, 'Empty'))['xl/worksheets/sheet1.xml']
  assert.ok(sheet.includes('<sheetData></sheetData>'))
  assert.ok(!sheet.includes('autoFilter'))
})

test('column letters, sheet names and file names', () => {
  assert.equal(columnName(0), 'A')
  assert.equal(columnName(25), 'Z')
  assert.equal(columnName(26), 'AA')
  assert.equal(columnName(701), 'ZZ')
  assert.equal(columnName(702), 'AAA')
  assert.equal(safeSheetName('Invoices: 2026/27 [draft]'), 'Invoices 2026 27 draft')
  assert.equal(safeSheetName('   '), 'Sheet1')
  assert.equal(safeSheetName('x'.repeat(40)).length, 31)
  assert.equal(exportFileName('Invoices Report', 'xlsx', new Date('2026-12-06T10:00:00Z')), 'invoices-report-2026-12-06.xlsx')
})
