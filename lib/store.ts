import { createSupabaseAdminClient } from '@/lib/supabaseAdmin'

/**
 * One storage layer for user records: Supabase, table public.records. Every account lives here.
 *
 * Each row keeps its values together as one flexible block (data jsonb), so one record can have
 * 5 fields and another 12, and old and new records sit side by side. Excel-style rows and columns
 * are built from that block when data is shown or exported (see lib/exportSheet.ts).
 *
 * Records are passed around in the shape the app already uses everywhere:
 *   { id, fields: { 'User ID', Module, 'Record Data' (JSON string with _meta), Source, 'Created At' } }
 */

export interface StoreRecord {
  id: string
  fields: Record<string, any>
}

export const MAX_TRIAL_ROWS = 20000 // free trial accounts
export const MAX_PAID_ROWS = 500000 // anyone who has paid

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const LEGACY_ID_RE = /^rec[A-Za-z0-9]{10,20}$/
const USER_RE = /^[A-Za-z0-9-]{8,64}$/
const MODULE_RE = /^[A-Za-z0-9 _-]{1,40}$/
const BATCH_RE = /^[A-Za-z0-9_-]{1,80}$/

export const isStoreRecordId = (id: unknown): id is string =>
  typeof id === 'string' && (LEGACY_ID_RE.test(id) || UUID_RE.test(id))

function assertUser(userId: string) {
  if (!USER_RE.test(userId)) throw new Error('Invalid user id')
}

// ───────────── shape conversion ─────────────

export function rowToRecord(row: any): StoreRecord {
  return {
    id: row.id,
    fields: {
      'User ID': row.user_id,
      Module: row.module,
      'Record Data': JSON.stringify({ _meta: row.meta || {}, ...(row.data || {}) }),
      Source: row.source,
      'Created At': String(row.created_at || '').slice(0, 10),
    },
  }
}

function fieldsToRow(userId: string, fields: Record<string, any>) {
  let parsed: Record<string, any> = {}
  try {
    parsed = JSON.parse(fields['Record Data'] || '{}')
  } catch {
    parsed = {}
  }
  const { _meta, ...data } = parsed
  const meta = _meta && typeof _meta === 'object' ? _meta : {}
  return {
    user_id: userId,
    module: String(fields.Module || ''),
    data,
    meta,
    source: String(fields.Source || meta.source || 'manual_entry'),
    batch_id: typeof meta.importId === 'string' ? meta.importId : null,
  }
}

// ───────────── read ─────────────

export async function storeList(
  userId: string,
  modules: string[],
  opts: { max?: number } = {}
): Promise<StoreRecord[]> {
  assertUser(userId)
  const mods = Array.from(new Set(modules)).filter(m => MODULE_RE.test(m))
  if (mods.length === 0) return []
  const max = opts.max ?? 2000

  const supabase = createSupabaseAdminClient()
  const out: StoreRecord[] = []
  for (let from = 0; out.length < max; from += 1000) {
    const { data, error } = await supabase
      .from('records')
      .select('*')
      .eq('user_id', userId)
      .in('module', mods)
      .order('created_at', { ascending: true })
      .range(from, from + 999)
    if (error) throw new Error(`Data error ${error.message}`)
    for (const row of data || []) out.push(rowToRecord(row))
    if (!data || data.length < 1000) break
  }
  return out.slice(0, max)
}

/** One record, only if it belongs to this user. */
export async function storeGet(userId: string, id: string): Promise<StoreRecord | null> {
  assertUser(userId)
  if (!UUID_RE.test(id)) return null
  const { data } = await createSupabaseAdminClient()
    .from('records').select('*').eq('id', id).eq('user_id', userId).maybeSingle()
  return data ? rowToRecord(data) : null
}

/** IDs of every record from one import / agent batch. */
export async function storeFindBatch(userId: string, batchId: string): Promise<string[]> {
  assertUser(userId)
  if (!BATCH_RE.test(batchId)) throw new Error('Invalid batch id')
  const { data, error } = await createSupabaseAdminClient()
    .from('records').select('id').eq('user_id', userId).eq('batch_id', batchId)
  if (error) throw new Error(`Data error ${error.message}`)
  return (data || []).map((r: any) => r.id)
}

// ───────────── write ─────────────

/**
 * Create records. Each item is { fields } in the app's record shape. Returns the new ids.
 * On failure throws an Error with .created (how many were saved first) and .full (account record limit reached).
 */
export async function storeCreate(userId: string, items: { fields: Record<string, any> }[]): Promise<string[]> {
  assertUser(userId)
  if (items.length === 0) return []
  const ids: string[] = []

  const supabase = createSupabaseAdminClient()
  const { count } = await supabase
    .from('records').select('id', { count: 'exact', head: true }).eq('user_id', userId)
  const { data: sub } = await supabase
    .from('subscriptions').select('payment_completed_at').eq('user_id', userId).maybeSingle()
  const cap = sub?.payment_completed_at ? MAX_PAID_ROWS : MAX_TRIAL_ROWS
  if ((count || 0) + items.length > cap) {
    throw Object.assign(new Error('full'), { created: 0, full: true })
  }
  const rows = items.map(i => fieldsToRow(userId, i.fields))
  for (let i = 0; i < rows.length; i += 200) {
    const { data, error } = await supabase.from('records').insert(rows.slice(i, i + 200)).select('id')
    if (error) throw Object.assign(new Error(`save ${error.message}`), { created: ids.length, full: false })
    for (const r of data || []) ids.push(r.id)
  }
  return ids
}

/** Replace the stored data of one record. recordData is the full object including _meta. */
export async function storeWrite(userId: string, id: string, recordData: Record<string, any>) {
  assertUser(userId)
  if (!isStoreRecordId(id)) throw new Error('Invalid record id')
  const { _meta, ...data } = recordData
  const { error } = await createSupabaseAdminClient()
    .from('records')
    .update({ data, meta: _meta || {}, updated_at: new Date().toISOString() })
    .eq('id', id).eq('user_id', userId)
  if (error) throw new Error(`Save error ${error.message}`)
}

/** Delete records. Supabase enforces that the ids belong to this user. */
export async function storeDelete(userId: string, ids: string[]): Promise<number> {
  assertUser(userId)
  const valid = ids.filter(isStoreRecordId)
  if (valid.length === 0) return 0

  const supabase = createSupabaseAdminClient()
  let deleted = 0
  for (let i = 0; i < valid.length; i += 200) {
    const chunk = valid.slice(i, i + 200).filter(id => UUID_RE.test(id))
    if (chunk.length === 0) continue
    const { error, count } = await supabase
      .from('records').delete({ count: 'exact' }).eq('user_id', userId).in('id', chunk)
    if (error) throw new Error(`Delete error ${error.message}`)
    deleted += count || 0
  }
  return deleted
}
