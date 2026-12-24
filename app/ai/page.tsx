'use client'
import React, { useEffect, useRef, useState } from 'react'
import Layout from '@/components/Layout'
import { trackEvent } from '@/lib/track'
import { supabase } from '@/lib/supabase'
import { getPlanFromMetadata } from '@/lib/planAccess'
import VoiceButton from '@/components/VoiceButton'
import { Brain, Send, Lock, Zap, Check, X, Undo2, Paperclip, Pin, PinOff, LayoutDashboard, FileText } from 'lucide-react'
import { parseSheetText, matrixToSheet } from '@/lib/csv'
import { MODULE_FIELDS, MODULE_LABELS, exactFieldMapping } from '@/lib/moduleFields'
import { nextSteps, type Suggestion } from '@/lib/suggestions'
import { askedForDetail, DONT_HAVE_IT } from '@/lib/quickReplies'
import { pickInsightByKeywords } from '@/lib/insights'
import type { InsightCard } from '@/lib/insights'

const ADMIN_EMAIL = 'omkarakhade083@gmail.com'
const AI_PLANS = ['Complete']

// One tap for a brand-new account: each sentence creates a real record preview the owner can confirm or cancel.
const FIRST_STEPS = [
  'Sold 10 items to Raj at 100 each, he paid',
  'New lead Sneha, call her on Monday',
  'Bought 50 units of stock for 20 each from Mehta Traders',
]

const QUICK_QUESTIONS = [
  'Who has not paid me?',
  'Sales per month',
  'Tax collected per month',
  'Draft payment reminders',
  'What did you change recently?',
  'Leads by status',
  'Any low stock alerts?',
  'Top clients',
  'What should I focus on today?',
  'How is my team doing?',
  'Which projects are overdue?',
]

type RecordData = Record<string, string | number>

interface ProposedAction {
  type?: 'add' | 'update'
  module: string
  records?: RecordData[]
  recordId?: string
  label?: string
  changes?: RecordData
  before?: RecordData
  kind?: 'edit' | 'mark_paid'
}

interface Revert {
  recordId: string
  previous: Record<string, string | number | null>
}

interface Message {
  role: 'user' | 'ai'
  text: string
  time: string
  actions?: ProposedAction[]
  status?: 'pending' | 'saved' | 'cancelled' | 'undone'
  batchId?: string
  count?: number
  updated?: number
  reverts?: Revert[]
  card?: InsightCard
  migration?: MigrationPlan
  suggestions?: Suggestion[]
}

interface MigrationPlan {
  fileName: string
  headers: string[]
  module: string
  mapping: Record<string, string | null>
  total: number
  summary: string
  confidence: number
  sample: Record<string, string>[]
  progress?: number
}

interface Summary {
  leads: { total: number; fresh: number }
  invoices: { count: number; unpaidCount: number; unpaidAmount: number; overdueCount: number; billedThisMonth: number }
  inventory: { items: number; low: number }
  hasData: boolean
}

const MAX_FILE_BYTES = 5 * 1024 * 1024
const MAX_SHEET_ROWS = 3000
const CHUNK = 200

const CURRENCY_LIST = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'AED', 'SGD']
let activeCurrency = ''
const inr = (n: number) => {
  const v = Math.round(n)
  return activeCurrency
    ? new Intl.NumberFormat('en-US', { style: 'currency', currency: activeCurrency, maximumFractionDigits: 0 }).format(v)
    : v.toLocaleString('en-US')
}

function newBatchId() {
  return `agent_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

function nowTime() {
  return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

function looksLikeQuestion(text: string) {
  const t = text.trim()
  return t.endsWith('?') && !/\d/.test(t)
}

/**
 * "show low stock", "which jobs are late", "list returns by reason": a plain request for a report.
 * It goes straight to the report cards and skips the (more expensive) agent that records changes.
 * Kept strict on purpose: it must start like a request, contain no numbers, and match a report,
 * so a sentence like "Sharma returned 2 chairs" still goes to the agent and gets recorded.
 */
function looksLikeReportRequest(text: string) {
  const t = text.trim()
  if (/\d/.test(t)) return false
  if (!/^(show|what|what's|whats|which|who|how|list|give|tell|any|check|view|see|display|open|summary|summarize|report)\b/i.test(t)) return false
  return pickInsightByKeywords(t) !== null
}

function PreviewTable({ actions }: { actions: ProposedAction[] }) {
  return (
    <div className="space-y-3 mt-3">
      {actions.map((action, i) => {
        if (action.type === 'update') {
          const changes = action.changes || {}
          return (
            <div key={i} className="rounded-xl overflow-hidden" style={{ border: '1.5px solid #E2E8F0' }}>
              <div className="px-3 py-1.5 text-xs font-black uppercase tracking-wide"
                style={{ background: action.kind === 'mark_paid' ? '#D1FAE5' : '#FEF3C7',
                  color: action.kind === 'mark_paid' ? '#065F46' : '#92400E' }}>
                {action.kind === 'mark_paid' ? 'Mark paid' : 'Edit'} · {action.module} · {action.label}
              </div>
              <div className="px-3 py-2 space-y-1">
                {Object.keys(changes).map(k => (
                  <p key={k} className="text-xs" style={{ color: '#1E293B' }}>
                    <span className="font-bold" style={{ color: '#64748B' }}>{k}: </span>
                    <span style={{ color: '#94A3B8', textDecoration: 'line-through' }}>
                      {action.before && action.before[k] !== undefined ? String(action.before[k]) : '—'}
                    </span>
                    {' → '}
                    <span className="font-bold">{String(changes[k])}</span>
                  </p>
                ))}
              </div>
            </div>
          )
        }
        const recs = action.records || []
        const keys = Array.from(new Set(recs.flatMap(r => Object.keys(r))))
        return (
          <div key={i} className="rounded-xl overflow-hidden" style={{ border: '1.5px solid #E2E8F0' }}>
            <div className="px-3 py-1.5 text-xs font-black uppercase tracking-wide"
              style={{ background: '#EDE9FE', color: '#8B5CF6' }}>
              Add · {action.module} · {recs.length} record{recs.length > 1 ? 's' : ''}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr style={{ background: '#F8FAFC' }}>
                    {keys.map(k => (
                      <th key={k} className="px-3 py-2 text-left font-bold whitespace-nowrap" style={{ color: '#64748B' }}>
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recs.map((r, ri) => (
                    <tr key={ri} style={{ borderTop: '1px solid #F1F5F9' }}>
                      {keys.map(k => (
                        <td key={k} className="px-3 py-2 whitespace-nowrap" style={{ color: '#1E293B' }}>
                          {r[k] !== undefined ? String(r[k]) : '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function BarList({ items }: { items: { label: string; value: number }[] }) {
  const max = Math.max(1, ...items.map(i => i.value))
  return (
    <div className="space-y-1.5 mt-2">
      {items.map(i => (
        <div key={i.label} className="flex items-center gap-2 text-xs">
          <span className="w-24 truncate text-right" style={{ color: '#64748B' }} title={i.label}>{i.label}</span>
          <div className="flex-1 h-4 rounded" style={{ background: '#F1F5F9' }}>
            <div className="h-4 rounded" style={{ width: `${Math.max(2, (i.value / max) * 100)}%`, background: '#8B5CF6' }} />
          </div>
          <span className="w-20 font-bold" style={{ color: '#1E293B' }}>{i.value.toLocaleString('en-US')}</span>
        </div>
      ))}
    </div>
  )
}

function InsightView({ card, pinned, onTogglePin }: { card: InsightCard; pinned: boolean; onTogglePin: () => void }) {
  return (
    <div className="mt-3 rounded-xl overflow-hidden" style={{ border: '1.5px solid #E2E8F0' }}>
      <div className="px-3 py-2 flex items-center justify-between gap-2" style={{ background: '#F8FAFC' }}>
        <span className="text-xs font-black uppercase tracking-wide" style={{ color: '#8B5CF6' }}>{card.title}</span>
        <button onClick={onTogglePin}
          className="flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full"
          style={{ background: pinned ? '#EDE9FE' : 'white', color: '#8B5CF6', border: '1.5px solid #C4B5FD' }}>
          {pinned ? <PinOff size={12} /> : <Pin size={12} />} {pinned ? 'Unpin' : 'Pin'}
        </button>
      </div>
      <div className="px-3 pb-3">
        {card.total && <p className="text-sm font-black mt-2" style={{ color: '#1E293B' }}>{card.total}</p>}
        {card.kind === 'bar' && card.bar && card.bar.length > 0 && <BarList items={card.bar} />}
        {card.kind === 'table' && card.rows.length > 0 && (
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  {card.columns.map(c => (
                    <th key={c} className="px-2 py-1.5 text-left font-bold whitespace-nowrap" style={{ color: '#64748B' }}>{c}</th>
                  ))}
                  {card.id === 'payment_reminders' && <th className="px-2 py-1.5 text-left font-bold" style={{ color: '#64748B' }}>Send</th>}
                </tr>
              </thead>
              <tbody>
                {card.rows.map((r, ri) => (
                  <tr key={ri} style={{ borderTop: '1px solid #F1F5F9' }}>
                    {r.map((v, vi) => (
                      <td key={vi} className="px-2 py-1.5 whitespace-nowrap" style={{ color: '#1E293B' }}>{String(v)}</td>
                    ))}
                    {card.id === 'payment_reminders' && (
                      <td className="px-2 py-1.5 whitespace-nowrap">
                        <a href={`https://wa.me/?text=${encodeURIComponent(String(r[2] ?? ''))}`}
                          target="_blank" rel="noopener noreferrer"
                          className="font-bold px-2 py-1 rounded-full"
                          style={{ background: '#D1FAE5', color: '#065F46', border: '1.5px solid #34D399' }}>
                          WhatsApp
                        </a>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {card.note && <p className="text-xs mt-2" style={{ color: '#64748B' }}>{card.note}</p>}
      </div>
    </div>
  )
}

