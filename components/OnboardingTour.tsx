'use client'
import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Users, FileText, Package, UserCheck, FolderOpen,
  BarChart3, Brain, FileCheck, RefreshCw, UserPlus,
  ArrowRight, X, Check, Upload, MessageCircle, Compass
} from 'lucide-react'

const AI_EXAMPLES = [
  'Show me my sales this month.',
  'Which customers have not paid?',
  'Which products are low in stock?',
  'Add a customer called Raj.',
]

const STEPS = [
  {
    step: 1,
    icon: Users,
    color: '#8B5CF6',
    bg: '#EDE9FE',
    title: 'Start with Leads',
    desc: 'Add your first lead manually or import your entire CRM from Zoho, Salesforce, or any CSV. Every column preserved.',
    action: 'Go to Leads',
    href: '/crm',
  },
  {
    step: 2,
    icon: FileCheck,
    color: '#34D399',
    bg: '#D1FAE5',
    title: 'Create a Quotation',
    desc: 'Build a professional sales quote with line items and tax. Download PDF or convert to invoice in one click.',
    action: 'Create Quote',
    href: '/quotations',
    badge: '🆕',
  },
  {
    step: 3,
    icon: FileText,
    color: '#F472B6',
    bg: '#FCE7F3',
    title: 'Send an Invoice',
    desc: 'Create an invoice with automatic GST, VAT, or HST calculation. Send via WhatsApp. Mark paid when collected.',
    action: 'Create Invoice',
    href: '/invoices',
  },
  {
    step: 4,
    icon: Package,
    color: '#FBBF24',
    bg: '#FEF3C7',
    title: 'Add Your Products',
    desc: 'Track inventory with auto QR codes, low stock alerts, and reorder levels. Import from any POS or Excel.',
    action: 'Add Product',
    href: '/inventory',
  },
  {
    step: 5,
    icon: UserCheck,
    color: '#34D399',
    bg: '#D1FAE5',
    title: 'Set Up Your Team',
    desc: 'Add employees, salaries, departments. Total payroll calculated automatically. Import from any HR software.',
    action: 'Add Employee',
    href: '/hr',
  },
  {
    step: 6,
    icon: UserPlus,
    color: '#8B5CF6',
    bg: '#EDE9FE',
    title: 'Track Hiring',
    desc: 'Manage candidates from Applied to Hired with a visual Kanban pipeline. Never lose track of a great candidate.',
    action: 'Open Recruiting',
    href: '/recruiting',
    badge: '🆕',
  },
  {
    step: 7,
    icon: FolderOpen,
    color: '#F472B6',
    bg: '#FCE7F3',
    title: 'Manage Projects',
    desc: 'Track client projects with deadlines and status columns — Planning, In Progress, Review, Done.',
    action: 'Open Projects',
    href: '/projects',
  },
  {
    step: 8,
    icon: BarChart3,
    color: '#8B5CF6',
    bg: '#EDE9FE',
    title: 'View BI Dashboard',
    desc: 'Live charts across all modules — revenue trends, pipeline, payroll, inventory stock levels.',
    action: 'View Charts',
    href: '/bi',
    badge: '🆕',
  },
  {
    step: 9,
    icon: Brain,
    color: '#FBBF24',
    bg: '#FEF3C7',
    title: 'Ask AI About Your Business',
    desc: 'AI reads your live data and answers specific questions. "Which leads need follow-up?" "Any overdue invoices?"',
    action: 'Open Dashboard',
    href: '/dashboard',
    planRequired: 'Complete',
  },
]

interface Props {
  onDismiss: () => void
}

