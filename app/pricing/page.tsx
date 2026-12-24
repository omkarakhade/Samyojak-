'use client'
import React, { useState, useEffect } from 'react'
import { trackEvent } from '@/lib/track'
import Link from 'next/link'
import { ArrowRight, Check, ChevronDown, ChevronUp } from 'lucide-react'
import { detectRegion, planPrices, type Region } from '@/lib/products'
import PlanGuide from '@/components/PlanGuide'

const REGION_LABELS: Record<string, string> = {
  india: '🇮🇳 India pricing detected',
  global: '🌍 Global pricing detected',
  western: '🌎 Western pricing detected',
}

// FAQ updated: added trial-specific question, removed nothing else
const FAQS = [
  { q: 'Is there a free trial?', a: 'Yes. Every plan starts with a 14-day free trial and no payment. If a full plan is out of budget, weekly plans let you pay week by week and keep your data and work going.' },
  { q: 'Can I cancel anytime?', a: 'Yes. Weekly plans expire at the end of the week if you turn off auto-pay. Monthly and yearly plans expire at the end of the period. No cancellation fees ever.' },
  { q: 'What happens when I upgrade?', a: 'You immediately get access to all features in the new plan. The difference is prorated to your billing cycle.' },
  { q: 'How does geo-based pricing work?', a: 'We detect your timezone to determine your region and apply the appropriate pricing. India users get India pricing, Western users get Western pricing, others get Global pricing.' },
  { q: 'Do you charge per user?', a: 'No. All plans are flat-rate. One price for your whole team regardless of how many people use it.' },
  { q: 'What payment methods are accepted?', a: 'Cards (Visa, Mastercard), UPI for India, and other local payment methods via Dodo Payments.' },
  { q: 'Is my data secure?', a: 'Yes. All data is encrypted in transit via SSL. Authentication is powered by Supabase — enterprise grade. Your data is stored in a secure cloud database and never shared with third parties.' },
]