function MigrationView({
  plan, status, busy, onModuleChange, onConfirm, onCancel,
}: {
  plan: MigrationPlan
  status?: Message['status']
  busy: boolean
  onModuleChange: (m: string) => void
  onConfirm: () => void
  onCancel: () => void
}) {
  const mappedCount = Object.values(plan.mapping).filter(Boolean).length
  const editable = status === 'pending' && !busy
  return (
    <div className="mt-3 rounded-xl overflow-hidden" style={{ border: '1.5px solid #E2E8F0' }}>
      <div className="px-3 py-2 flex items-center gap-2 flex-wrap" style={{ background: '#EDE9FE' }}>
        <FileText size={14} style={{ color: '#8B5CF6' }} />
        <span className="text-xs font-black" style={{ color: '#8B5CF6' }}>{plan.fileName}</span>
        <span className="text-xs" style={{ color: '#64748B' }}>· {plan.total.toLocaleString('en-US')} rows · {plan.headers.length} columns</span>
      </div>
      <div className="px-3 py-3 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold" style={{ color: '#64748B' }}>Move into</span>
          <select value={plan.module} disabled={!editable} onChange={e => onModuleChange(e.target.value)}
            className="text-xs font-bold rounded-lg px-2 py-1 outline-none"
            style={{ border: '1.5px solid #C4B5FD', color: '#8B5CF6', background: 'white' }}>
            {Object.keys(MODULE_FIELDS).map(m => <option key={m} value={m}>{MODULE_LABELS[m] || m}</option>)}
          </select>
          {plan.confidence > 0 && (
            <span className="text-xs" style={{ color: '#94A3B8' }}>
              {plan.confidence >= 0.75 ? 'Confident match' : 'Please check this'}
            </span>
          )}
        </div>
        {plan.summary && <p className="text-xs" style={{ color: '#475569' }}>{plan.summary}</p>}

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="px-2 py-1 text-left font-bold" style={{ color: '#64748B' }}>Your column</th>
                <th className="px-2 py-1 text-left font-bold" style={{ color: '#64748B' }}>Becomes</th>
                <th className="px-2 py-1 text-left font-bold" style={{ color: '#64748B' }}>Example</th>
              </tr>
            </thead>
            <tbody>
              {plan.headers.slice(0, 14).map(h => (
                <tr key={h} style={{ borderTop: '1px solid #F1F5F9' }}>
                  <td className="px-2 py-1 whitespace-nowrap" style={{ color: '#1E293B' }}>{h}</td>
                  <td className="px-2 py-1 whitespace-nowrap font-bold" style={{ color: plan.mapping[h] ? '#065F46' : '#94A3B8' }}>
                    {plan.mapping[h] || 'kept as it is'}
                  </td>
                  <td className="px-2 py-1 whitespace-nowrap" style={{ color: '#64748B' }}>
                    {String(plan.sample[0]?.[h] ?? '').slice(0, 24)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {plan.headers.length > 14 && (
            <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>+ {plan.headers.length - 14} more columns, all kept.</p>
          )}
        </div>
        <p className="text-xs" style={{ color: '#64748B' }}>
          {mappedCount} column{mappedCount === 1 ? '' : 's'} matched. Nothing is dropped. You can undo the whole import afterwards.
        </p>

        {status === 'pending' && (
          <div className="flex gap-2">
            <button onClick={onConfirm} disabled={busy}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black text-white disabled:opacity-50"
              style={{ background: '#34D399', border: '2px solid #1E293B' }}>
              <Check size={14} />
              {busy
                ? `Moving... ${plan.progress ?? 0}%`
                : `Move ${plan.total.toLocaleString('en-US')} rows in`}
            </button>
            <button onClick={onCancel} disabled={busy}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold disabled:opacity-50"
              style={{ background: 'white', color: '#64748B', border: '2px solid #E2E8F0' }}>
              <X size={14} /> Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function SummaryTiles({ summary }: { summary: Summary | null }) {
  const tiles = summary
    ? [
        { label: 'Leads', value: summary.leads.total.toLocaleString('en-US'), sub: `${summary.leads.fresh} new` },
        { label: 'Unpaid', value: inr(summary.invoices.unpaidAmount), sub: `${summary.invoices.unpaidCount} invoice${summary.invoices.unpaidCount === 1 ? '' : 's'}${summary.invoices.overdueCount ? ` · ${summary.invoices.overdueCount} overdue` : ''}` },
        { label: 'Billed this month', value: inr(summary.invoices.billedThisMonth), sub: `${summary.invoices.count} invoices in all` },
        { label: 'Low stock', value: String(summary.inventory.low), sub: `of ${summary.inventory.items} items` },
      ]
    : []
  if (!summary) {
    return <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4 flex-shrink-0">
      {[0, 1, 2, 3].map(i => <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: '#F1F5F9' }} />)}
    </div>
  }
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4 flex-shrink-0">
      {tiles.map(t => (
        <div key={t.label} className="rounded-xl px-3 py-2" style={{ background: 'white', border: '1.5px solid #E2E8F0' }}>
          <p className="text-xs font-bold uppercase tracking-wide" style={{ color: '#94A3B8' }}>{t.label}</p>
          <p className="text-lg font-black" style={{ color: '#1E293B', fontFamily: 'Outfit' }}>{t.value}</p>
          <p className="text-xs" style={{ color: '#64748B' }}>{t.sub}</p>
        </div>
      ))}
    </div>
  )
}

const PIN_LABELS: Record<string, string> = {
  unpaid_invoices: 'Unpaid invoices',
  revenue_by_month: 'Billed per month',
  leads_by_status: 'Leads by status',
  lead_scores: 'Lead scores',
  low_stock: 'Low stock',
  stock_abc: 'Stock value (ABC)',
  returns_analysis: 'Returns by reason',
  demand_forecast: 'Demand forecast',
  production_status: 'Production jobs',
  quality_summary: 'Quality issues',
  timesheet_summary: 'Hours this month',
  stock_value: 'Stock value',
  warehouse_stock: 'Stock by warehouse',
  expiring_stock: 'Expiring stock',
  bank_reconciliation: 'Bank reconciliation',
  budget_vs_actual: 'Budget',
  depreciation: 'Depreciation',
  gst_return: 'GST return',
  currency_exposure: 'By currency',
  support_tickets: 'Support tickets',
  approvals_pending: 'Approvals',
  payroll: 'Payroll',
  recurring_due: 'Recurring bills',
  production_materials: 'Materials for jobs',
  product_cost: 'Cost to make',
  can_make: 'What can I make',
  sales_by_channel: 'Sales by channel',
  items_by_channel: 'Items sold by channel',
  channel_profit: 'Profit by channel',
  balance_sheet: 'Balance sheet',
  trial_balance: 'Trial balance',
  cash_position: 'Cash position',
  assets_summary: 'Assets',
  reorder_plan: 'Reorder plan',
  top_clients: 'Top clients',
  receivables_aging: 'Unpaid by age',
  client_concentration: 'Client dependence',
  gst_summary: 'Tax per month',
  payment_reminders: 'Payment reminders',
  daily_brief: 'Today',
  recent_changes: 'Recent changes',
  profit_loss: 'Profit and loss',
  bills_due: 'Bills to pay',
}

// Kept outside the component so the conversation survives moving to another page and back in the same session.
let chatCache: Message[] = []
let chatCacheUser = ''
const rowsCache: Record<number, Record<string, string>[]> = {}

// Old Windows/Chrome setups draw emoji and the rupee sign as empty boxes. Show plain text instead.
function plainText(t: string): string {
  return (t || '')
    .replace(/\u20B9\s?/g, 'Rs ')
    .replace(/[\uD83C-\uD83E][\uDC00-\uDFFF]/g, '')
    .replace(/[\u2600-\u27BF\uFE0F\u200D]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

export default function AIAssistant() {
  const [plan, setPlan] = useState('')
  const [userId, setUserId] = useState('')
  const [canUseAI, setCanUseAI] = useState(false)
  const [currency, setCurrencyState] = useState('')
  const [ent, setEnt] = useState<{ status: string; daysRemaining: number; planName: string; modules: string[]; message: string } | null>(null)
  const lockedMsg = useRef('')
  const [checking, setChecking] = useState(true)
  const [messages, setMessages] = useState<Message[]>(() => chatCache)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [busyIndex, setBusyIndex] = useState<number | null>(null)
  const [greeting, setGreeting] = useState('')
  const [greetingLoading, setGreetingLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const migrationRows = useRef<Record<number, Record<string, string>[]>>(rowsCache)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [welcomeDone, setWelcomeDone] = useState(false)
  const [noticedList, setNoticedList] = useState<Suggestion[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const [pins, setPins] = useState<string[]>([])
  const chatRestored = useRef(false)
  const [nudgeOpen, setNudgeOpen] = useState(false)

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return
      const userPlan = getPlanFromMetadata(user) || 'No Plan'
      setPlan(userPlan)
      setUserId(user.id)
      let hasAI = false
      try {
        const token = await getToken()
        const res = await fetch('/api/entitlement', { headers: token ? { Authorization: `Bearer ${token}` } : {} })
        if (res.ok) { const e = await res.json(); hasAI = !!e.ai; setEnt(e) }
      } catch { /* treated as no access */ }
      setCanUseAI(hasAI)
      setChecking(false)
      try {
        // Bring back the conversation after leaving the page. Unconfirmed cards are closed: their data is gone.
        if (chatCacheUser && chatCacheUser !== user.id) { chatCache = []; setMessages([]) }
        chatCacheUser = user.id
        const raw = localStorage.getItem(`samyojak_chat_${user.id}`)
        const saved = raw ? JSON.parse(raw) : []
        if (Array.isArray(saved) && saved.length) {
          // Questions waiting for a yes stay visible. Only file imports are closed, because their rows live in memory.
          const restored = saved.map((m: any) => (m && m.status === 'pending' && m.migration ? { ...m, status: 'cancelled' } : m))
          setMessages(prev => (prev.length ? prev : restored))
        }
      } catch { /* storage unavailable */ }
      chatRestored.current = true
      if (hasAI) {
        // A brand new account has nothing to summarise, so skip the overview call and show the welcome instead.
        loadSummary().then(data => {
          if (data?.hasData) { loadGreeting(user.id); loadNoticed() }
        })
        try {
          setWelcomeDone(localStorage.getItem(`samyojak_welcome_${user.id}`) === '1')
        } catch { /* storage unavailable */ }
        try {
          const raw = localStorage.getItem(`samyojak_pins_${user.id}`)
          const parsed = raw ? JSON.parse(raw) : []
          if (Array.isArray(parsed)) setPins(parsed.filter((p: unknown) => typeof p === 'string' && p in PIN_LABELS))
        } catch { /* storage unavailable */ }
      }
    })
  }, [])

  useEffect(() => {
    try {
      const c = localStorage.getItem('samyojak_currency') || ''
      if (CURRENCY_LIST.includes(c)) { activeCurrency = c; setCurrencyState(c) }
    } catch { /* storage unavailable */ }
  }, [])

  const chooseCurrency = (c: string) => {
    activeCurrency = c
    setCurrencyState(c)
    try { localStorage.setItem('samyojak_currency', c) } catch { /* storage unavailable */ }
  }

  useEffect(() => {
    if (messages.length > 0 || chatRestored.current) chatCache = messages
    if (!chatRestored.current || !userId) return
    try {
      let keep = messages.slice(-40)
      let json = JSON.stringify(keep)
      while (json.length > 300_000 && keep.length > 4) { keep = keep.slice(Math.ceil(keep.length / 2)); json = JSON.stringify(keep) }
      localStorage.setItem(`samyojak_chat_${userId}`, json)
    } catch { /* storage unavailable or full */ }
  }, [messages, userId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const loadGreeting = async (uid: string) => {
    setGreetingLoading(true)
    try {
      const token = await getToken()
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: 'Give me a brief business overview and the most important thing to focus on today. Be specific and use actual numbers from my data.',
        }),
      })
      const data = await res.json()
      setGreeting(data.reply || '')
    } catch {
      setGreeting('🚀 Your AI assistant is ready. Ask me anything about your business.')
    }
    setGreetingLoading(false)
  }

  const getToken = async () => {
    const { data } = await supabase.auth.getSession()
    return data.session?.access_token || ''
  }

  const callAgent = async (body: object) => {
    const token = await getToken()
    const res = await fetch('/api/agent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    return { ok: res.ok, status: res.status, data }
  }

  const askAssistant = async (q: string) => {
    trackEvent('ai_assistant_used')
    const token = await getToken()
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ message: q }),
    })
    const data = await res.json()
    return data.reply || 'No response. Please try again.'
  }


  const finishWelcome = () => {
    setWelcomeDone(true)
    try { localStorage.setItem(`samyojak_welcome_${userId}`, '1') } catch { /* storage unavailable */ }
  }

  const chooseNewUser = () => {
    finishWelcome()
    setMessages(prev => [
      ...prev,
      { role: 'user', text: "I'm new, starting fresh", time: nowTime() },
      {
        role: 'ai',
        time: nowTime(),
        text:
          "Welcome! We start from zero, so there is nothing to set up. Just tell me what happens in your business, the way you would tell a friend, and I will keep the records.\n\n" +
          "Try:\n" +
          "• \"Prithviraj, one website for 15,000 and monthly maintenance 2,000\" (I add the client, the invoice and the work)\n" +
          "• \"Raj has paid me 5,000\"\n" +
          "• \"Simran's work is pending\"\n\n" +
          "I always show you what I am about to save and you tap confirm, so nothing changes by mistake, and you can undo it. " +
          "Everything I save shows up in the side menu (Dashboard, Invoices, CRM, Projects and the rest), where you can read or edit it yourself. " +
          "To see where you stand, ask me things like \"who has not paid me?\"",
      },
    ])
  }

  const chooseMigrate = () => {
    finishWelcome()
    setMessages(prev => [
      ...prev,
      { role: 'user', text: 'I have old data to bring in', time: nowTime() },
      {
        role: 'ai',
        time: nowTime(),
        text:
          "Good, you do not have to retype anything. Tap the paperclip below and attach your sheet (Excel or Google Sheet saved as CSV), or a PDF of an invoice. " +
          "I will work out what each column means, show you what I understood, and move it in once you confirm. If you use another software, export your data from it as CSV and attach that.",
      },
    ])
    fileRef.current?.click()
  }

  const loadNoticed = async () => {
    try {
      const token = await getToken()
      const res = await fetch('/api/suggestions', { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data.suggestions)) setNoticedList(data.suggestions)
      }
    } catch { /* the list is a bonus, never block the chat */ }
  }

  const useSuggestion = (s: Suggestion) => {
    if (s.mode === 'send') {
      sendMessage(s.text, true)
    } else {
      setInput(s.text)
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }

  const loadSummary = async () => {
    try {
      const token = await getToken()
      const res = await fetch('/api/summary', { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      if (res.ok) {
        const data = await res.json()
        setSummary(data)
        return data as Summary
      }
    } catch { /* keep tiles empty */ }
    return null
  }

  const savePins = (next: string[]) => {
    setPins(next)
    try { localStorage.setItem(`samyojak_pins_${userId}`, JSON.stringify(next)) } catch { /* ignore */ }
  }

  const togglePin = (id: string) =>
    savePins(pins.includes(id) ? pins.filter(p => p !== id) : [...pins, id])

  const fetchInsight = async (body: { message?: string; insight?: string }): Promise<InsightCard | null> => {
    try {
      const token = await getToken()
      const res = await fetch('/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ ...body, currency }),
      })
      if (!res.ok) return null
      const data = await res.json()
      lockedMsg.current = typeof data.locked === 'string' ? data.locked : ''
      return data.card || null
    } catch {
      return null
    }
  }

  /** Show a table or chart when one fits the question, otherwise answer in words. */
  const answerQuestion = async (q: string) => {
    lockedMsg.current = ''
    const card = await fetchInsight({ message: q })
    if (card) {
      addAiMessage({ text: 'Here you go.', card })
    } else if (lockedMsg.current) {
      addAiMessage({ text: '🔒 ' + lockedMsg.current })
    } else {
      addAiMessage({ text: await askAssistant(q) })
    }
  }

  const showPinned = async (id: string) => {
    if (loading) return
    setLoading(true)
    lockedMsg.current = ''
    const card = await fetchInsight({ insight: id })
    if (!card && lockedMsg.current) { addAiMessage({ text: '🔒 ' + lockedMsg.current }); setLoading(false); return }
    addAiMessage(card ? { text: PIN_LABELS[id] || 'Pinned answer', card } : { text: 'Could not load that right now.' })
    setLoading(false)
  }

  // ───── guided migration ─────

  // A photo of a supplier bill or a stock list. It is shrunk on the phone first, read by the server, and the owner confirms the result like any other change.
  const shrinkImage = async (file: File): Promise<Blob | null> => {
    try {
      const bmp = await createImageBitmap(file)
      const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bmp.width * scale))
      canvas.height = Math.max(1, Math.round(bmp.height * scale))
      canvas.getContext('2d')?.drawImage(bmp, 0, 0, canvas.width, canvas.height)
      return await new Promise(resolve => canvas.toBlob(b => resolve(b), 'image/jpeg', 0.82))
    } catch { return null }
  }

  const handlePhoto = async (file: File) => {
    setLoading(true)
    try {
      const small = await shrinkImage(file)
      if (!small) {
        addAiMessage({ text: 'I could not open that photo. Please send a JPG or PNG (on iPhone, choose "Most Compatible" in camera settings).' })
        setLoading(false)
        return
      }
      const token = await getToken()
      const form = new FormData()
      form.append('file', small, 'photo.jpg')
      const res = await fetch('/api/photo-extract', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      })
      const out = await res.json().catch(() => ({}))
      if (!res.ok) {
        addAiMessage({ text: out.error || 'I could not read that photo. Please try again.' })
      } else if (out.needsConfirm && out.actions?.length) {
        addAiMessage({ text: out.reply, actions: out.actions, status: 'pending' })
      } else {
        addAiMessage({ text: out.reply || 'I could not read that photo.' })
      }
    } catch {
      addAiMessage({ text: 'Connection error while reading the photo. Please try again.' })
    }
    setLoading(false)
  }

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || loading) return
    setMessages(prev => [...prev, { role: 'user', text: `📎 ${file.name}`, time: nowTime() }])

    if (/^image\//.test(file.type) || /\.(jpe?g|png|webp|heic)$/i.test(file.name)) {
      await handlePhoto(file)
      return
    }

    const isPdf = /\.pdf$/i.test(file.name)
    const isXlsx = /\.xlsx$/i.test(file.name)
    if (!isPdf && !isXlsx && !/\.(csv|tsv|txt)$/i.test(file.name)) {
      addAiMessage({ text: /\.xls$/i.test(file.name)
        ? 'Old .xls files are not supported. In Excel choose Save as → Excel Workbook (.xlsx) or CSV, then attach it again.'
        : 'I can read Excel (.xlsx), CSV, PDF files and photos of bills or stock lists. Attach one of those and I will take it from there.' })
      return
    }
    if (file.size > (isPdf ? 4 * 1024 * 1024 : MAX_FILE_BYTES)) {
      addAiMessage({ text: isPdf ? 'That PDF is over 4 MB. Please send a smaller one.' : 'That file is over 5 MB. Please split it into smaller files and attach them one by one.' })
      return
    }

    setLoading(true)
    try {
      let sheet: { headers: string[]; rows: Record<string, string>[]; totalRows: number }
      if (isPdf) {
        const token = await getToken()
        const form = new FormData()
        form.append('file', file)
        const res = await fetch('/api/pdf-extract', {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: form,
        })
        const out = await res.json().catch(() => ({}))
        if (!res.ok) {
          addAiMessage({ text: out.error || 'I could not read that PDF.' })
          setLoading(false)
          return
        }
        sheet = { headers: out.headers, rows: out.rows, totalRows: out.rows.length }
      } else if (isXlsx) {
        const mod: any = await import('read-excel-file')
        const readXlsx = mod.default || mod
        const matrix = await readXlsx(file)
        sheet = matrixToSheet(matrix as unknown[][])
      } else {
        sheet = parseSheetText(await file.text())
      }
      if (sheet.headers.length === 0 || sheet.rows.length === 0) {
        addAiMessage({ text: 'I could not find a header row and data rows in that file. Make sure the first row has the column names.' })
        setLoading(false)
        return
      }
      if (sheet.headers.length > 60) {
        addAiMessage({ text: 'That sheet has more than 60 columns. Please remove the extra columns and try again.' })
        setLoading(false)
        return
      }
      const rows = sheet.rows.slice(0, MAX_SHEET_ROWS)
      const sample = rows.slice(0, 8)

      const { ok, data } = await callMigrate({ action: 'analyze', headers: sheet.headers, sample, fileName: file.name })
      const module: string = ok && data.module in MODULE_FIELDS ? data.module : 'CRM'
      const mapping: Record<string, string | null> =
        ok && data.mapping ? data.mapping : exactFieldMapping(module, sheet.headers)

      const plan: MigrationPlan = {
        fileName: file.name,
        headers: sheet.headers,
        module,
        mapping,
        total: rows.length,
        summary: (ok && data.summary) || '',
        confidence: ok ? Number(data.confidence) || 0 : 0,
        sample,
      }
      const index = messages.length + 1 // the user message just added sits before this one
      migrationRows.current[index] = rows
      addAiMessage({
        text: sheet.rows.length > MAX_SHEET_ROWS
          ? `I read the first ${MAX_SHEET_ROWS.toLocaleString('en-US')} of ${sheet.rows.length.toLocaleString('en-US')} rows. Here is what I understood. Check it, then confirm.`
          : 'Here is what I understood. Check it, then confirm and I will move it in.',
        migration: plan,
        status: 'pending',
      })
    } catch {
      addAiMessage({ text: 'I could not read that file. Please try again or export it as a CSV.' })
    }
    setLoading(false)
  }

  const callMigrate = async (body: object) => {
    const token = await getToken()
    const res = await fetch('/api/migrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    return { ok: res.ok, data }
  }

  const changeMigrationModule = (index: number, module: string) =>
    setMessages(prev => prev.map((m, i) =>
      i === index && m.migration
        ? { ...m, migration: { ...m.migration, module, mapping: exactFieldMapping(module, m.migration.headers) } }
        : m))

  const confirmMigration = async (index: number) => {
    const msg = messages[index]
    const plan = msg?.migration
    const rows = migrationRows.current[index]
    if (!plan || !rows || busyIndex !== null) return
    setBusyIndex(index)
    const batchId = newBatchId()
    let created = 0
    try {
      for (let start = 0; start < rows.length; start += CHUNK) {
        const { ok, data } = await callMigrate({
          action: 'commit',
          module: plan.module,
          mapping: plan.mapping,
          headers: plan.headers,
          rows: rows.slice(start, start + CHUNK),
          batchId,
          startIndex: start,
        })
        created += data.created || 0
        if (!ok) {
          addAiMessage({ text: data.error || 'Saving stopped. You can undo and try again.' })
          break
        }
        setMessages(prev => prev.map((m, i) =>
          i === index && m.migration
            ? { ...m, migration: { ...m.migration, progress: Math.round(((start + CHUNK) / rows.length) * 100) } }
            : m))
      }
      if (created > 0) {
        updateMessage(index, { status: 'saved', batchId, count: created, reverts: [] })
        loadSummary()
        if (created === rows.length) {
          addAiMessage({ text: `Done. ${created.toLocaleString('en-US')} rows are now in ${MODULE_LABELS[plan.module] || plan.module}. Ask me anything about them.` })
        }
      } else {
        updateMessage(index, { status: 'cancelled' })
      }
    } catch {
      if (created > 0) updateMessage(index, { status: 'saved', batchId, count: created, reverts: [] })
      addAiMessage({ text: 'Connection error while moving your data. You can undo this import and try again.' })
    }
    setBusyIndex(null)
  }

  const addAiMessage = (m: Omit<Message, 'role' | 'time'>) =>
    setMessages(prev => [...prev, { role: 'ai', time: nowTime(), ...m }])

  const sendMessage = async (text?: string, questionOnly = false) => {
    const q = text || input.trim()
    if (!q || loading) return
    setInput('')
    setMessages(prev => [...prev, { role: 'user', text: q, time: nowTime() }])
    setLoading(true)

    try {
      // Questions go straight to the assistant. Everything else tries the agent first.
      if (questionOnly || looksLikeQuestion(q) || looksLikeReportRequest(q)) {
        await answerQuestion(q)
      } else {
        const history = messages
          .filter(m => m.text && !m.card)
          .slice(-4)
          .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }))
        // "I don't have it" / "skip" to the clerk's own question: tell the agent to record without the detail instead of asking again.
        const lastTurn = history[history.length - 1]
        const declined = lastTurn?.role === 'assistant' && /\?\s*$/.test(String(lastTurn.content || '')) &&
          /^(i\s*)?(don'?t|do not|dont)\s+(have|know)|^no\b|^skip\b|^none\b|^nahi\b|nahi hai|pata nahi|^not available|^n\/?a$/i.test(q.trim())
        const planMessage = declined ? `${q} (the owner does not have this detail: record without it and do not ask again)` : q
        const { ok, data } = await callAgent({ action: 'plan', message: planMessage, history })

        if (!ok) {
          addAiMessage({ text: data.error || 'Something went wrong. Please try again.' })
        } else if (data.needsConfirm && data.actions?.length) {
          addAiMessage({
            text: data.reply || 'Please review and confirm.',
            actions: data.actions,
            status: 'pending',
          })
        } else if (data.reply && !data.fallback) {
          // The agent understood but could not find the record (or needs more detail)
          addAiMessage({ text: data.reply })
        } else if (q.length <= 60 && /who was it for|reply with the customer|\?\s*$|say "skip"/i.test(String(history[history.length - 1]?.content || '')) && history[history.length - 1]?.role === 'assistant') {
          // A short answer to the clerk's own question that the agent could not use: ask again, never switch to a business overview.
          const lastAsk = String(history[history.length - 1].content)
          addAiMessage({
            text: /who was it for/i.test(lastAsk)
              ? 'No problem. I still need a name to record this invoice: the customer\'s name is enough, or say "walk-in customer" if you do not know it. Nothing was saved.'
              : 'Sorry, I could not use that as an answer. Tell me again in a few words, or say "skip" to leave it.',
          })
        } else {
          lockedMsg.current = ''
          const card = await fetchInsight({ message: q })
          if (card) {
            addAiMessage({ text: 'Here you go.', card })
          } else if (lockedMsg.current) {
            addAiMessage({ text: '🔒 ' + lockedMsg.current })
          } else {
            const answer = await askAssistant(q)
            addAiMessage({
              text: data.degraded
                ? `${answer}\n\n(The recording agent is unavailable right now, so I answered as a question. Nothing was saved.)`
                : answer,
            })
          }
        }
      }
    } catch {
      addAiMessage({ text: 'Connection error. Please check your internet and try again.' })
    }
    setLoading(false)
  }

  const updateMessage = (index: number, patch: Partial<Message>) =>
    setMessages(prev => prev.map((m, i) => (i === index ? { ...m, ...patch } : m)))

  const handleConfirm = async (index: number) => {
    const msg = messages[index]
    if (!msg?.actions || busyIndex !== null) return
    setBusyIndex(index)
    try {
      const { ok, data } = await callAgent({ action: 'confirm', actions: msg.actions })
      if (ok) {
        updateMessage(index, {
          status: 'saved',
          batchId: data.batchId,
          count: data.count || 0,
          updated: data.updated || 0,
          reverts: data.reverts || [],
          suggestions: nextSteps(msg.actions || []),
        })
        loadSummary()
        loadNoticed()
        if (data.stockNotes?.length) {
          addAiMessage({ text: data.stockNotes.join(' ') })
        }
        if (data.skipped?.length) {
          addAiMessage({ text: `I could not change: ${data.skipped.join(', ')}.` })
        }
      } else {
        addAiMessage({ text: data.error || 'Could not save. Nothing was added.' })
      }
    } catch {
      addAiMessage({ text: 'Connection error. Nothing was saved.' })
    }
    setBusyIndex(null)
  }

  const handleCancel = (index: number) => updateMessage(index, { status: 'cancelled' })

  const handleUndo = async (index: number) => {
    const msg = messages[index]
    if ((!msg?.batchId && !msg?.reverts?.length) || busyIndex !== null) return
    setBusyIndex(index)
    try {
      const { ok, data } = await callAgent({
        action: 'undo',
        batchId: msg.batchId,
        reverts: msg.reverts || [],
      })
      if (ok) {
        updateMessage(index, { status: 'undone' })
        loadSummary()
        if (data.stockRestored) {
          addAiMessage({ text: `Stock for ${data.stockRestored} item${data.stockRestored === 1 ? '' : 's'} was put back.` })
        }
      } else {
        addAiMessage({ text: data.error || 'Could not undo. Please try again.' })
      }
    } catch {
      addAiMessage({ text: 'Connection error. Nothing was undone.' })
    }
    setBusyIndex(null)
  }

  if (checking) return (
    <Layout>
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-500"></div>
      </div>
    </Layout>
  )

  if (!canUseAI) return (
    <Layout>
      <div className="max-w-xl mx-auto">
        <div className="rounded-2xl overflow-hidden text-center p-10"
          style={{ background: '#1E293B', border: '2px solid #334155' }}>
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
            style={{ background: 'rgba(139,92,246,0.2)', border: '2px solid rgba(139,92,246,0.4)' }}>
            <Lock size={28} style={{ color: '#8B5CF6' }} />
          </div>
          <h2 className="text-2xl font-black text-white mb-3" style={{ fontFamily: 'Outfit' }}>
            {ent?.status === 'expired' ? 'Your free trial has ended' : 'Start with a plan'}
          </h2>
          <p className="text-gray-400 mb-3">
            {ent?.message || 'Pick a plan to start your 14-day free trial. Your assistant runs your business with you.'}
          </p>
          <p className="text-gray-500 text-sm mb-8">
            Short on budget? A weekly plan lets you pay week by week and keep your data and your work going.
          </p>
          <a href="/choose-plan"
            className="inline-flex items-center gap-2 px-8 py-3 rounded-full text-sm font-black text-white hover:opacity-90 transition-opacity"
            style={{ background: '#8B5CF6', border: '2px solid rgba(139,92,246,0.5)' }}>
            <Zap size={16} /> Choose a plan
          </a>
        </div>
      </div>
    </Layout>
  )

  return (
    <Layout>
      <div className="w-full flex gap-5" style={{ height: 'calc(100vh - 112px)', minHeight: 520 }}>
      <div className="flex flex-col flex-1 min-w-0 h-full">

        {/* Header */}
        <div className="flex items-center gap-3 mb-4 flex-shrink-0">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: '#8B5CF6' }}>
            <Brain size={20} className="text-white" />
          </div>
          <div>
            <h2 className="text-xl font-black text-gray-900 dark:text-white" style={{ fontFamily: 'Outfit' }}>
              Samyojak
            </h2>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
              <p className="text-xs text-green-500">Ask, record, or attach a sheet. I do the rest.</p>
            </div>
          </div>
          <select
            value={currency}
            onChange={e => chooseCurrency(e.target.value)}
            aria-label="Currency"
            className="ml-auto text-xs rounded-lg px-2 py-1 bg-transparent text-gray-600 dark:text-gray-300"
            style={{ border: '1px solid #CBD5E1' }}>
            <option value="">Currency</option>
            {CURRENCY_LIST.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col">
        {ent?.status === 'trial' && (
          <div className="mb-3 px-4 py-2 rounded-xl text-xs flex-shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1"
            style={{ background: '#FEF3C7', border: '1px solid #FBBF24', color: '#92400E' }}>
            <span><strong>{ent.daysRemaining} day{ent.daysRemaining === 1 ? '' : 's'}</strong> left in your free trial ({ent.planName}).</span>
            <span>Can't pay yet? A weekly plan keeps your data and work going.</span>
            <a href="/choose-plan" className="font-bold underline">See plans</a>
          </div>
        )}

        <SummaryTiles summary={summary} />

        {pins.length > 0 && (
          <div className="flex gap-2 flex-wrap mb-3 flex-shrink-0 xl:hidden">
            {pins.map(id => (
              <button key={id} onClick={() => showPinned(id)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold"
                style={{ background: '#EDE9FE', color: '#8B5CF6', border: '1.5px solid #C4B5FD' }}>
                <Pin size={11} /> {PIN_LABELS[id]}
              </button>
            ))}
          </div>
        )}

        {/* AI Greeting */}
        {(greeting || greetingLoading) && (
          <div className="p-4 rounded-2xl mb-4 flex-shrink-0"
            style={{ background: '#0F172A', border: '1.5px solid #334155' }}>
            {greetingLoading ? (
              <div className="flex items-center gap-2">
                {[0, 150, 300].map(d => (
                  <div key={d} className="w-2 h-2 rounded-full bg-violet-400 animate-bounce"
                    style={{ animationDelay: `${d}ms` }} />
                ))}
                <span className="text-xs text-gray-500">Analyzing your data...</span>
              </div>
            ) : (
              <p className="text-sm leading-relaxed" style={{ color: '#C4B5FD' }}>{plainText(greeting)}</p>
            )}
          </div>
        )}

        {/* First visit with an empty account */}
        {messages.length === 0 && summary && !summary.hasData && !welcomeDone && (
          <div className="p-4 rounded-2xl mb-4 flex-shrink-0" style={{ background: '#FFFFFF', border: '2px solid #1E293B', boxShadow: '4px 4px 0px #8B5CF6' }}>
            <p className="text-sm font-black mb-1" style={{ color: '#1E293B', fontFamily: 'Outfit' }}>Welcome to Samyojak</p>
            <p className="text-sm mb-3" style={{ color: '#475569' }}>Do you already have business records somewhere (a spreadsheet, another software), or are you starting fresh?</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <button onClick={chooseNewUser} className="candy-btn px-4 py-2.5 text-sm">I'm new, starting fresh</button>
              <button onClick={chooseMigrate} className="px-4 py-2.5 rounded-xl text-sm font-bold" style={{ background: '#EDE9FE', color: '#6D28D9', border: '2px solid #C4B5FD' }}>I have old data to bring in</button>
            </div>
            <p className="text-xs font-bold uppercase tracking-wide mt-4 mb-2" style={{ color: '#94A3B8' }}>Not sure what to type? Tap one to see it work</p>
            <div className="flex flex-wrap gap-2">
              {FIRST_STEPS.map(s => (
                <button key={s} onClick={() => { finishWelcome(); sendMessage(s) }}
                  className="px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{ background: 'white', color: '#6D28D9', border: '1.5px solid #C4B5FD' }}>
                  {s}
                </button>
              ))}
            </div>
            <p className="text-xs mt-2" style={{ color: '#94A3B8' }}>You will see a preview first. Nothing is saved until you confirm, and you can undo it.</p>
          </div>
        )}

        {/* Things the assistant noticed in the owner's own data */}
        {messages.length === 0 && noticedList.length > 0 && (
          <div className="p-3 rounded-xl mb-3 flex-shrink-0" style={{ background: '#FFFBEB', border: '1.5px solid #FCD34D' }}>
            <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: '#92400E' }}>Things I noticed</p>
            <div className="space-y-2">
              {noticedList.map(s => (
                <div key={s.label} className="flex items-center justify-between gap-3">
                  <span className="text-xs" style={{ color: '#78350F' }}>{s.why || s.label}</span>
                  <button onClick={() => useSuggestion(s)}
                    className="px-3 py-1 rounded-full text-xs font-bold flex-shrink-0"
                    style={{ background: 'white', color: '#92400E', border: '1.5px solid #FCD34D' }}>
                    {s.label}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick questions + capture hint */}
        {messages.length === 0 && !(summary && !summary.hasData && !welcomeDone) && (
          <div className="mb-4 flex-shrink-0">
            <div className="p-3 rounded-xl mb-3 text-xs"
              style={{ background: '#D1FAE5', border: '1.5px solid #34D399', color: '#065F46' }}>
              <strong>New here?</strong> Tap the paperclip and attach your Excel or Google Sheet saved as CSV. I will work out what it is and move it in.
              <br /><strong>Or record something:</strong> "Invoiced Rahul Sharma 45000 for the website, due Nov 10.
              New lead Sneha, call her Monday." You can also say "Sharma paid" or "Neha is contacted now".
              You'll see a preview and nothing changes until you confirm.
            </div>
            <p className="text-xs font-bold uppercase tracking-wide mb-2 text-gray-400">Quick questions</p>
            <div className="flex flex-wrap gap-2">
              {QUICK_QUESTIONS.map(q => (
                <button key={q}
                  onClick={() => sendMessage(q, true)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium hover:opacity-80 transition-opacity"
                  style={{ background: '#EDE9FE', color: '#8B5CF6', border: '1.5px solid #C4B5FD' }}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="space-y-3 mb-4 flex-1">
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'ai' && (
                <div className="w-7 h-7 rounded-lg flex items-center justify-center mr-2 flex-shrink-0 mt-1"
                  style={{ background: '#8B5CF6' }}>
                  <Brain size={14} className="text-white" />
                </div>
              )}
              <div
                className={`px-5 py-4 rounded-2xl text-[15px] md:text-base leading-relaxed ${
                  msg.actions || msg.card || msg.migration ? 'w-full max-w-full md:max-w-4xl' : 'max-w-[88%] md:max-w-3xl'
                } ${msg.role === 'user' ? 'text-white' : 'dark:text-gray-200 text-gray-800'}`}
                style={{
                  background: msg.role === 'user' ? '#8B5CF6' : 'white',
                  border: msg.role === 'ai' ? '1.5px solid #E2E8F0' : 'none',
                }}>
                {msg.role === 'ai' ? plainText(msg.text) : msg.text}

                {msg.card && (
                  <InsightView
                    card={msg.card}
                    pinned={pins.includes(msg.card.id)}
                    onTogglePin={() => togglePin(msg.card!.id)}
                  />
                )}

                {msg.migration && msg.status !== 'cancelled' && msg.status !== 'undone' && (
                  <MigrationView
                    plan={msg.migration}
                    status={msg.status}
                    busy={busyIndex === i}
                    onModuleChange={m => changeMigrationModule(i, m)}
                    onConfirm={() => confirmMigration(i)}
                    onCancel={() => handleCancel(i)}
                  />
                )}

                {msg.actions && msg.status !== 'cancelled' && msg.status !== 'undone' && (
                  <PreviewTable actions={msg.actions} />
                )}

                {msg.actions && msg.status === 'pending' && (
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => handleConfirm(i)}
                      disabled={busyIndex !== null}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black text-white disabled:opacity-50"
                      style={{ background: '#34D399', border: '2px solid #1E293B' }}>
                      <Check size={14} /> {busyIndex === i ? 'Saving...' : 'Confirm'}
                    </button>
                    <button
                      onClick={() => handleCancel(i)}
                      disabled={busyIndex !== null}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold disabled:opacity-50"
                      style={{ background: 'white', color: '#64748B', border: '2px solid #E2E8F0' }}>
                      <X size={14} /> Cancel
                    </button>
                  </div>
                )}

                {msg.status === 'saved' && (
                  <div className="flex items-center gap-3 mt-3 flex-wrap">
                    <span className="text-xs font-bold" style={{ color: '#065F46' }}>
                      {[
                        msg.count ? `Added ${msg.count} record${msg.count > 1 ? 's' : ''}` : '',
                        msg.updated ? `Updated ${msg.updated} record${msg.updated > 1 ? 's' : ''}` : '',
                      ].filter(Boolean).join(' · ') || 'Done'}
                    </span>
                    <button
                      onClick={() => handleUndo(i)}
                      disabled={busyIndex !== null}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold disabled:opacity-50"
                      style={{ background: '#FEE2E2', color: '#DC2626', border: '1.5px solid #FCA5A5' }}>
                      <Undo2 size={13} /> {busyIndex === i ? 'Undoing...' : 'Undo'}
                    </button>
                  </div>
                )}

                {msg.status === 'saved' && msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-bold uppercase tracking-wide mb-1.5 text-gray-400">Want to add this too?</p>
                    <div className="flex flex-wrap gap-2">
                      {msg.suggestions.map(s => (
                        <button key={s.label} onClick={() => useSuggestion(s)}
                          className="px-3 py-1.5 rounded-full text-xs font-medium hover:opacity-80"
                          style={{ background: '#EDE9FE', color: '#6D28D9', border: '1.5px solid #C4B5FD' }}>
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {i === messages.length - 1 && msg.role === 'ai' && !msg.status && !loading && askedForDetail(msg.text) && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button onClick={() => { setTimeout(() => inputRef.current?.focus(), 0) }}
                      className="px-3 py-1.5 rounded-full text-xs font-bold"
                      style={{ background: '#EDE9FE', color: '#6D28D9', border: '1.5px solid #C4B5FD' }}>
                      I have it, let me type it
                    </button>
                    <button onClick={() => sendMessage(DONT_HAVE_IT)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold"
                      style={{ background: 'white', color: '#64748B', border: '1.5px solid #E2E8F0' }}>
                      {DONT_HAVE_IT}
                    </button>
                  </div>
                )}

                {msg.status === 'cancelled' && (
                  <p className="text-xs mt-2 font-semibold" style={{ color: '#94A3B8' }}>Cancelled. Nothing was saved.</p>
                )}
                {msg.status === 'undone' && (
                  <p className="text-xs mt-2 font-semibold" style={{ color: '#94A3B8' }}>Undone. Your data is back as it was.</p>
                )}

                <p className="text-xs mt-1 opacity-50">{msg.time}</p>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center mr-2 flex-shrink-0"
                style={{ background: '#8B5CF6' }}>
                <Brain size={14} className="text-white" />
              </div>
              <div className="px-4 py-3 rounded-2xl" style={{ background: 'white', border: '1.5px solid #E2E8F0' }}>
                <div className="flex items-center gap-1.5">
                  {[0, 150, 300].map(d => (
                    <div key={d} className="w-2 h-2 rounded-full bg-violet-400 animate-bounce"
                      style={{ animationDelay: `${d}ms` }} />
                  ))}
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        </div>

        {/* Once a conversation is going, the things I noticed stay one tap away */}
        {messages.length > 0 && noticedList.length > 0 && (
          <div className="mb-2 flex-shrink-0">
            <button onClick={() => setNudgeOpen(o => !o)}
              className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold"
              style={{ background: '#FFFBEB', color: '#92400E', border: '1.5px solid #FCD34D' }}>
              {noticedList.length} {noticedList.length === 1 ? 'thing' : 'things'} I noticed {nudgeOpen ? '▲' : '▼'}
            </button>
            {nudgeOpen && (
              <div className="mt-1 p-3 rounded-xl space-y-2" style={{ background: '#FFFBEB', border: '1.5px solid #FCD34D' }}>
                {noticedList.slice(0, 4).map(sg => (
                  <div key={sg.label} className="flex items-center justify-between gap-3">
                    <span className="text-xs" style={{ color: '#78350F' }}>{sg.why || sg.label}</span>
                    <button onClick={() => { setNudgeOpen(false); useSuggestion(sg) }}
                      className="px-3 py-1 rounded-full text-xs font-bold flex-shrink-0"
                      style={{ background: 'white', color: '#92400E', border: '1.5px solid #FCD34D' }}>
                      {sg.label}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Input */}
        <div className="flex gap-2 flex-shrink-0">
          <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.xlsx,.pdf,text/csv,application/pdf,image/*" className="hidden" onChange={handleFile} />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={loading}
            aria-label="Attach a file"
            title="Attach a sheet, a PDF, or a photo of a bill or stock list"
            className="px-4 py-4 rounded-2xl font-bold text-sm disabled:opacity-40 flex-shrink-0"
            style={{ background: '#EDE9FE', color: '#8B5CF6', border: '1.5px solid #C4B5FD' }}>
            <Paperclip size={18} />
          </button>
          <VoiceButton getText={() => input} setText={setInput} disabled={loading} />
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder="Ask a question, or tell me what to record..."
            className="flex-1 px-5 py-4 rounded-2xl text-base outline-none border border-gray-300 dark:border-white/20 focus:ring-2 focus:ring-violet-500 dark:bg-[#1a2740] dark:text-white"
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || loading}
            className="px-5 py-4 rounded-2xl text-white font-bold text-sm disabled:opacity-40 transition-opacity hover:opacity-90 flex-shrink-0"
            style={{ background: '#8B5CF6' }}>
            <Send size={18} />
          </button>
        </div>

      </div>

      <aside className="hidden xl:block w-72 flex-shrink-0 space-y-4 overflow-y-auto">
        <div className="rounded-2xl p-4" style={{ background: 'white', border: '1.5px solid #E2E8F0' }}>
          <p className="text-xs font-black uppercase tracking-wide mb-3" style={{ color: '#94A3B8' }}>Your dashboard</p>
          <div className="space-y-1.5">
            {[
              { href: '/dashboard', label: 'Full dashboard' },
              { href: '/reports', label: 'Reports' },
              { href: '/bi', label: 'BI dashboard' },
              { href: '/invoices', label: 'Invoices' },
              { href: '/crm', label: 'Leads & CRM' },
            ].map(l => (
              <a key={l.href} href={l.href}
                className="flex items-center gap-2 text-sm font-medium hover:opacity-80"
                style={{ color: '#8B5CF6' }}>
                <LayoutDashboard size={14} /> {l.label}
              </a>
            ))}
          </div>
        </div>
        <div className="rounded-2xl p-4" style={{ background: 'white', border: '1.5px solid #E2E8F0' }}>
          <p className="text-xs font-black uppercase tracking-wide mb-3" style={{ color: '#94A3B8' }}>Pinned answers</p>
          {pins.length === 0 ? (
            <p className="text-xs" style={{ color: '#94A3B8' }}>Ask something like "Who has not paid me?" and press Pin on the answer. It stays here.</p>
          ) : (
            <div className="space-y-1.5">
              {pins.map(id => (
                <button key={id} onClick={() => showPinned(id)}
                  className="w-full flex items-center gap-2 text-sm font-medium text-left hover:opacity-80"
                  style={{ color: '#1E293B' }}>
                  <Pin size={13} style={{ color: '#8B5CF6' }} /> {PIN_LABELS[id]}
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      </div>
    </Layout>
  )
}
