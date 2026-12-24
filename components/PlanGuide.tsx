import React from 'react'

/**
 * "Which plan is right for my business?" guide shown above the pricing cards.
 * Display only: it holds no prices and does not touch checkout or plan access.
 * Keep the plan names identical to the ones in lib/products.ts.
 */

type PlanKey = 'CRM Starter' | 'ERP Basic' | 'Business' | 'Complete ERP'

const PLAN_COLOR: Record<PlanKey, string> = {
  'CRM Starter': '#8B5CF6',
  'ERP Basic': '#F472B6',
  'Business': '#34D399',
  'Complete ERP': '#FBBF24',
}

const ROWS: { emoji: string; who: string; examples: string; plan: PlanKey; why: string }[] = [
  {
    emoji: '🤝',
    who: 'You only need to track leads and customers',
    examples: 'Consultants, freelancers, agents, small sales teams',
    plan: 'CRM Starter',
    why: 'Contacts, follow-ups and lead scoring. It does not include invoices or stock.',
  },
  {
    emoji: '💼',
    who: 'Service business that sends quotes and invoices',
    examples: 'Agencies, clinics, salons, schools, accountants, trainers',
    plan: 'ERP Basic',
    why: 'Quotes, invoices with GST or VAT, expenses, vendors and books that build themselves.',
  },
  {
    emoji: '🛒',
    who: 'Shop with a billing counter',
    examples: 'Grocery, cafe, ice-cream parlour, pharmacy, clothing, restaurant',
    plan: 'ERP Basic',
    why: 'Counter billing with cash, UPI and card in one bill, stock that drops with each sale, and items sold by weight.',
  },
  {
    emoji: '🏭',
    who: 'You make what you sell, or you pay staff',
    examples: 'Small factories, bakeries, workshops, businesses with a team',
    plan: 'Business',
    why: 'Everything in ERP Basic, plus bills of materials, production jobs, attendance, payroll and projects.',
  },
  {
    emoji: '👥',
    who: 'Your staff need their own logins',
    examples: 'Growing teams that want up to 5 people signed in',
    plan: 'Complete ERP',
    why: 'Everything in Business, plus team logins, priority support and early access to new features.',
  },
]

export default function PlanGuide() {
  return (
    <div className="max-w-6xl mx-auto mb-14">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-black mb-3" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
          Which plan is right for my business?
        </h2>
        <p className="text-sm max-w-2xl mx-auto" style={{ color: '#64748B' }}>
          Find your kind of business below. If you are between two plans, start with the smaller one. You can upgrade any time and keep all your data.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ROWS.map(r => (
          <div key={r.who} className="p-5 rounded-2xl flex flex-col gap-2"
            style={{ background: 'white', border: '2px solid #E2E8F0', boxShadow: '4px 4px 0px #F1F5F9' }}>
            <div className="flex items-start gap-3">
              <span className="text-2xl leading-none">{r.emoji}</span>
              <div className="flex-1">
                <p className="font-black text-sm" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>{r.who}</p>
                <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>{r.examples}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold" style={{ color: '#64748B' }}>Choose</span>
              <span className="px-3 py-1 rounded-full text-xs font-black"
                style={{ background: PLAN_COLOR[r.plan] + '26', color: '#1E293B', border: `2px solid ${PLAN_COLOR[r.plan]}` }}>
                {r.plan}
              </span>
            </div>
            <p className="text-xs" style={{ color: '#475569' }}>{r.why}</p>
          </div>
        ))}
      </div>

      <p className="text-center text-xs font-bold mt-5" style={{ color: '#64748B' }}>
        Quick rule: send invoices or run a counter, pick ERP Basic. Make things or pay staff, pick Business. Need staff logins, pick Complete ERP.
      </p>
    </div>
  )
}
