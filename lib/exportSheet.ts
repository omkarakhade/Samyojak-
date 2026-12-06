/**
 * One way to get a table out of the app (and Excel files into it).
 *
 * Every module's Export button builds the same table (a header row, then one row per record) and
 * writes it either as a real Excel file (.xlsx) or as a clean CSV. No outside packages are needed,
 * so it works the same in every screen and in the browser on a phone.
 *
 * Old (imported) records and new records live in the same kind of row, so one export gives them the
 * same columns, in the order they were first seen.
 */

export type Cell = string | number | boolean | null | undefined | object

export interface SheetTable {
  headers: string[]
  rows: (string | number)[][]
}

// ───────────── turning records into a table ─────────────

/** Column names across all records, in the order they first appear. Names that start with _ are internal and left out. */
export function orderedColumns(records: { data?: Record<string, any> }[], preferred: string[] = []): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  const add = (k: unknown) => {
    if (typeof k !== 'string' || !k || k.startsWith('_') || seen.has(k)) return
    seen.add(k)
    out.push(k)
  }
  preferred.forEach(add)
  for (const r of records) Object.keys(r?.data || {}).forEach(add)
  return out
}

/** What one cell shows as text. Zero stays 0, empty stays empty, dates become YYYY-MM-DD. */
export function cellText(v: Cell): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'string') return v
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : ''
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : v.toISOString().slice(0, 10)
  try {
    return JSON.stringify(v)
  } catch {
    return ''
  }
}

function cellValue(v: Cell): string | number {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  return cellText(v)
}

export function recordsToTable(records: { data?: Record<string, any> }[], columns?: string[]): SheetTable {
  const headers = orderedColumns(records, columns || [])
  const rows = records.map(r => headers.map(h => cellValue(r?.data?.[h])))
  return { headers, rows }
}

// ───────────── CSV ─────────────

const NUMBER_RE = /^-?(0|[1-9]\d{0,14})(\.\d{1,10})?$/
const PHONE_LIKE_RE = /^[+-]?[\d\s().,-]+$/

/** Stops a cell that starts like a formula from running when the file is opened in Excel. */
function protectFormula(s: string): string {
  const risky = /^[=@\t\r]/.test(s) || (/^[+-]/.test(s) && !PHONE_LIKE_RE.test(s))
  return risky ? `'${s}` : s
}

export function toCsv(matrix: Cell[][], opts: { bom?: boolean; protect?: boolean } = {}): string {
  const lines = matrix.map(row =>
    row
      .map(c => {
        let s = cellText(c)
        if (opts.protect) s = protectFormula(s)
        return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
      })
      .join(',')
  )
  return (opts.bom ? '﻿' : '') + lines.join('\r\n') + '\r\n'
}

/** CSV for download: starts with a byte-order mark so Excel reads rupee signs and other languages correctly. */
export function buildCsv(table: SheetTable): string {
  return toCsv([table.headers, ...table.rows], { bom: true, protect: true })
}

// ───────────── Excel (.xlsx) ─────────────

const MAX_ROWS = 1_048_575
const MAX_COLS = 16_384
const MAX_CELL_CHARS = 32_000
// Columns whose values are labels, not quantities: keep them as text so 007 or a phone number is never changed.
const TEXT_HEADER_RE = /(phone|mobile|contact|whatsapp|pin|zip|postal|gst|pan|aadhaar|aadhar|account|ifsc|code|sku|barcode|hsn|upc|ean|\bid\b|\bno\b|number|invoice|ref)/i