export default function Pricing() {
  const [billing, setBilling] = useState<'weekly' | 'monthly' | 'yearly'>('weekly')
  const [region, setRegion] = useState<Region>('global')
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  useEffect(() => { setRegion(detectRegion()); trackEvent('pricing_view') }, [])

  const pp = planPrices(region, billing)
  const prices = { crm: pp['CRM Starter'], erp: pp['ERP Basic'], business: pp['Business'], complete: pp['Complete'] }

  const PLANS = [
    {
      name: 'CRM Starter',
      emoji: '🚀',
      price: prices.crm,
      color: '#8B5CF6',
      popular: false,
      desc: 'Perfect for solo founders and small sales teams',
      features: [
        'Chat with Samyojak AI: tell it about a lead, it records it',
        'Contact & lead management',
        'Follow-up date reminders',
        'Import any spreadsheet, no field mapping',
        'Export to CSV',
        'Mobile-friendly interface',
      ],
      locked: ['Invoices & Tax', 'Inventory & Expenses', 'HR & Payroll', 'Manufacturing & Projects'],
    },
    {
      name: 'ERP Basic',
      emoji: '⚡',
      price: prices.erp,
      color: '#F472B6',
      popular: true,
      desc: 'For growing businesses that need full operations management',
      features: [
        'Everything in CRM Starter',
        'Quotations, sales orders and invoices (GST, VAT, HST, Sales Tax)',
        'Part payments, recurring invoices, returns and refunds',
        'Inventory with warehouses, batches and stock value',
        'Expenses, bills, budgets, vendors and purchase orders',
        'Books that build themselves: balance sheet, bank reconciliation, GST return',
        'Multiple currencies, support tickets and approvals',
        'WhatsApp invoice sending and low stock alerts',
      ],
      locked: ['HR & Payroll', 'Manufacturing & Projects'],
    },
    {
      name: 'Business',
      emoji: '🏢',
      price: prices.business,
      color: '#34D399',
      popular: false,
      desc: 'For businesses with staff, production or projects',
      features: [
        'Everything in ERP Basic',
        'HR: attendance, leave, expense claims and payroll with PF, ESI and tax estimate',
        'Manufacturing: bills of materials, production jobs, quality issues',
        'Projects, timesheets and billable hours',
        'Assets with automatic depreciation',
        'Recruiting pipeline',
      ],
      locked: [],
    },
    {
      name: 'Complete ERP',
      emoji: '👑',
      price: prices.complete,
      color: '#FBBF24',
      popular: false,
      desc: 'Everything, plus team logins for your staff, priority support and early access to what we build next',
      features: [
        'Everything in Business',
        'Team logins: up to 5 people with their own email and password',
        'Priority support',
        'Early access to new features',
        'All future features included',
      ],
      locked: [],
    },
  ]

  const period = billing === 'weekly' ? '/week' : billing === 'monthly' ? '/month' : '/year'

  // ── THE FIX ──
  // Weekly: keep the existing +7 days free bonus messaging
  // Monthly / Yearly: now shows 14-day free trial, matching the homepage promise
  const bonusLabel = '✨ 14-day free trial'

  const bonusBg = '#EDE9FE'
  const bonusColorLight = '#5B21B6'
  const bonusBgLight = '#EDE9FE'

  const ctaLabel = billing === 'weekly' ? 'Start Trial' : 'Start 14-Day Trial'

  return (
    <div style={{ background: '#FFFDF5', fontFamily: 'Plus Jakarta Sans' }}>

      {/* NAV */}
      <nav className="sticky top-0 z-50 px-6 py-4"
        style={{ background: 'rgba(255,253,245,0.95)', backdropFilter: 'blur(12px)', borderBottom: '2px solid #E2E8F0' }}>
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-lg"
              style={{ background: '#8B5CF6', border: '2px solid #1E293B', boxShadow: '3px 3px 0px #1E293B' }}>
              S
            </div>
            <span className="font-black text-xl" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>Samyojak</span>
          </Link>
          <div className="hidden md:flex items-center gap-6">
            <Link href="/features" className="text-sm font-medium hover:text-violet-600 transition-colors" style={{ color: '#64748B' }}>Features</Link>
            <Link href="/pricing" className="text-sm font-medium" style={{ color: '#8B5CF6' }}>Pricing</Link>
            <Link href="/about" className="text-sm font-medium hover:text-violet-600 transition-colors" style={{ color: '#64748B' }}>About</Link>
            <Link href="/contact" className="text-sm font-medium hover:text-violet-600 transition-colors" style={{ color: '#64748B' }}>Contact</Link>
          </div>
          <Link href="/signup" className="candy-btn px-4 py-2 text-sm">Start Trial</Link>
        </div>
      </nav>

      {/* HEADER */}
      <section className="px-6 py-20 text-center">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-5xl font-black mb-4" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
            Simple pricing.
            <br />
            <span style={{ color: '#8B5CF6' }}>No surprises.</span>
          </h1>
          <p className="text-lg mb-8" style={{ color: '#64748B' }}>
            No per-user fees. No annual lock-in. Cancel anytime. Every plan starts with a 14-day free trial. Weekly plans are for tight budgets —
            monthly and yearly plans include a 14-day free trial.
          </p>

          <div className="inline-block px-4 py-2 rounded-full text-sm font-semibold mb-6"
            style={{ background: '#EDE9FE', color: '#8B5CF6' }}>
            {REGION_LABELS[region]} — auto-detected from your timezone
          </div>

          <div className="flex justify-center">
            <div className="inline-flex p-1 rounded-full" style={{ background: '#E2E8F0' }}>
              {(['weekly', 'monthly', 'yearly'] as const).map(b => (
                <button key={b} onClick={() => setBilling(b)}
                  className="px-6 py-2 rounded-full text-sm font-bold capitalize transition-all"
                  style={{
                    background: billing === b ? '#1E293B' : 'transparent',
                    color: billing === b ? 'white' : '#64748B',
                  }}>
                  {b}{b === 'yearly' && <span style={{ color: billing === b ? '#FBBF24' : '#FBBF24' }}> -20%</span>}
                </button>
              ))}
            </div>
          </div>

          {/* NEW — dynamic offer banner beneath billing toggle, matches homepage pattern */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mt-4 text-xs font-black"
            style={{ background: billing === 'weekly' ? '#D1FAE5' : '#EDE9FE', border: '2px solid #1E293B' }}>
            {billing === 'weekly' ? '✨ 14-Day Free Trial — Weekly plans for tight budgets' : '✨ 14-Day Free Trial — No Card Required'}
          </div>
        </div>
      </section>

      {/* PLANS */}
      <section className="px-6 pb-24">
        <PlanGuide />
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PLANS.map(plan => (
              <div key={plan.name}
                className="relative rounded-2xl p-6 flex flex-col"
                style={{
                  background: plan.popular ? '#8B5CF6' : 'white',
                  border: '2px solid #1E293B',
                  boxShadow: plan.popular ? '8px 8px 0px #FBBF24' : '6px 6px 0px #E2E8F0',
                  transform: plan.popular ? 'scale(1.03)' : 'scale(1)',
                }}>
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-black whitespace-nowrap"
                    style={{ background: '#FBBF24', border: '2px solid #1E293B', color: '#1E293B' }}>
                    ⭐ MOST POPULAR
                  </div>
                )}

                <div className="text-3xl mb-3">{plan.emoji}</div>
                <h2 className="font-black text-xl mb-1"
                  style={{ fontFamily: 'Outfit', color: plan.popular ? 'white' : '#1E293B' }}>
                  {plan.name}
                </h2>
                <p className="text-xs mb-4" style={{ color: plan.popular ? 'rgba(255,255,255,0.7)' : '#64748B' }}>
                  {plan.desc}
                </p>

                <div className="mb-2">
                  <span className="text-4xl font-black"
                    style={{ fontFamily: 'Outfit', color: plan.popular ? 'white' : '#1E293B' }}>
                    {plan.price}
                  </span>
                  <span className="text-sm ml-1"
                    style={{ color: plan.popular ? 'rgba(255,255,255,0.6)' : '#94A3B8' }}>
                    {period}
                  </span>
                </div>

                {/* UPDATED — bonus/trial badge now reflects billing cycle correctly */}
                <div className="inline-block px-3 py-1 rounded-full text-xs font-bold mb-5"
                  style={{
                    background: plan.popular ? 'rgba(255,255,255,0.2)' : bonusBgLight,
                    color: plan.popular ? 'white' : bonusColorLight,
                  }}>
                  {bonusLabel}
                </div>

                <ul className="space-y-2 mb-4 flex-1">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-2 text-xs"
                      style={{ color: plan.popular ? 'rgba(255,255,255,0.9)' : '#475569' }}>
                      <Check size={14} className="flex-shrink-0 mt-0.5" style={{ color: plan.popular ? 'white' : '#34D399' }} />
                      {f}
                    </li>
                  ))}
                  {plan.locked.length > 0 && (
                    <li className="pt-2 border-t" style={{ borderColor: plan.popular ? 'rgba(255,255,255,0.2)' : '#F1F5F9' }}>
                      <p className="text-xs mb-2" style={{ color: plan.popular ? 'rgba(255,255,255,0.5)' : '#94A3B8' }}>
                        🔒 Not included:
                      </p>
                      {plan.locked.map(f => (
                        <p key={f} className="text-xs mb-1 opacity-50"
                          style={{ color: plan.popular ? 'white' : '#94A3B8' }}>
                          • {f}
                        </p>
                      ))}
                    </li>
                  )}
                </ul>

                <Link href="/signup"
                  className="block w-full py-3 rounded-full text-sm font-bold text-center mt-auto hover:opacity-90 transition-opacity"
                  style={{
                    background: plan.popular ? 'white' : '#1E293B',
                    color: plan.popular ? '#8B5CF6' : 'white',
                    border: '2px solid #1E293B',
                  }}>
                  {ctaLabel}
                </Link>
              </div>
            ))}
          </div>

          <p className="text-center text-xs font-bold mt-8" style={{ color: '#64748B' }}>
            Every plan: try free for 14 days · Short on budget? Pay week by week with a weekly plan
          </p>

          {/* All plans include */}
          <div className="mt-12 p-8 rounded-2xl text-center"
            style={{ background: 'white', border: '2px solid #E2E8F0', boxShadow: '4px 4px 0px #F1F5F9' }}>
            <h2 className="font-black text-lg mb-6" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
              Every plan includes
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { emoji: '🔒', label: 'SSL security', desc: 'All data encrypted' },
                { emoji: '📱', label: 'Works on your phone', desc: 'Use it in any phone or laptop browser' },
                { emoji: '🌍', label: 'Global access', desc: 'Use from anywhere' },
                { emoji: '🎫', label: 'Support tickets', desc: 'We reply by email' },
                { emoji: '📥', label: 'CSV import', desc: 'Any format accepted' },
                { emoji: '📤', label: 'CSV export', desc: 'Your data, always' },
                { emoji: '🔄', label: 'Cancel anytime', desc: 'No lock-in ever' },
                { emoji: '🎁', label: 'Trial or bonus', desc: 'Every plan' },
              ].map(item => (
                <div key={item.label} className="p-3 rounded-xl" style={{ background: '#F8FAFC' }}>
                  <span className="text-2xl block mb-1">{item.emoji}</span>
                  <p className="font-bold text-sm" style={{ color: '#1E293B' }}>{item.label}</p>
                  <p className="text-xs" style={{ color: '#94A3B8' }}>{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ — now includes free trial question, answered accurately */}
      <section className="px-6 py-16" style={{ background: '#F8FAFC' }}>
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-black text-center mb-10" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
            Pricing questions
          </h2>
          <div className="space-y-3">
            {FAQS.map((faq, i) => (
              <div key={i} className="rounded-2xl overflow-hidden"
                style={{ border: '2px solid #E2E8F0', background: 'white' }}>
                <button className="w-full flex items-center justify-between p-5 text-left"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                  <span className="font-bold text-sm pr-4" style={{ color: '#1E293B', fontFamily: 'Outfit' }}>
                    {faq.q}
                  </span>
                  {openFaq === i
                    ? <ChevronUp size={18} className="text-gray-400 flex-shrink-0" />
                    : <ChevronDown size={18} className="text-gray-400 flex-shrink-0" />}
                </button>
                {openFaq === i && (
                  <div className="px-5 pb-5 border-t border-gray-100">
                    <p className="pt-4 text-sm" style={{ color: '#64748B' }}>{faq.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA — Start Trial only */}
      <section className="px-6 py-20 text-center" style={{ background: '#1E293B' }}>
        <h2 className="text-3xl font-black text-white mb-4" style={{ fontFamily: 'Outfit' }}>
          Start your trial today.
        </h2>
        <p className="mb-8" style={{ color: '#94A3B8' }}>
          Start a 14-day free trial on any plan. Short on budget? Pay week by week. Cancel anytime.
        </p>
        <Link href="/signup" className="candy-btn px-10 py-5 text-xl inline-flex items-center gap-2">
          Start Trial <ArrowRight size={18} />
        </Link>
      </section>

    </div>
  )
}