export default function OnboardingTour({ onDismiss }: Props) {
  const [currentStep, setCurrentStep] = useState(0)
  const [completed, setCompleted] = useState<number[]>([])
  const [mode, setMode] = useState<'start' | 'tour'>('start')

  const step = STEPS[currentStep]
  const isLast = currentStep === STEPS.length - 1

  if (mode === 'start') {
    return (
      <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-[#1a2740] rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
          style={{ border: '2px solid #1E293B', boxShadow: '8px 8px 0px #8B5CF6' }}>
          <div className="flex items-start justify-between p-5 border-b border-gray-100 dark:border-white/10">
            <div>
              <h3 className="font-black text-xl dark:text-white" style={{ fontFamily: 'Outfit' }}>Welcome to Samyojak</h3>
              <p className="text-sm mt-1" style={{ color: '#64748B' }}>Pick a starting point. You can skip this any time.</p>
            </div>
            <button onClick={onDismiss} aria-label="Skip"
              className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 transition-colors">
              <X size={18} className="text-gray-400" />
            </button>
          </div>
          <div className="p-5 space-y-3">
            <Link href="/migration" onClick={onDismiss}
              className="flex items-center gap-3 p-4 rounded-xl hover:bg-violet-50 dark:hover:bg-white/5 transition-colors"
              style={{ border: '2px solid #E2E8F0' }}>
              <Upload size={22} style={{ color: '#8B5CF6' }} />
              <div>
                <p className="font-black text-sm dark:text-white">Import my spreadsheet</p>
                <p className="text-xs" style={{ color: '#64748B' }}>Bring Excel or CSV data. You see a preview first.</p>
              </div>
            </Link>
            <button onClick={onDismiss}
              className="w-full text-left flex items-center gap-3 p-4 rounded-xl hover:bg-violet-50 dark:hover:bg-white/5 transition-colors"
              style={{ border: '2px solid #E2E8F0' }}>
              <FileText size={22} style={{ color: '#34D399' }} />
              <div>
                <p className="font-black text-sm dark:text-white">Start with an empty workspace</p>
                <p className="text-xs" style={{ color: '#64748B' }}>Add your first customer or invoice yourself.</p>
              </div>
            </button>
            <button onClick={() => setMode('tour')}
              className="w-full text-left flex items-center gap-3 p-4 rounded-xl hover:bg-violet-50 dark:hover:bg-white/5 transition-colors"
              style={{ border: '2px solid #E2E8F0' }}>
              <Compass size={22} style={{ color: '#F472B6' }} />
              <div>
                <p className="font-black text-sm dark:text-white">Show me around</p>
                <p className="text-xs" style={{ color: '#64748B' }}>A short tour of what each part does.</p>
              </div>
            </button>
            <div className="p-4 rounded-xl" style={{ background: '#F5F3FF' }}>
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wide mb-2" style={{ color: '#8B5CF6' }}>
                <MessageCircle size={14} /> Try asking the assistant
              </p>
              <ul className="space-y-1">
                {AI_EXAMPLES.map(e => (
                  <li key={e} className="text-sm" style={{ color: '#475569' }}>&ldquo;{e}&rdquo;</li>
                ))}
              </ul>
              <p className="text-xs mt-2" style={{ color: '#64748B' }}>It shows a preview and waits for your approval before it adds or changes anything.</p>
            </div>
            <button onClick={onDismiss} className="w-full text-sm font-medium py-2" style={{ color: '#64748B' }}>
              Skip for now
            </button>
          </div>
        </div>
      </div>
    )
  }

  const markComplete = () => {
    if (!completed.includes(currentStep)) {
      setCompleted(prev => [...prev, currentStep])
    }
    if (!isLast) setCurrentStep(prev => prev + 1)
    else onDismiss()
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#1a2740] rounded-2xl w-full max-w-lg"
        style={{ border: '2px solid #1E293B', boxShadow: '8px 8px 0px #8B5CF6' }}>

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-white/10">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-gray-400">
              Getting Started — {currentStep + 1} of {STEPS.length}
            </p>
            <h3 className="font-black text-lg dark:text-white" style={{ fontFamily: 'Outfit' }}>
              Welcome to Samyojak
            </h3>
          </div>
          <button onClick={onDismiss}
            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 transition-colors">
            <X size={18} className="text-gray-400" />
          </button>
        </div>

        {/* Step dots */}
        <div className="flex gap-1.5 px-5 pt-4">
          {STEPS.map((_, i) => (
            <div key={i}
              onClick={() => setCurrentStep(i)}
              className="flex-1 h-1.5 rounded-full cursor-pointer transition-all"
              style={{
                background: completed.includes(i) ? '#34D399' : i === currentStep ? '#8B5CF6' : '#E2E8F0',
              }} />
          ))}
        </div>

        {/* Step content */}
        <div className="p-6">
          <div className="flex items-start gap-4 mb-6">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{ background: step.bg, border: `2px solid ${step.color}` }}>
              <step.icon size={26} style={{ color: step.color }} />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h4 className="font-black text-xl dark:text-white" style={{ fontFamily: 'Outfit' }}>
                  {step.title}
                </h4>
                {step.badge && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-black"
                    style={{ background: '#D1FAE5', color: '#065F46' }}>
                    {step.badge}
                  </span>
                )}
                {step.planRequired && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-black"
                    style={{ background: '#FEF3C7', color: '#92400E' }}>
                    Complete plan
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed" style={{ color: '#64748B' }}>
                {step.desc}
              </p>
            </div>
          </div>

          {/* Completed steps */}
          {completed.length > 0 && (
            <div className="mb-4 p-3 rounded-xl"
              style={{ background: '#F0FDF4', border: '1.5px solid #34D399' }}>
              <p className="text-xs font-bold text-green-700 mb-1">✅ Completed so far:</p>
              <div className="flex flex-wrap gap-1">
                {completed.map(i => (
                  <span key={i} className="text-xs text-green-600 flex items-center gap-0.5">
                    <Check size={10} /> {STEPS[i].title}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3">
            {currentStep > 0 && (
              <button onClick={() => setCurrentStep(prev => prev - 1)}
                className="px-4 py-2.5 border border-gray-300 dark:border-white/20 rounded-xl text-sm font-medium hover:bg-gray-50 dark:hover:bg-white/10 transition-colors dark:text-white">
                ← Back
              </button>
            )}
            <Link href={step.href}
              onClick={markComplete}
              className="flex-1 py-2.5 rounded-xl text-sm font-black text-white flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
              style={{ background: step.color }}>
              {step.action} <ArrowRight size={16} />
            </Link>
            <button onClick={markComplete}
              className="px-4 py-2.5 border border-gray-300 dark:border-white/20 rounded-xl text-sm font-medium hover:bg-gray-50 dark:hover:bg-white/10 transition-colors dark:text-white">
              {isLast ? 'Finish' : 'Skip →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
