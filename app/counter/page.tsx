'use client'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Layout from '@/components/Layout'
import LockedModule from '@/components/LockedModule'
import PaymentSplitInput, { partsFromAmounts } from '@/components/PaymentSplitInput'
import { supabase } from '@/lib/supabase'
import { getPlanFromMetadata, canAccessModuleSync } from '@/lib/planAccess'
import { formatSplit, totalsByMethod, parseSplit } from '@/lib/paymentSplit'
import { whatsappLink } from '@/lib/whatsapp'
import { isWeighed, normalizeUnit, stepFor, presetsFor, formatQty } from '@/lib/units'
import { enqueueSale, loadQueue, syncQueue } from '@/lib/offlineQueue'
import { Search, ScanLine, Minus, Plus, Trash2, Printer, X, ShoppingBag, ClipboardList, WifiOff } from 'lucide-react'

// Counter: tap products, take payment (cash / UPI / card, or part of each), print the receipt, close the day.
// Every sale is a normal Invoice, so stock, books, reports and the AI agent all see it.

type Product = { id: string; name: string; sku: string; price: number; stock: number | null; image: string; category: string; unit: string }
type CartLine = { key: string; name: string; price: number; qty: number; unit: string }
type Sale = {
  number: string
  date: string
  customer: string
  phone: string
  lines: CartLine[]
  subtotal: number
  discount: number
  taxRate: number
  tax: number
  total: number
  split: string
  received: number
  balance: number
  change: number
}

function pick(data: Record<string, any>, pattern: RegExp): string {
  const key = Object.keys(data || {}).find(k => pattern.test(k) && data[k] !== '' && data[k] != null)
  return key ? String(data[key]) : ''
}
const toNum = (v: unknown) => {
  const n = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, ''))
  return Number.isFinite(n) ? n : 0
}
const money = (n: number) => Math.round(n * 100) / 100
const CHANNELS = ['Counter', 'Zomato', 'Swiggy', 'Phone / WhatsApp', 'Website', 'Other'] as const
const PLATFORM_CHANNELS = ['Zomato', 'Swiggy']
const cleanName = (s: string) => s.replace(/[;|@\n]/g, ' ').replace(/\s+/g, ' ').trim()
const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function safeGet(key: string, fallback = ''): string {
  try { return localStorage.getItem(key) ?? fallback } catch { return fallback }
}
function safeSet(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* private window: fine */ }
}

