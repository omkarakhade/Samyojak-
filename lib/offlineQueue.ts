// Counter sales taken while the internet is down are kept on the phone and sent later.
// Storage is injected so the logic can be tested without a browser.

export interface QueuedSale {
  ref: string
  createdAt: number
  record: Record<string, string>
}

export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const KEY = 'counter_offline_sales'

export function loadQueue(store: KeyValueStore): QueuedSale[] {
  try {
    const v = JSON.parse(store.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.filter(x => x && typeof x.ref === 'string' && x.record) : []
  } catch { return [] }
}

function save(store: KeyValueStore, q: QueuedSale[]) {
  store.setItem(KEY, JSON.stringify(q))
}

export function enqueueSale(store: KeyValueStore, ref: string, record: Record<string, string>): QueuedSale[] {
  const q = loadQueue(store).filter(x => x.ref !== ref)
  q.push({ ref, createdAt: Date.now(), record: { ...record, 'Offline Ref': ref } })
  save(store, q)
  return q
}

/**
 * Sends queued sales oldest first. A sale leaves the queue only after the server accepted it
 * (the server ignores a repeat of the same ref). Stops at the first network failure so order is kept.
 */
export async function syncQueue(
  store: KeyValueStore,
  send: (sale: QueuedSale) => Promise<'ok' | 'rejected' | 'network'>
): Promise<{ sent: number; left: number; rejected: number }> {
  let q = loadQueue(store).sort((a, b) => a.createdAt - b.createdAt)
  let sent = 0
  let rejected = 0
  for (const sale of [...q]) {
    const r = await send(sale)
    if (r === 'network') break
    if (r === 'ok') sent++
    else rejected++ // the server refused it (for example the plan lapsed): drop it from retry, the owner is told
    q = q.filter(x => x.ref !== sale.ref)
    save(store, q)
  }
  return { sent, left: q.length, rejected }
}
