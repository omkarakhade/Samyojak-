'use client'
import React, { useEffect, useState } from 'react'
import Layout from '@/components/Layout'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import {
  Users, FileText, Package, UserCheck, FolderOpen,
  Send, Star, TrendingUp, Lock,
  FileCheck, BarChart3, UserPlus, RefreshCw, BookOpen
} from 'lucide-react'
import { getPlanFromMetadata } from '@/lib/planAccess'
import OnboardingTour from '@/components/OnboardingTour'
import { trackEvent } from '@/lib/track'

const ADMIN_EMAIL = 'omkarakhade083@gmail.com'
const AI_PLANS = ['Complete']
const planOrder = ['CRM Starter', 'ERP Basic', 'Business', 'Complete']

export default function Dashboard() {
  const [user, setUser] = useState<any>(null)
  const [plan, setPlan] = useState<string>('No Plan')
  const [isAdmin, setIsAdmin] = useState(false)
  const [userId, setUserId] = useState('')
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [stats, setStats] = useState({
    leads: 0, invoices: 0, products: 0,
    employees: 0, projects: 0, quotations: 0, recruiting: 0,
    convertedLeads: 0, paidInvoices: 0, overdueInvoices: 0,
  })
  const [loading, setLoading] = useState(true)
  const [aiGreeting, setAiGreeting] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiInput, setAiInput] = useState('')
  const [aiReply, setAiReply] = useState('')
  const [aiChatLoading, setAiChatLoading] = useState(false)
  const router = useRouter()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUser(user)
      const userPlan = getPlanFromMetadata(user) || 'No Plan'
      setPlan(userPlan)
      const admin = user.email === ADMIN_EMAIL
      setIsAdmin(admin)
      setUserId(user.id)
      loadStats(user.id)
      const hasAI = AI_PLANS.includes(userPlan) || admin || user.user_metadata?.is_demo
      if (hasAI) loadAIGreeting(user.id)
    })
  }, [router])

  useEffect(() => {
    if (!user) return
    const seen = localStorage.getItem('samyojak_onboarding_done')
    if (!seen) setShowOnboarding(true)
  }, [user])

  const loadStats = async (uid: string) => {
    try {
      const modules = ['CRM', 'Invoices', 'Inventory', 'HR', 'Projects', 'Quotations', 'Recruiting']
      // One request for all modules (fewer round trips)
      const all = await fetch(`/api/universal-data?modules=${modules.join(',')}`).then(r => r.json())
      const byModule = all.modules || {}

      const [crm, inv, prod, hr, proj, quot, rec] = modules.map(
        m => byModule[m] || { records: [], total: 0 }
      )

      const crmRecords = crm.records || []
      const invRecords = inv.records || []

      const converted = crmRecords.filter((r: any) =>
        (r.data?.Status || r.data?.status || '').toLowerCase().includes('convert')
      ).length

      const paid = invRecords.filter((r: any) =>
        (r.data?.['Payment Status'] || r.data?.status || '').toLowerCase() === 'paid'
      ).length

      const overdue = invRecords.filter((r: any) =>
        (r.data?.['Payment Status'] || r.data?.status || '').toLowerCase().includes('overdue')
      ).length

      setStats({
        leads: crm.total || 0,
        invoices: inv.total || 0,
        products: prod.total || 0,
        employees: hr.total || 0,
        projects: proj.total || 0,
        quotations: quot.total || 0,
        recruiting: rec.total || 0,
        convertedLeads: converted,
        paidInvoices: paid,
        overdueInvoices: overdue,
      })
    } catch (e) {
      console.error('Stats error:', e)
    }
    setLoading(false)
  }

  const loadAIGreeting = async (uid: string) => {
    setAiLoading(true)
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'Give me a 2-sentence encouraging business overview and the single most important thing I should focus on today',
          userId: uid,
        }),
      })
      const data = await res.json()
      setAiGreeting(data.reply || '')
    } catch {
      setAiGreeting('🚀 Your ERP is ready! Import your data or add your first record to get started.')
    }
    setAiLoading(false)
  }

  const askAI = async () => {
    if (!aiInput.trim() || aiChatLoading) return
    const q = aiInput.trim()
    setAiInput('')
    setAiChatLoading(true)
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q, userId }),
      })
      const data = await res.json()
      setAiReply(data.reply || 'No response. Try again.')
    } catch {
      setAiReply('Connection error. Please try again.')
    }
    setAiChatLoading(false)
  }

  const canUseAI = AI_PLANS.includes(plan) || isAdmin || user?.user_metadata?.is_demo

  const greeting = () => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  }

  const planIndex = planOrder.indexOf(plan)

  // ALL modules including new ones
  const moduleCards = [
    { label: 'Leads', value: stats.leads, sub: `${stats.convertedLeads} converted`, icon: Users, color: '#4A38F2', bg: '#ECEAFE', path: '/crm' },
    { label: 'Quotations', value: stats.quotations, sub: 'sales quotes', icon: FileCheck, color: '#1F7A45', bg: '#E4F6D9', path: '/quotations', badge: '🆕' },
    { label: 'Invoices', value: stats.invoices, sub: `${stats.paidInvoices} paid`, icon: FileText, color: '#C0452E', bg: '#FBE6DF', path: '/invoices' },
    { label: 'Products', value: stats.products, sub: 'in inventory', icon: Package, color: '#B26A00', bg: '#FBEFD2', path: '/inventory' },
    { label: 'Employees', value: stats.employees, sub: 'team members', icon: UserCheck, color: '#1F7A45', bg: '#E4F6D9', path: '/hr' },
    { label: 'Candidates', value: stats.recruiting, sub: 'in pipeline', icon: UserPlus, color: '#4A38F2', bg: '#ECEAFE', path: '/recruiting', badge: '🆕' },
    { label: 'Projects', value: stats.projects, sub: 'being tracked', icon: FolderOpen, color: '#C0452E', bg: '#FBE6DF', path: '/projects' },
    { label: 'BI Charts', value: '↗', sub: 'live analytics', icon: BarChart3, color: '#B26A00', bg: '#FBEFD2', path: '/bi', badge: '🆕' },
  ]

  const quickActions = [
    { label: 'Add Lead', path: '/crm', color: '#4A38F2', bg: '#ECEAFE', emoji: '👥' },
    { label: 'New Quote', path: '/quotations', color: '#1F7A45', bg: '#E4F6D9', emoji: '📋' },
    { label: 'Invoice', path: '/invoices', color: '#C0452E', bg: '#FBE6DF', emoji: '📄' },
    { label: 'Inventory', path: '/inventory', color: '#B26A00', bg: '#FBEFD2', emoji: '📦' },
    { label: 'Hiring', path: '/recruiting', color: '#4A38F2', bg: '#ECEAFE', emoji: '🧑‍💼' },
    { label: 'BI Charts', path: '/bi', color: '#C0452E', bg: '#FBE6DF', emoji: '📊' },
  ]

  return (
    <Layout>
      <div className="space-y-6">

        {/* ONBOARDING TOUR */}
        {showOnboarding && (
          <OnboardingTour onDismiss={() => {
            setShowOnboarding(false)
            localStorage.setItem('samyojak_onboarding_done', '1')
            trackEvent('onboarding_completed')
          }} />
        )}

        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="lab mb-1">{greeting()}</div>
            <h2 className="serif text-[40px] sm:text-[52px] leading-[0.95] text-gray-900 dark:text-white">
              Namaste, <i>{user?.user_metadata?.full_name?.split(' ')[0] || 'there'}</i>
            </h2>
            <p className="text-sm mt-2" style={{ color: '#7A7466' }}>
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {isAdmin && (
              <a href="/admin"
                className="px-3 py-1.5 rounded-full text-xs font-black hover:opacity-80 transition-opacity"
                style={{ background: '#C0452E', color: 'white' }}>
                Admin Panel
              </a>
            )}
            <span className={`px-3 py-1.5 rounded-full text-xs font-bold ${
              plan === 'Complete' ? 'bg-[#14120F] text-white' :
              plan === 'Business' ? 'bg-[#E4F6D9] text-[#1F7A45]' :
              plan === 'ERP Basic' ? 'bg-[#FBEFD2] text-[#9A6A12]' :
              plan === 'CRM Starter' ? 'bg-[#ECEAFE] text-[#4A38F2]' :
              'bg-[#EFE9DA] text-[#6b665a]'
            }`}>
              {plan}
            </span>
            <button
              onClick={() => {
                localStorage.removeItem('samyojak_onboarding_done')
                setShowOnboarding(true)
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold hover:opacity-80 transition-opacity"
              style={{ background: '#ECEAFE', color: '#4A38F2' }}>
              <BookOpen size={12} /> Tour
            </button>
          </div>
        </div>

        {/* NEW FEATURES BANNER */}
        <div className="p-4 rounded-2xl"
          style={{ background: '#FCFAF4', border: '1px solid #E6DECD' }}>
          <p className="lab mb-3">Also inside</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { emoji: '📋', title: 'Sales Quotations', desc: 'Build quotes, PDF download', path: '/quotations', color: '#34D399' },
              { emoji: '📊', title: 'BI Dashboard', desc: 'Live charts all modules', path: '/bi', color: '#4A38F2' },
              { emoji: '🔄', title: 'Recurring Invoices', desc: 'Auto-billing on schedule', path: '/invoices', color: '#F472B6' },
              { emoji: '🧑‍💼', title: 'Recruiting', desc: 'Applied → Hired pipeline', path: '/recruiting', color: '#FBBF24' },
            ].map(f => (
              <a key={f.title} href={f.path}
                className="flex items-start gap-2 p-3 rounded-xl hover:opacity-80 transition-opacity cursor-pointer"
                style={{ background: '#fff', border: '1px solid #E6DECD' }}>
                <span className="text-lg flex-shrink-0">{f.emoji}</span>
                <div>
                  <p className="text-xs font-semibold" style={{ color: '#14120F' }}>{f.title}</p>
                  <p className="text-xs" style={{ color: '#7A7466' }}>{f.desc}</p>
                </div>
              </a>
            ))}
          </div>
        </div>

        {/* AI SECTION */}
        {canUseAI ? (
          <div className="rounded-2xl overflow-hidden"
            style={{ background: '#14120F', boxShadow: '0 30px 60px rgba(20,18,15,.22)' }}>
            <div className="p-5 sm:p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="orb w-11 h-11 flex-shrink-0" aria-hidden />
                <div>
                  <p className="serif text-[22px] leading-none text-white">
                    Ask your <i style={{ color: '#8BEA6B' }}>business</i>
                  </p>
                  <p className="text-xs mt-1" style={{ color: '#B9B4A6' }}>Reads your live data</p>
                </div>
                <div className="ml-auto flex items-center gap-1.5 flex-shrink-0">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: '#8BEA6B' }}></div>
                  <span className="text-xs" style={{ color: '#8BEA6B' }}>Live</span>
                </div>
              </div>

              {aiLoading ? (
                <div className="flex items-center gap-2 py-2 mb-4">
                  {[0, 150, 300].map(d => (
                    <div key={d} className="w-2 h-2 rounded-full bg-[#8BEA6B] animate-bounce"
                      style={{ animationDelay: `${d}ms` }} />
                  ))}
                  <span className="text-xs text-gray-500">Analyzing your data...</span>
                </div>
              ) : aiGreeting ? (
                <p className="text-sm leading-relaxed mb-4"
                  style={{ color: '#E8E3D6' }}>
                  {aiGreeting}
                </p>
              ) : null}

              {(aiReply || aiChatLoading) && (
                <div className="mb-4 p-3 rounded-xl text-sm leading-relaxed"
                  style={{ background: 'rgba(255,255,255,.07)', color: '#F4EFE4', border: '1px solid rgba(255,255,255,.14)' }}>
                  {aiChatLoading ? (
                    <div className="flex items-center gap-2">
                      {[0, 150, 300].map(d => (
                        <div key={d} className="w-2 h-2 rounded-full bg-[#8BEA6B] animate-bounce"
                          style={{ animationDelay: `${d}ms` }} />
                      ))}
                    </div>
                  ) : aiReply}
                </div>
              )}

              <div className="flex gap-2 mb-3">
                <input
                  value={aiInput}
                  onChange={e => setAiInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !e.shiftKey && askAI()}
                  placeholder="Ask AI about your business..."
                  className="flex-1 px-4 py-2.5 rounded-full text-sm outline-none"
                  style={{
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    color: 'white',
                  }}
                />
                <button
                  onClick={askAI}
                  disabled={aiChatLoading || !aiInput.trim()}
                  className="px-4 py-2 rounded-full font-bold text-sm disabled:opacity-40 flex-shrink-0"
                  style={{ background: '#8BEA6B', color: '#14120F' }}>
                  <Send size={16} />
                </button>
              </div>

              <div className="flex gap-2 flex-wrap">
                {['How are my leads?', 'Any overdue invoices?', 'Low stock alerts?', 'What to focus on today?'].map(q => (
                  <button key={q}
                    onClick={() => { setAiInput(q); setTimeout(() => askAI(), 50) }}
                    className="px-2 py-1 rounded-full text-xs font-medium hover:opacity-80 transition-opacity"
                    style={{
                      background: 'rgba(255,255,255,.08)',
                      color: '#E8E3D6',
                      border: '1px solid rgba(255,255,255,.16)',
                    }}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl overflow-hidden"
            style={{ background: '#14120F' }}>
            <div className="p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.16)' }}>
                <Lock size={20} style={{ color: '#8BEA6B' }} />
              </div>
              <div className="flex-1">
                <p className="serif text-[22px] leading-none text-white">
                  Ask your <i style={{ color: '#8BEA6B' }}>business</i>
                </p>
                <p className="text-sm mt-1" style={{ color: '#B9B4A6' }}>
                  Upgrade to Complete plan to unlock AI that reads your live data
                </p>
              </div>
              <a href="/pricing"
                className="px-4 py-2 rounded-full text-sm font-bold flex-shrink-0 hover:opacity-90 transition-opacity"
                style={{ background: '#8BEA6B', color: '#14120F' }}>
                Upgrade
              </a>
            </div>
          </div>
        )}

        {/* ALL MODULE STATS including new ones */}
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#4A38F2]"></div>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {moduleCards.map(m => (
              <a key={m.label} href={m.path}
                className="bcard block p-4 transition-transform hover:-translate-y-1 relative"
                style={{ borderRadius: 22 }}>
                {m.badge && (
                  <span className="absolute top-2 right-2 text-xs font-black px-1.5 py-0.5 rounded-full"
                    style={{ background: '#8BEA6B', color: '#14120F', fontSize: '9px' }}>
                    New
                  </span>
                )}
                <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3"
                  style={{ background: m.bg }}>
                  <m.icon size={18} style={{ color: m.color }} />
                </div>
                <p className="lab mb-1">
                  {m.label}
                </p>
                <p className="serif text-[40px] leading-none text-gray-900 dark:text-white">
                  {m.value}
                </p>
                <p className="text-xs mt-0.5" style={{ color: m.color }}>{m.sub}</p>
              </a>
            ))}
          </div>
        )}

        {/* Overdue alert */}
        {stats.overdueInvoices > 0 && (
          <div className="p-4 rounded-xl flex items-center gap-3"
            style={{ background: '#FBE6DF', border: '1px solid #E8B5A8' }}>
            <span className="text-lg">⚠️</span>
            <div>
              <p className="text-sm font-bold text-red-800">
                {stats.overdueInvoices} overdue invoice{stats.overdueInvoices > 1 ? 's' : ''}
              </p>
              <p className="text-xs text-red-600">Follow up on payments to maintain cash flow</p>
            </div>
            <a href="/invoices" className="ml-auto text-xs font-bold text-red-700 hover:underline">
              View →
            </a>
          </div>
        )}

        {/* Business Snapshot */}
        <div className="bcard p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={18} style={{ color: '#1F7A45' }} />
            <h3 className="serif text-[22px] text-gray-900 dark:text-white">
              Business Snapshot
            </h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              {
                label: 'Conversion Rate',
                value: stats.leads > 0 ? `${Math.round((stats.convertedLeads / stats.leads) * 100)}%` : '0%',
                color: '#4A38F2',
              },
              { label: 'Paid Invoices', value: `${stats.paidInvoices}/${stats.invoices}`, color: '#1F7A45' },
              {
                label: 'Overdue',
                value: stats.overdueInvoices,
                color: stats.overdueInvoices > 0 ? '#C0452E' : '#1F7A45',
              },
              { label: 'Team Size', value: stats.employees, color: '#B26A00' },
            ].map(s => (
              <div key={s.label} className="text-center">
                <p className="serif text-[36px] leading-none" style={{ color: s.color }}>
                  {s.value}
                </p>
                <p className="text-xs text-gray-500 mt-1">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Plan Progress */}
        {plan !== 'Complete' && !isAdmin && (
          <div className="bcard p-5">
            <div className="flex items-center gap-2 mb-3">
              <Star size={18} style={{ color: '#B26A00' }} />
              <h3 className="serif text-[22px] text-gray-900 dark:text-white">
                Upgrade Your Plan
              </h3>
            </div>
            <div className="flex items-center gap-1 mb-3 flex-wrap">
              {planOrder.map((p, i) => (
                <div key={p} className="flex items-center gap-1">
                  <div className={`px-2 py-1 rounded-full text-xs font-bold ${
                    i <= planIndex
                      ? 'bg-[#14120F] text-white'
                      : 'bg-gray-100 dark:bg-white/10 text-gray-400'
                  }`}>
                    {p}
                  </div>
                  {i < planOrder.length - 1 && (
                    <div className={`w-3 h-0.5 ${i < planIndex ? 'bg-[#14120F]' : 'bg-gray-200'}`} />
                  )}
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-400">
              Upgrade to{' '}
              <strong style={{ color: '#4A38F2' }}>{planOrder[planIndex + 1] || 'Complete'}</strong>
              {' '}to unlock AI assistant and more modules
            </p>
          </div>
        )}

        {/* Quick Actions */}
        <div>
          <h3 className="lab mb-3">
            Quick Actions
          </h3>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
            {quickActions.map(a => (
              <a key={a.label} href={a.path}
                className="block p-3 rounded-2xl text-center transition-transform hover:-translate-y-1"
                style={{ background: a.bg, border: '1px solid #E6DECD' }}>
                <span className="text-xl block mb-1">{a.emoji}</span>
                <span className="text-xs font-semibold" style={{ color: a.color }}>
                  {a.label}
                </span>
              </a>
            ))}
          </div>
        </div>

      </div>
    </Layout>
  )
}