const XML_BAD = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g
const esc = (s: string) =>
  s.replace(XML_BAD, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function columnName(index: number): string {
  let n = index + 1
  let s = ''
  while (n > 0) {
    const m = (n - 1) % 26
    s = String.fromCharCode(65 + m) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

export function safeSheetName(name: string): string {
  const cleaned = String(name || '').replace(/[\[\]:*?/\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31)
  return cleaned || 'Sheet1'
}

function cellXml(ref: string, v: string | number, style: number, textOnly: boolean): string {
  const s = style ? ` s="${style}"` : ''
  if (!textOnly) {
    if (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e15) return `<c r="${ref}"${s}><v>${v}</v></c>`
    if (typeof v === 'string' && NUMBER_RE.test(v.trim())) return `<c r="${ref}"${s}><v>${v.trim()}</v></c>`
  }
  const text = (typeof v === 'string' ? v : cellText(v)).slice(0, MAX_CELL_CHARS)
  if (text === '') return ''
  return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(text)}</t></is></c>`
}

function sheetXml(table: SheetTable): string {
  const headers = table.headers.slice(0, MAX_COLS)
  const rows = table.rows.slice(0, MAX_ROWS)
  const textOnly = headers.map(h => TEXT_HEADER_RE.test(h))

  const widths = headers.map((h, c) => {
    let longest = h.length
    for (let r = 0; r < Math.min(rows.length, 200); r++) longest = Math.max(longest, cellText(rows[r][c]).length)
    return Math.min(Math.max(longest + 2, 10), 50)
  })

  let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  xml += '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  xml += '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
  if (headers.length) {
    xml += '<cols>' + widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>'
  }
  xml += '<sheetData>'
  if (headers.length) {
    xml += '<row r="1">' + headers.map((h, c) => cellXml(`${columnName(c)}1`, h, 1, true)).join('') + '</row>'
  }
  rows.forEach((row, r) => {
    const cells = headers.map((_, c) => cellXml(`${columnName(c)}${r + 2}`, row[c] ?? '', 0, textOnly[c])).join('')
    xml += `<row r="${r + 2}">${cells}</row>`
  })
  xml += '</sheetData>'
  if (headers.length && rows.length) xml += `<autoFilter ref="A1:${columnName(headers.length - 1)}${rows.length + 1}"/>`
  xml += '</worksheet>'
  return xml
}

const STYLES_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFEDE9FE"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>'

const CONTENT_TYPES_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
  '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
  '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
  '</Types>'

const ROOT_RELS_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
  '</Relationships>'

const WORKBOOK_RELS_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
  '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
  '</Relationships>'

const workbookXml = (sheetName: string) =>
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  `<sheets><sheet name="${esc(safeSheetName(sheetName))}" sheetId="1" r:id="rId1"/></sheets></workbook>`

// ───────────── a minimal zip writer (files stored, not compressed) ─────────────

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export function zipStore(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const enc = new TextEncoder()
  const DOS_TIME = 0
  const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1
  const parts: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0

  const u16 = (v: number) => [v & 0xff, (v >>> 8) & 0xff]
  const u32 = (v: number) => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff]

  for (const f of files) {
    const name = enc.encode(f.name)
    const crc = crc32(f.data)
    const size = f.data.length
    const local = new Uint8Array([
      ...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(DOS_TIME), ...u16(DOS_DATE),
      ...u32(crc), ...u32(size), ...u32(size), ...u16(name.length), ...u16(0),
    ])
    parts.push(local, name, f.data)
    central.push(
      new Uint8Array([
        ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(DOS_TIME), ...u16(DOS_DATE),
        ...u32(crc), ...u32(size), ...u32(size), ...u16(name.length), ...u16(0), ...u16(0),
        ...u16(0), ...u16(0), ...u32(0), ...u32(offset),
      ]),
      name
    )
    offset += local.length + name.length + size
  }

  const centralSize = central.reduce((n, p) => n + p.length, 0)
  const end = new Uint8Array([
    ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length),
    ...u32(centralSize), ...u32(offset), ...u16(0),
  ])

  const all = [...parts, ...central, end]
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0))
  let pos = 0
  for (const p of all) {
    out.set(p, pos)
    pos += p.length
  }
  return out
}

/** A real Excel workbook: bold shaded header row, frozen so it stays in view, filters on, sensible column widths. */
export function buildXlsx(table: SheetTable, sheetName = 'Sheet1'): Uint8Array {
  const enc = new TextEncoder()
  return zipStore([
    { name: '[Content_Types].xml', data: enc.encode(CONTENT_TYPES_XML) },
    { name: '_rels/.rels', data: enc.encode(ROOT_RELS_XML) },
    { name: 'xl/workbook.xml', data: enc.encode(workbookXml(sheetName)) },
    { name: 'xl/_rels/workbook.xml.rels', data: enc.encode(WORKBOOK_RELS_XML) },
    { name: 'xl/styles.xml', data: enc.encode(STYLES_XML) },
    { name: 'xl/worksheets/sheet1.xml', data: enc.encode(sheetXml(table)) },
  ])
}

// ───────────── browser helpers ─────────────

export type ExportKind = 'xlsx' | 'csv'

export function exportFileName(base: string, kind: ExportKind, now = new Date()): string {
  const clean = String(base || 'export').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'export'
  return `${clean}-${now.toISOString().slice(0, 10)}.${kind}`
}

function downloadBlob(filename: string, data: unknown, type: string) {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

/** Download a table as an Excel file or a CSV. Runs in the browser. */
export function downloadTable(kind: ExportKind, baseName: string, table: SheetTable, sheetName?: string) {
  const filename = exportFileName(baseName, kind)
  if (kind === 'xlsx') {
    downloadBlob(filename, buildXlsx(table, sheetName || baseName), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  } else {
    downloadBlob(filename, buildCsv(table), 'text/csv;charset=utf-8')
  }
}

// ───────────── Excel in ─────────────

/**
 * Turns an uploaded .xlsx into a CSV file in the browser, so the existing import steps work unchanged.
 * Uses the first sheet. The first row must hold the column names.
 */
export async function excelToCsvFile(file: File): Promise<File> {
  const mod: any = await import('read-excel-file')
  const readXlsx = mod.default || mod
  const matrix = (await readXlsx(file)) as Cell[][]
  const rows = matrix.filter(r => Array.isArray(r) && r.some(c => cellText(c).trim() !== ''))
  const csv = toCsv(rows)
  return new File([csv], file.name.replace(/\.xlsx$/i, '.csv'), { type: 'text/csv' })
}