export default function Counter() {
  const [plan, setPlan] = useState<string | null>(null)
  const [checking, setChecking] = useState(true)
  const [userId, setUserId] = useState('')
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'sell' | 'today'>('sell')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [cart, setCart] = useState<CartLine[]>([])
  const [customer, setCustomer] = useState('')
  const [phone, setPhone] = useState('')
  const [discount, setDiscount] = useState('')
  const [taxRate, setTaxRate] = useState('0')
  const [channel, setChannel] = useState<string>('Counter')
  const [commission, setCommission] = useState('')
  const [otherCharges, setOtherCharges] = useState('')
  // Remember each app's rates on this phone, so the owner types them once.
  useEffect(() => {
    if (!PLATFORM_CHANNELS.includes(channel)) return
    setCommission(safeGet('platform_commission_' + channel))
    setOtherCharges(safeGet('platform_other_' + channel))
  }, [channel])
  const [pay, setPay] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [sale, setSale] = useState<Sale | null>(null)
  const [notice, setNotice] = useState('')
  const [shopName, setShopName] = useState('')
  const [codeText, setCodeText] = useState('')
  const [scanning, setScanning] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customPrice, setCustomPrice] = useState('')
  const [todayRows, setTodayRows] = useState<Record<string, any>[]>([])
  const [loadingToday, setLoadingToday] = useState(false)
  const [online, setOnline] = useState(true)
  const [pending, setPending] = useState(0)
  const [savedOffline, setSavedOffline] = useState(false)

  useEffect(() => {
    setTaxRate(safeGet('counter_tax', '0'))
    setShopName(safeGet('counter_shop', ''))
    supabase.auth.getUser().then(async ({ data: { user: fresh } }) => {
      // Offline: the sign-in saved on this phone is used.
      let user = fresh
      if (!user) user = (await supabase.auth.getSession()).data.session?.user || null
      if (user) {
        setPlan(getPlanFromMetadata(user))
        setUserId(user.id)
        setChecking(false)
      }
    })
    try {
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
    } catch { /* the Counter still works online */ }
    setOnline(navigator.onLine)
    setPending(loadQueue(localStorage).length)
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [])

  const loadProducts = useCallback(async (uid: string) => {
    try {
      const res = await fetch('/api/universal-data?' + new URLSearchParams({ userId: uid, module: 'Inventory' }))
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      const seen = new Set<string>()
      const rows: Product[] = []
      for (const r of json.records || []) {
        const name = pick(r.data, /item.?name|product|^name$|title/i) || pick(r.data, /name/i)
        if (!name) continue
        const key = name.toLowerCase()
        // The same product in several warehouses is one tile.
        if (seen.has(key)) continue
        seen.add(key)
        const stockText = pick(r.data, /current.?stock|^stock$|quantity|qty/i)
        const img = Object.keys(r.data || {}).map(k => String(r.data[k] ?? '')).find(v => /^https?:\/\/\S+\.(png|jpe?g|webp|gif|avif)(\?\S*)?$/i.test(v.trim())) || pick(r.data, /image|photo|picture|img/i)
        rows.push({
          id: r.id,
          name,
          sku: pick(r.data, /sku|barcode|code/i),
          price: toNum(pick(r.data, /unit.?price|selling|price|rate|mrp/i)),
          stock: stockText === '' ? null : toNum(stockText),
          image: /^https?:\/\//i.test(img) ? img : '',
          category: pick(r.data, /categor|type|group/i),
          unit: normalizeUnit(pick(r.data, /^(unit|uom|unit of measure(ment)?)$/i)),
        })
      }
      setProducts(rows)
      safeSet('counter_products_' + uid, JSON.stringify(rows))
    } catch (e: any) {
      // No internet: sell from the product list saved the last time it loaded.
      const saved = safeGet('counter_products_' + uid)
      if (saved) {
        try { setProducts(JSON.parse(saved)); setNotice('You are offline. Selling from the saved product list; sales are kept on this phone and sent when the internet is back.') } catch { setError('Could not load your products.') }
      } else {
        setError(navigator.onLine ? (e.message || 'Could not load your products.') : 'You are offline and this phone has no saved product list yet. Open the Counter once with internet first.')
      }
    }
    setLoading(false)
  }, [])

  useEffect(() => { if (userId) loadProducts(userId) }, [userId, loadProducts])

  const loadToday = useCallback(async () => {
    if (!userId) return
    setLoadingToday(true)
    try {
      const res = await fetch('/api/universal-data?' + new URLSearchParams({ userId, module: 'Invoices' }))
      const json = await res.json()
      const t = today()
      setTodayRows((json.records || []).map((r: any) => r.data).filter((d: any) => String(d['Issue Date'] || '').slice(0, 10) === t))
    } catch { setTodayRows([]) }
    setLoadingToday(false)
  }, [userId])

  useEffect(() => { if (tab === 'today') loadToday() }, [tab, loadToday])

  const categories = useMemo(() => ['All', ...Array.from(new Set(products.map(p => p.category).filter(Boolean))).slice(0, 12)], [products])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter(p =>
      (category === 'All' || p.category === category) &&
      (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
    )
  }, [products, query, category])

  const addToCart = (name: string, price: number, unit = '') => {
    const key = name.toLowerCase()
    setCart(c => {
      const hit = c.find(l => l.key === key && l.price === price)
      // Loose goods (kg, litre) go in as 1 unit; the cashier then types or taps the real weight.
      if (hit) return c.map(l => (l === hit ? { ...l, qty: Math.round((l.qty + stepFor(unit)) * 1000) / 1000 } : l))
      return [...c, { key, name: cleanName(name), price, qty: 1, unit }]
    })
  }
  const changeQty = (i: number, d: number) =>
    setCart(c => c.map((l, idx) => (idx === i ? { ...l, qty: Math.max(0, Math.round((l.qty + d) * 1000) / 1000) } : l)).filter(l => l.qty > 0))
  const setQty = (i: number, q: number) =>
    setCart(c => c.map((l, idx) => (idx === i ? { ...l, qty: Math.max(0, Math.round(q * 1000) / 1000) } : l)).filter(l => l.qty > 0))

  const matchCode = (raw: string): boolean => {
    const code = raw.trim().toLowerCase()
    if (!code) return false
    const fromQr = code.match(/sku\s+([^|]+)/)
    const wanted = (fromQr ? fromQr[1] : code).trim()
    const p = products.find(x => x.sku && x.sku.toLowerCase() === wanted) || products.find(x => x.name.toLowerCase() === wanted)
    if (!p) { setNotice(`No product with code "${raw.trim()}". Check the SKU in Inventory.`); return false }
    addToCart(p.name, p.price, p.unit)
    setNotice(`${p.name} added`)
    return true
  }

  const subtotal = money(cart.reduce((n, l) => n + l.qty * l.price, 0))
  const disc = Math.min(Math.max(Number(discount) || 0, 0), subtotal)
  const rate = Math.max(Number(taxRate) || 0, 0)
  const afterDisc = money(subtotal - disc)
  const tax = money((afterDisc * rate) / 100)
  const total = money(afterDisc + tax)
  const isPlatform = PLATFORM_CHANNELS.includes(channel)
  // A Zomato / Swiggy order is paid through the app: the whole bill is received from the platform.
  const payParts = isPlatform && total > 0 ? [{ method: 'Platform', amount: total }] : partsFromAmounts(pay)
  const feeRate = isPlatform ? Math.min(Math.max(Number(commission) || 0, 0), 100) : 0
  const otherRate = isPlatform ? Math.min(Math.max(Number(otherCharges) || 0, 0), 100) : 0
  const platformFee = money((total * (feeRate + otherRate)) / 100)
  const paidNow = money(payParts.reduce((n, p) => n + p.amount, 0))
  const balance = money(Math.max(total - paidNow, 0))

  const runSync = useCallback(async () => {
    if (!userId || loadQueue(localStorage).length === 0) { setPending(loadQueue(localStorage).length); return }
    const r = await syncQueue(localStorage, async sale => {
      try {
        const res = await fetch('/api/add-record', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, module: 'Invoices', record: sale.record, deductStock: true }),
        })
        if (res.ok) return 'ok'
        // Signed out or a server problem is worth retrying; a plan or validation refusal is not.
        return res.status === 401 || res.status >= 500 ? 'network' : 'rejected'
      } catch { return 'network' }
    })
    setPending(r.left)
    if (r.sent > 0) { setNotice(`${r.sent} sale${r.sent === 1 ? '' : 's'} saved offline ${r.sent === 1 ? 'is' : 'are'} now sent to your books.`); loadProducts(userId) }
    if (r.rejected > 0) setError(`${r.rejected} offline sale${r.rejected === 1 ? ' was' : 's were'} refused by the server (check your plan) and could not be saved.`)
  }, [userId, loadProducts])

  useEffect(() => {
    if (!userId) return
    runSync()
    const t = setInterval(() => { if (navigator.onLine) runSync() }, 30000)
    const onUp = () => runSync()
    window.addEventListener('online', onUp)
    return () => { clearInterval(t); window.removeEventListener('online', onUp) }
  }, [userId, runSync])

  const charge = async () => {
    if (!cart.length || total <= 0) return
    setSaving(true)
    setError('')
    try {
      const number = 'C' + today().replace(/-/g, '').slice(2) + '-' + Date.now().toString(36).slice(-4).toUpperCase()
      const lineText = cart.map(l => `${cleanName(l.name)} x${l.qty} @${l.price}`).join('; ')
      const record: Record<string, string> = {
        'Client Name': customer.trim() || 'Walk-in',
        'Invoice No': number,
        'Payment Status': 'Unpaid',
        'Issue Date': today(),
        'Line Items': lineText,
        Amount: String(afterDisc),
        'Tax Rate': `${rate}%`,
        'Tax Amount': String(tax),
        Total: String(total),
        Source: 'counter',
      }
      if (phone.trim()) record['Client Phone'] = phone.trim()
      if (disc > 0) record['Discount'] = String(disc)
      if (channel !== 'Counter') record['Sales Channel'] = channel
      if (platformFee > 0) { record['Platform Commission %'] = String(feeRate); if (otherRate > 0) record['Platform Other Charges %'] = String(otherRate); record['Platform Fee'] = String(platformFee) }
      if (payParts.length) record['Payment Split'] = formatSplit(payParts)
      let data: any = {}
      let offlineSaved = false
      try {
        if (!navigator.onLine) throw new TypeError('offline')
        const res = await fetch('/api/add-record', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, module: 'Invoices', record: { ...record, 'Offline Ref': number.replace(/[^A-Za-z0-9_-]/g, '_') }, deductStock: true }),
        })
        data = await res.json()
        if (!res.ok || data.error) throw new Error(data.error || 'Could not save the sale')
      } catch (e: any) {
        // A network failure (not a refusal by the server) means: keep the sale on this phone and send it later.
        if (e instanceof TypeError || !navigator.onLine) {
          enqueueSale(localStorage, number.replace(/[^A-Za-z0-9_-]/g, '_'), record)
          offlineSaved = true
          setPending(loadQueue(localStorage).length)
          // show the sale in the saved stock numbers too
          setProducts(ps => {
            const next = ps.map(p => {
              const hit = cart.filter(l => l.key === p.name.toLowerCase()).reduce((n, l) => n + l.qty, 0)
              return hit > 0 && p.stock !== null ? { ...p, stock: Math.max(0, p.stock - hit) } : p
            })
            safeSet('counter_products_' + userId, JSON.stringify(next))
            return next
          })
        } else {
          throw e
        }
      }
      setSavedOffline(offlineSaved)
      safeSet('counter_tax', String(rate))
      const received = Math.min(paidNow, total)
      setSale({
        number, date: new Date().toLocaleString(), customer: customer.trim() || 'Walk-in', phone: phone.trim(),
        lines: cart, subtotal, discount: disc, taxRate: rate, tax, total,
        split: formatSplit(payParts.length ? payParts : []), received, balance: money(total - received),
        change: paidNow > total ? money(paidNow - total) : 0,
      })
      setNotice(offlineSaved ? '' : Array.isArray(data.stockNotes) ? data.stockNotes.join(' ') : '')
      setCart([]); setPay({}); setChannel('Counter'); setDiscount(''); setCustomer(''); setPhone('')
      if (!offlineSaved) loadProducts(userId)
    } catch (e: any) {
      setError(e.message || 'Could not save the sale')
    }
    setSaving(false)
  }

  // ───── barcode / QR scan with the phone camera (Chrome on Android); a USB or Bluetooth scanner types into the code box instead.
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const stopScan = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    setScanning(false)
  }, [])
  useEffect(() => stopScan, [stopScan])
  const productsRef = useRef(products)
  productsRef.current = products

  const startScan = async () => {
    const BD = (window as any).BarcodeDetector
    if (!BD || !navigator.mediaDevices?.getUserMedia) {
      setNotice('This browser cannot scan with the camera. Use Chrome on Android, or type the code (a USB or Bluetooth scanner also works in the code box).')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      streamRef.current = stream
      setScanning(true)
      setTimeout(async () => {
        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        await video.play().catch(() => {})
        const detector = new BD({ formats: ['qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'] })
        let last = ''
        let lastAt = 0
        const tick = async () => {
          if (!streamRef.current) return
          try {
            const found = await detector.detect(video)
            if (found.length) {
              const v = String(found[0].rawValue || '')
              const now = Date.now()
              if (v && (v !== last || now - lastAt > 2000)) {
                last = v; lastAt = now
                const p = productsRef.current
                const fromQr = v.toLowerCase().match(/sku\s+([^|]+)/)
                const wanted = (fromQr ? fromQr[1] : v).trim().toLowerCase()
                const hit = p.find(x => x.sku && x.sku.toLowerCase() === wanted) || p.find(x => x.name.toLowerCase() === wanted)
                if (hit) { addToCart(hit.name, hit.price, hit.unit); setNotice(`${hit.name} added`) }
                else setNotice(`No product with code "${v}"`)
              }
            }
          } catch { /* keep scanning */ }
          setTimeout(tick, 300)
        }
        tick()
      }, 50)
    } catch {
      setNotice('Camera permission was not given.')
      stopScan()
    }
  }

  const todayTotals = useMemo(() => {
    const billed = todayRows.reduce((n, d) => n + (toNum(d['Total']) || toNum(d['Amount'])), 0)
    const methods = totalsByMethod(todayRows)
    const received = methods.reduce((n, m) => n + m.amount, 0)
    const byChannel = new Map<string, { orders: number; billed: number }>()
    for (const d of todayRows) {
      const ch = String(d['Sales Channel'] || 'Counter')
      const g = byChannel.get(ch) || { orders: 0, billed: 0 }
      g.orders++; g.billed += toNum(d['Total']) || toNum(d['Amount'])
      byChannel.set(ch, g)
    }
    return { channels: Array.from(byChannel, ([channel, g]) => ({ channel, orders: g.orders, billed: money(g.billed) })), billed: money(billed), methods, received: money(received), due: money(Math.max(billed - received, 0)), count: todayRows.length }
  }, [todayRows])

  if (checking) return <Layout><div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-500"></div></div></Layout>
  if (!canAccessModuleSync(plan as any, 'invoices') || !canAccessModuleSync(plan as any, 'inventory')) {
    return <Layout><LockedModule moduleName="Counter" requiredPlan="ERP Basic" /></Layout>
  }

  const waLink = sale && sale.phone
    ? whatsappLink(sale.phone, [
        `Thank you${sale.customer !== 'Walk-in' ? ' ' + sale.customer : ''}! Receipt ${sale.number}`,
        ...sale.lines.map(l => `${l.name} x${l.qty}  ${money(l.qty * l.price)}`),
        `Total: ${sale.total}`,
        sale.split ? `Paid: ${sale.split}` : '',
        sale.balance > 0 ? `Balance due: ${sale.balance}` : '',
      ].filter(Boolean).join('\n'))
    : ''

  const inputCls = 'w-full border border-gray-300 dark:border-white/20 rounded-xl px-3 py-2 text-sm outline-none dark:bg-white/5 dark:text-white'

  return (
    <Layout>
      <style>{`
        @media print {
          body * { visibility: hidden }
          #receipt, #receipt *, #dayreport, #dayreport * { visibility: visible }
          #receipt, #dayreport { position: absolute; left: 0; top: 0; width: 80mm; padding: 4mm; color: #000; background: #fff; font-family: monospace; font-size: 12px }
          .no-print { display: none !important }
        }
      `}</style>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap no-print">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white" style={{ fontFamily: 'Outfit' }}>Counter</h2>
            <p className="text-gray-500 text-sm">Tap a product, take payment (cash, UPI, card or part of each), print the receipt.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setTab('sell')} className={'px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 ' + (tab === 'sell' ? 'bg-violet-600 text-white' : 'border border-gray-300 dark:border-white/20 dark:text-gray-200')}><ShoppingBag size={14} /> Sell</button>
            <button onClick={() => setTab('today')} className={'px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 ' + (tab === 'today' ? 'bg-violet-600 text-white' : 'border border-gray-300 dark:border-white/20 dark:text-gray-200')}><ClipboardList size={14} /> Today</button>
          </div>
        </div>

        {(!online || pending > 0) && (
          <div className="no-print bg-amber-50 border border-amber-300 rounded-xl p-3 text-amber-900 text-sm flex items-center gap-2">
            <WifiOff size={16} className="flex-shrink-0" />
            <span className="flex-1">
              {!online ? 'No internet. You can keep selling; sales are kept on this phone.' : 'Internet is back.'}
              {pending > 0 && ` ${pending} sale${pending === 1 ? '' : 's'} waiting to be sent.`}
            </span>
            {online && pending > 0 && <button onClick={runSync} className="px-3 py-1 rounded-lg bg-amber-500 text-white text-xs font-semibold">Send now</button>}
          </div>
        )}
        {error && <div className="no-print bg-red-50 border border-red-200 rounded-xl p-3 text-red-700 text-sm flex gap-2"><span className="flex-1">{error}</span><button onClick={() => setError('')}><X size={14} /></button></div>}
        {notice && <div className="no-print bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-emerald-800 text-sm flex gap-2"><span className="flex-1">{notice}</span><button onClick={() => setNotice('')}><X size={14} /></button></div>}

        {tab === 'sell' && (
          <div className="grid lg:grid-cols-3 gap-4 no-print">
            {/* Products */}
            <div className="lg:col-span-2 space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-3 text-gray-400" />
                  <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search product or SKU" className={inputCls + ' pl-8'} />
                </div>
                <button onClick={scanning ? stopScan : startScan} className="px-3 rounded-xl border border-gray-300 dark:border-white/20 flex items-center gap-2 text-sm dark:text-gray-200">
                  <ScanLine size={16} /> {scanning ? 'Stop' : 'Scan'}
                </button>
              </div>
              <form onSubmit={e => { e.preventDefault(); if (matchCode(codeText)) setCodeText('') }} className="flex gap-2">
                <input value={codeText} onChange={e => setCodeText(e.target.value)} placeholder="Type or scan a code, press Enter (USB / Bluetooth scanners work here)" className={inputCls} />
                <button type="submit" className="px-3 rounded-xl border border-gray-300 dark:border-white/20 text-sm dark:text-gray-200">Add</button>
              </form>
              {scanning && <video ref={videoRef} playsInline muted className="w-full max-h-64 rounded-xl bg-black object-cover" />}
              {categories.length > 2 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {categories.map(c => (
                    <button key={c} onClick={() => setCategory(c)} className={'px-3 py-1 rounded-full text-xs whitespace-nowrap border ' + (category === c ? 'bg-violet-600 text-white border-violet-600' : 'border-gray-300 dark:border-white/20 dark:text-gray-200')}>{c}</button>
                  ))}
                </div>
              )}
              {loading ? <p className="text-gray-500 text-sm">Loading your products...</p>
                : !products.length ? (
                  <p className="text-gray-500 text-sm">No products yet. Add them in Inventory (name, price, stock; an Image URL column shows a photo on the tile) or tell the chat. You can still sell below with a custom item.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {shown.map(p => (
                      <button key={p.id} onClick={() => addToCart(p.name, p.price, p.unit)}
                        className="text-left rounded-xl border border-gray-200 dark:border-white/20 bg-white dark:bg-white/5 overflow-hidden hover:border-violet-500 active:scale-[0.98] transition">
                        {p.image
                          ? <img src={p.image} alt="" className="w-full h-24 object-cover" loading="lazy" />
                          : <div className="w-full h-24 flex items-center justify-center text-3xl font-black text-violet-300 bg-violet-50 dark:bg-white/5">{p.name.slice(0, 1).toUpperCase()}</div>}
                        <div className="p-2">
                          <div className="text-sm font-semibold dark:text-white leading-tight break-words">{p.name}</div>
                          <div className="text-xs text-gray-500 flex justify-between mt-1">
                            <span>{p.price > 0 ? p.price.toLocaleString() + (isWeighed(p.unit) ? '/' + p.unit : '') : 'no price'}</span>
                            {p.stock !== null && <span className={p.stock <= 0 ? 'text-red-500' : ''}>{p.stock <= 0 ? 'out' : formatQty(p.stock, p.unit) + ' left'}</span>}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              <div className="rounded-xl border border-dashed border-gray-300 dark:border-white/20 p-3">
                <div className="text-xs text-gray-500 mb-2">Custom item (not in Inventory)</div>
                <div className="flex gap-2">
                  <input value={customName} onChange={e => setCustomName(e.target.value)} placeholder="Item" className={inputCls} />
                  <input value={customPrice} onChange={e => setCustomPrice(e.target.value)} type="number" min="0" inputMode="decimal" placeholder="Price" className={inputCls + ' max-w-[110px]'} />
                  <button onClick={() => { if (customName.trim() && Number(customPrice) > 0) { addToCart(customName, Number(customPrice)); setCustomName(''); setCustomPrice('') } }}
                    className="px-3 rounded-xl bg-violet-600 text-white text-sm">Add</button>
                </div>
              </div>
            </div>

            {/* Bill */}
            <div className="space-y-3">
              <div className="rounded-2xl border-2 border-gray-800 dark:border-white/30 p-3 bg-white dark:bg-[#1a2740] space-y-3">
                <div className="font-bold dark:text-white" style={{ fontFamily: 'Outfit' }}>Bill</div>
                {!cart.length ? <p className="text-sm text-gray-500">Tap products to add them.</p> : (
                  <div className="space-y-2">
                    {cart.map((l, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm dark:text-gray-100">
                        <div className="flex-1 min-w-0">
                          <div className="truncate">{l.name}</div>
                          <div className="text-xs text-gray-500">{l.price.toLocaleString()}{isWeighed(l.unit) ? ' per ' + l.unit : ' each'}</div>
                          {presetsFor(l.unit).length > 0 && (
                            <div className="flex gap-1 mt-1 flex-wrap">
                              {presetsFor(l.unit).map(q => (
                                <button key={q} onClick={() => setQty(i, q)} className="px-2 py-0.5 rounded-md text-[11px] border border-gray-300 dark:border-white/20">{formatQty(q, l.unit)}</button>
                              ))}
                            </div>
                          )}
                        </div>
                        <button onClick={() => changeQty(i, -stepFor(l.unit))} className="p-1 border rounded-lg dark:border-white/20"><Minus size={12} /></button>
                        <input type="number" min="0" step="any" inputMode="decimal" value={l.qty}
                          onChange={e => setQty(i, Number(e.target.value) || 0)}
                          className="w-14 text-center border border-gray-300 dark:border-white/20 rounded-lg py-1 text-sm dark:bg-white/5 dark:text-white" />
                        <button onClick={() => changeQty(i, stepFor(l.unit))} className="p-1 border rounded-lg dark:border-white/20"><Plus size={12} /></button>
                        <span className="w-16 text-right font-semibold">{money(l.qty * l.price).toLocaleString()}</span>
                        <button onClick={() => changeQty(i, -l.qty)} className="text-red-500"><Trash2 size={14} /></button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <label className="block"><span className="block text-xs text-gray-500 mb-1">Discount</span>
                    <input type="number" min="0" inputMode="decimal" value={discount} onChange={e => setDiscount(e.target.value)} placeholder="0" className={inputCls} /></label>
                  <label className="block"><span className="block text-xs text-gray-500 mb-1">Tax % (GST / VAT)</span>
                    <input type="number" min="0" inputMode="decimal" value={taxRate} onChange={e => setTaxRate(e.target.value)} className={inputCls} /></label>
                  <label className="block"><span className="block text-xs text-gray-500 mb-1">Customer (optional)</span>
                    <input value={customer} onChange={e => setCustomer(e.target.value)} placeholder="Walk-in" className={inputCls} /></label>
                  <label className="block"><span className="block text-xs text-gray-500 mb-1">WhatsApp (optional)</span>
                    <input value={phone} onChange={e => setPhone(e.target.value)} type="tel" placeholder="98xxxxxxxx" className={inputCls} /></label>
                </div>
                <div className="text-sm space-y-1 dark:text-gray-200 border-t dark:border-white/20 pt-2">
                  <div className="flex justify-between"><span>Subtotal</span><span>{subtotal.toLocaleString()}</span></div>
                  {disc > 0 && <div className="flex justify-between"><span>Discount</span><span>-{disc.toLocaleString()}</span></div>}
                  {tax > 0 && <div className="flex justify-between"><span>Tax ({rate}%)</span><span>{tax.toLocaleString()}</span></div>}
                  <div className="flex justify-between font-black text-lg"><span>Total</span><span style={{ color: '#8B5CF6' }}>{total.toLocaleString()}</span></div>
                </div>
                <label className="block"><span className="block text-xs text-gray-500 mb-1">Order from</span>
                  <select value={channel} onChange={e => setChannel(e.target.value)} className={inputCls}>
                    {CHANNELS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select></label>
                {isPlatform ? (
                  <div className="rounded-xl border border-gray-200 dark:border-white/20 p-3 space-y-2 text-sm dark:text-gray-200">
                    <div>Paid through {channel}. The app pays you later, so no cash is taken here.</div>
                    <label className="block"><span className="block text-xs text-gray-500 mb-1">{channel} commission % (optional)</span>
                      <input type="number" min="0" max="100" inputMode="decimal" value={commission} onChange={e => { setCommission(e.target.value); safeSet('platform_commission_' + channel, e.target.value) }} placeholder="Your contract rate, e.g. 22" className={inputCls} /></label>
                    <label className="block"><span className="block text-xs text-gray-500 mb-1">Other charges % (payment fee, ads, GST on fees)</span>
                      <input type="number" min="0" max="100" inputMode="decimal" value={otherCharges} onChange={e => { setOtherCharges(e.target.value); safeSet('platform_other_' + channel, e.target.value) }} placeholder="Check your payout statement" className={inputCls} /></label>
                    {platformFee > 0 && <div className="text-xs text-gray-500">{channel} keeps {platformFee.toLocaleString()}; you receive {money(total - platformFee).toLocaleString()}.</div>}
                  </div>
                ) : (
                  total > 0 && <PaymentSplitInput total={total} amounts={pay} onChange={setPay} symbol="" />
                )}
                <button onClick={charge} disabled={saving || !cart.length || total <= 0}
                  className="candy-btn w-full py-3 text-base disabled:opacity-50">
                  {saving ? 'Saving...' : paidNow >= total && total > 0 ? `Charge ${total.toLocaleString()}` : paidNow > 0 ? `Save, ${balance.toLocaleString()} due` : 'Save as unpaid (credit)'}
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'today' && (
          <div className="space-y-3">
            <div className="no-print flex gap-2 items-end flex-wrap">
              <label className="block flex-1 min-w-[200px]"><span className="block text-xs text-gray-500 mb-1">Shop name on receipts and day report</span>
                <input value={shopName} onChange={e => { setShopName(e.target.value); safeSet('counter_shop', e.target.value) }} placeholder="Your shop" className={inputCls} /></label>
              <button onClick={loadToday} className="px-4 py-2 rounded-xl border border-gray-300 dark:border-white/20 text-sm dark:text-gray-200">Refresh</button>
              <button onClick={() => window.print()} disabled={!todayRows.length} className="candy-btn flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"><Printer size={14} /> Print day report</button>
            </div>
            {loadingToday ? <p className="text-gray-500 text-sm">Loading today...</p> : (
              <div id="dayreport" className="rounded-2xl border border-gray-300 dark:border-white/20 p-4 bg-white dark:bg-[#1a2740] text-gray-900 dark:text-white space-y-2 max-w-md">
                <div className="font-black text-lg">{shopName || 'Day report'}</div>
                <div className="text-xs text-gray-500">Day-end report, {today()}</div>
                <div className="flex justify-between"><span>Bills today</span><b>{todayTotals.count}</b></div>
                <div className="flex justify-between"><span>Total billed</span><b>{todayTotals.billed.toLocaleString()}</b></div>
                {todayTotals.channels.length > 1 && (
                  <>
                    <div className="border-t pt-2 text-xs uppercase text-gray-500">By order source</div>
                    {todayTotals.channels.map(c => <div key={c.channel} className="flex justify-between"><span>{c.channel} ({c.orders})</span><b>{c.billed.toLocaleString()}</b></div>)}
                  </>
                )}
                <div className="border-t pt-2 text-xs uppercase text-gray-500">Money received</div>
                {todayTotals.methods.length === 0 ? <div className="text-sm text-gray-500">No payments recorded today.</div>
                  : todayTotals.methods.map(m => <div key={m.method} className="flex justify-between"><span>{m.method}</span><b>{m.amount.toLocaleString()}</b></div>)}
                <div className="flex justify-between border-t pt-2"><span>Total received</span><b>{todayTotals.received.toLocaleString()}</b></div>
                <div className="flex justify-between"><span>Still to collect</span><b>{todayTotals.due.toLocaleString()}</b></div>
                {todayTotals.methods.some(m => m.method === 'Cash') && (
                  <div className="text-sm bg-violet-50 dark:bg-white/10 rounded-lg p-2">
                    Cash that should be in the drawer from today's sales: <b>{(todayTotals.methods.find(m => m.method === 'Cash')?.amount || 0).toLocaleString()}</b> (plus your opening cash)
                  </div>
                )}
                {todayTotals.methods.some(m => m.method === 'Unspecified') && (
                  <div className="text-xs text-gray-500">"Unspecified" are older paid invoices saved without a payment method.</div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Receipt */}
        {sale && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 no-print">
            <div className="bg-white rounded-2xl p-4 w-full max-w-sm max-h-[92vh] overflow-y-auto text-black">
              <div id="receipt" className="font-mono text-xs space-y-1">
                <div className="text-center font-bold text-sm">{shopName || 'Receipt'}</div>
                <div className="text-center">{sale.date}</div>
                <div className="text-center">Receipt {sale.number}</div>
                {sale.customer !== 'Walk-in' && <div>Customer: {sale.customer}</div>}
                <div>--------------------------------</div>
                {sale.lines.map((l, i) => (
                  <div key={i} className="flex justify-between gap-2"><span className="break-words">{l.name} {isWeighed(l.unit) ? formatQty(l.qty, l.unit) + ' @' + l.price : 'x' + l.qty}</span><span>{money(l.qty * l.price).toLocaleString()}</span></div>
                ))}
                <div>--------------------------------</div>
                <div className="flex justify-between"><span>Subtotal</span><span>{sale.subtotal.toLocaleString()}</span></div>
                {sale.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>-{sale.discount.toLocaleString()}</span></div>}
                {sale.tax > 0 && <div className="flex justify-between"><span>Tax {sale.taxRate}%</span><span>{sale.tax.toLocaleString()}</span></div>}
                <div className="flex justify-between font-bold text-sm"><span>TOTAL</span><span>{sale.total.toLocaleString()}</span></div>
                {parseSplit(sale.split).map(p => <div key={p.method} className="flex justify-between"><span>Paid {p.method}</span><span>{p.amount.toLocaleString()}</span></div>)}
                {sale.change > 0 && <div className="flex justify-between"><span>Change given</span><span>{sale.change.toLocaleString()}</span></div>}
                {sale.balance > 0 && <div className="flex justify-between font-bold"><span>BALANCE DUE</span><span>{sale.balance.toLocaleString()}</span></div>}
                <div className="text-center pt-2">Thank you!</div>
                {savedOffline && <div className="text-center text-[10px] pt-1">(saved offline, sent to books when online)</div>}
              </div>
              <div className="flex gap-2 mt-4 flex-wrap">
                <button onClick={() => window.print()} className="flex-1 candy-btn py-2 text-sm flex items-center justify-center gap-2"><Printer size={14} /> Print</button>
                {waLink && <a href={waLink} target="_blank" rel="noopener noreferrer" className="flex-1 text-center py-2 rounded-xl text-sm font-semibold text-white bg-green-500">WhatsApp</a>}
                <button onClick={() => setSale(null)} className="flex-1 py-2 rounded-xl border border-gray-300 text-sm">New sale</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
}
