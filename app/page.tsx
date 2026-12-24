'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import HeroDemo from '@/components/HeroDemo'
import PlanGuide from '@/components/PlanGuide'
import { trackEvent } from '@/lib/track'
import { detectRegion, planPrices, type Region } from '@/lib/products'
import {
  ArrowRight, Check, Brain, Users, FileText, Package, UserCheck,
  FolderOpen, BarChart3, Globe, Zap, ChevronDown, ChevronUp,
  Building2, Stethoscope, ShoppingBag, Factory,
  GraduationCap, Truck, Code, UtensilsCrossed, Menu, X,
  Scissors, HomeIcon, Briefcase, Car, Dumbbell, Camera,
  Wallet, ShieldCheck, MessageCircle, Upload, ShoppingCart,
} from 'lucide-react'

const FEATURES = [
  { icon: ShoppingCart, title: 'A billing counter for your shop', desc: 'Tap items, split the bill across cash, UPI and card, sell by weight, and print or WhatsApp the receipt. Stock drops with every sale.', color: '#F472B6', bg: '#FCE7F3' },
  { icon: Brain, title: 'A chat that does the work', desc: 'Ask who has not paid, add a lead, record a sale. You see a preview and approve every change.', color: '#8B5CF6', bg: '#EDE9FE' },
  { icon: Upload, title: 'Bring any spreadsheet', desc: 'Excel, CSV or PDF imported with your own column names. Preview first, nothing saves until you say so.', color: '#F472B6', bg: '#FCE7F3' },
  { icon: FileText, title: 'Tax that fits your country', desc: 'The tax follows your invoice currency: GST, VAT or sales tax. You can change the rate any time.', color: '#FBBF24', bg: '#FEF3C7' },
  { icon: Package, title: 'Stock that moves by itself', desc: 'A sale takes stock off, a purchase adds it. Warehouses, batches, expiry dates and low-stock warnings.', color: '#34D399', bg: '#D1FAE5' },
  { icon: BarChart3, title: 'Books kept for you', desc: 'Double-entry books are written as you work. Ask for a balance sheet, trial balance or cash position.', color: '#8B5CF6', bg: '#EDE9FE' },
  { icon: Wallet, title: 'Expenses, bills and profit', desc: 'Record what you spend, track bills to pay, and ask for profit by month.', color: '#F472B6', bg: '#FCE7F3' },
  { icon: Users, title: 'CRM with lead scoring', desc: 'Leads, follow-ups and a pipeline. Ask which leads to call first and why.', color: '#FBBF24', bg: '#FEF3C7' },
  { icon: Factory, title: 'Make what you sell', desc: 'Bills of materials and production jobs use up the parts and add finished goods to stock.', color: '#34D399', bg: '#D1FAE5' },
  { icon: Truck, title: 'Quotes, orders and purchases', desc: 'Turn a quote into an invoice, keep sales orders, receive purchase orders and bill regular clients automatically.', color: '#8B5CF6', bg: '#EDE9FE' },
  { icon: UserCheck, title: 'Payroll and attendance', desc: 'Attendance, leave, expense claims and a monthly payroll run, with a clear record of who was paid.', color: '#F472B6', bg: '#FCE7F3' },
  { icon: Globe, title: 'Bank matching and budgets', desc: 'Match your bank statement to your records and see budget against actual spending.', color: '#FBBF24', bg: '#FEF3C7' },
  { icon: FolderOpen, title: 'Projects on a board', desc: 'Client projects with status and deadlines, shown as a simple board you can move.', color: '#34D399', bg: '#D1FAE5' },
  { icon: Package, title: 'QR labels for products', desc: 'Print QR labels for your stock from the Inventory page, no second app needed.', color: '#8B5CF6', bg: '#EDE9FE' },
  { icon: Brain, title: 'It learns how you work', desc: 'Tell it your habits once and it remembers. It asks the few details a good clerk would ask, once.', color: '#F472B6', bg: '#FCE7F3' },
  { icon: MessageCircle, title: 'Payment reminders on WhatsApp', desc: 'Overdue invoices come with a ready message. One tap opens it in WhatsApp.', color: '#FBBF24', bg: '#FEF3C7' },
  { icon: ShieldCheck, title: 'Activity log and undo', desc: 'See everything the assistant added or changed, who approved it, and undo it.', color: '#34D399', bg: '#D1FAE5' },
]

const BUSINESS_TYPES = [
  { icon: ShoppingBag, name: 'Retail & Trading', desc: 'Inventory, invoicing, customer tracking', color: '#8B5CF6' },
  { icon: Factory, name: 'Manufacturing', desc: 'Production, stock, supplier management', color: '#F472B6' },
  { icon: Stethoscope, name: 'Healthcare & Clinics', desc: 'Patients, appointments, billing', color: '#34D399' },
  { icon: GraduationCap, name: 'Schools & Training', desc: 'Students, fees, staff management', color: '#FBBF24' },
  { icon: Building2, name: 'Agencies & Consultants', desc: 'Clients, projects, invoices, team', color: '#8B5CF6' },
  { icon: Truck, name: 'Logistics & Delivery', desc: 'Fleet, shipments, tracking, billing', color: '#F472B6' },
  { icon: UtensilsCrossed, name: 'Restaurants & Food', desc: 'Orders, inventory, staff, billing', color: '#34D399' },
  { icon: Code, name: 'SaaS & Tech', desc: 'Leads, subscriptions, projects, team', color: '#FBBF24' },
  { icon: Scissors, name: 'Salons & Spas', desc: 'Appointments, staff, inventory, billing', color: '#8B5CF6' },
  { icon: HomeIcon, name: 'Real Estate', desc: 'Property leads, client management, invoicing', color: '#F472B6' },
  { icon: Briefcase, name: 'Legal & Accounting', desc: 'Client cases, billing, document tracking', color: '#34D399' },
  { icon: Car, name: 'Automotive Services', desc: 'Service records, inventory, customer follow-ups', color: '#FBBF24' },
  { icon: Dumbbell, name: 'Gyms & Fitness', desc: 'Member management, billing, staff scheduling', color: '#8B5CF6' },
  { icon: Camera, name: 'Event & Media', desc: 'Client bookings, project tracking, invoicing', color: '#F472B6' },
]

const FAQS = [
  { q: 'Does Samyojak work for my type of business?', a: 'Yes. Samyojak adapts to your business — not the other way around. Whether you run a clinic, retail shop, agency, school, salon, or manufacturing unit, Samyojak works with your existing data format.' },
  { q: 'Can I import my data from any existing ERP or spreadsheet?', a: 'Yes. Upload any CSV file from any ERP system. Samyojak reads your column names as-is and stores everything without forcing you to rename or restructure your data.' },
  { q: 'Does it support GST, VAT, and other taxes?', a: 'Yes. Universal tax engine supports GST for India, VAT for UK, Germany, UAE, HST for Canada, Sales Tax for US, and 10+ more countries. Switch between them per invoice.' },
  { q: 'Can I cancel anytime?', a: 'Yes. Weekly plans expire at the end of the week if you turn off auto-pay. No cancellation fees. No lock-in ever.' },
  { q: 'Do you charge per user?', a: 'No per-user fees. Each plan is one flat price for your business.' },
  { q: 'Does the AI actually read my real data?', a: 'Yes. The assistant reads your live records for the modules in your plan, and the numbers in its answers are calculated from your data, not guessed. When it wants to add or change something, it shows a preview and waits for your approval, and you can undo it.' },
  { q: 'Can the assistant change my data without asking?', a: 'No. It shows what it is about to add or change and waits for you to confirm. Every confirmed change goes into an activity log, and you can undo it from the chat.' },
  { q: 'What happens after my free trial?', a: 'Every plan starts with a 14-day free trial and no payment. When it ends, pick a plan on the pricing page to keep going. Weekly plans are there if you want to pay week by week.' },
  { q: 'Do I need technical knowledge?', a: 'No. You can upload your spreadsheet and ask in plain words, like a chat. You see a preview before anything is saved.' },
  { q: 'Is my data secure?', a: 'Yes. All data is encrypted in transit. Authentication is handled by Supabase — enterprise grade security. Your data is stored securely and never shared.' },
]

type BillingCycle = 'weekly' | 'monthly' | 'yearly'


const REGION_NOTES: Record<Region, string> = {
  india: 'India pricing',
  global: 'Global pricing',
  western: 'Western pricing',
}

const PERIOD_LABEL: Record<BillingCycle, string> = {
  weekly: 'wk',
  monthly: 'mo',
  yearly: 'yr',
}

const BONUS_LABEL: Record<BillingCycle, { label: string; hasTrial: boolean }> = {
  weekly: { label: '14-day free trial', hasTrial: true },
  monthly: { label: '14-day free trial', hasTrial: true },
  yearly: { label: '14-day free trial', hasTrial: true },
}

interface PlanDefinition {
  key: 'starter' | 'basic' | 'business' | 'complete'
  name: string
  emoji: string
  popular: boolean
  features: string[]
  locked: string[]
}

const PLAN_DEFINITIONS: PlanDefinition[] = [
  {
    key: 'starter',
    name: 'CRM Starter',
    emoji: '🚀',
    popular: false,
    features: ['CRM with AI lead scoring', 'Contact management', 'Follow-up reminders', 'Import & Export CSV', 'Support tickets', 'Mobile-friendly'],
    locked: ['Invoices', 'Inventory', 'HR', 'Projects'],
  },
  {
    key: 'basic',
    name: 'ERP Basic',
    emoji: '⚡',
    popular: true,
    features: ['Everything in CRM Starter', 'Universal tax invoicing', 'Inventory + free QR codes', 'WhatsApp invoice sending', 'GST Reports'],
    locked: ['HR & Payroll', 'Projects'],
  },
  {
    key: 'business',
    name: 'Business',
    emoji: '🏢',
    popular: false,
    features: ['Everything in ERP Basic', 'HR & Payroll management', 'Project management Kanban', 'Team management', 'Advanced reports'],
    locked: [],
  },
  {
    key: 'complete',
    name: 'Complete ERP',
    emoji: '👑',
    popular: false,
    features: ['Everything in Business', 'Team logins for up to 5 people', 'Priority support', 'All future features'],
    locked: [],
  },
]

export default function Home() {
  const [billing, setBilling] = useState<BillingCycle>('weekly')
  const [region, setRegion] = useState<Region>('global')
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const [mounted, setMounted] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)

  useEffect(() => {
    setRegion(detectRegion())
    setMounted(true)
  }, [])

  const pp = planPrices(region, billing)
  const currentPrices = { starter: pp['CRM Starter'], basic: pp['ERP Basic'], business: pp['Business'], complete: pp['Complete'] }
  const currentBonus = BONUS_LABEL[billing]
  const currentPeriod = PERIOD_LABEL[billing]

  const navLinks = [
    { href: '/features', label: 'Features' },
    { href: '/industries', label: 'Industries' },
    { href: '/pricing', label: 'Pricing' },
    { href: '/about', label: 'About' },
    { href: '/contact', label: 'Contact' },
  ]

  return (
    <div style={{ background: '#FFFDF5', fontFamily: 'Plus Jakarta Sans' }}>

      {/* NAV */}
      <nav className="sticky top-0 z-50 px-6 py-4"
        style={{ background: 'rgba(255,253,245,0.97)', backdropFilter: 'blur(12px)', borderBottom: '2px solid #E2E8F0' }}>
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-lg"
              style={{ background: '#8B5CF6', border: '2px solid #1E293B', boxShadow: '3px 3px 0px #1E293B' }}>
              S
            </div>
            <span className="font-black text-xl" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>Samyojak</span>
          </Link>

          <div className="hidden md:flex items-center gap-6">
            {navLinks.map(l => (
              <Link key={l.href} href={l.href}
                className="text-sm font-medium hover:text-violet-600 transition-colors"
                style={{ color: '#64748B' }}>
                {l.label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <Link href="/login" className="outline-btn px-4 py-2 text-sm hidden md:block">Sign In</Link>
            <Link href="/signup" className="candy-btn px-4 py-2 text-sm hidden md:block">Start Trial</Link>
            <button
              onClick={() => setMobileMenu(!mobileMenu)}
              className="md:hidden p-2 rounded-xl hover:bg-gray-100 transition-colors"
              style={{ border: '2px solid #E2E8F0' }}>
              {mobileMenu ? <X size={20} style={{ color: '#1E293B' }} /> : <Menu size={20} style={{ color: '#1E293B' }} />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="md:hidden mt-3 pb-4 border-t border-gray-100">
            <div className="flex flex-col gap-1 pt-4 px-2">
              {navLinks.map(l => (
                <Link key={l.href} href={l.href}
                  onClick={() => setMobileMenu(false)}
                  className="px-4 py-3 rounded-xl text-sm font-medium hover:bg-violet-50 transition-colors"
                  style={{ color: '#1E293B' }}>
                  {l.label}
                </Link>
              ))}
              <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
                <Link href="/login" onClick={() => setMobileMenu(false)}
                  className="flex-1 text-center py-3 rounded-xl text-sm font-bold border-2"
                  style={{ border: '2px solid #1E293B', color: '#1E293B' }}>
                  Sign In
                </Link>
                <Link href="/signup" onClick={() => setMobileMenu(false)}
                  className="candy-btn flex-1 text-center py-3 text-sm">
                  Start Trial
                </Link>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* HERO */}
      <section className="relative px-6 py-20 md:py-24 overflow-hidden"
        style={{ background: '#FFFDF5' }}>

        <div className="absolute inset-0 pointer-events-none" style={{
          backgroundImage: 'radial-gradient(circle, #8B5CF620 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }} />
        <div className="absolute top-10 right-10 w-72 h-72 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, #EDE9FE 0%, transparent 70%)', filter: 'blur(60px)' }} />
        <div className="absolute bottom-10 left-10 w-64 h-64 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, #FCE7F3 0%, transparent 70%)', filter: 'blur(60px)' }} />

        <div className="max-w-6xl mx-auto relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">

            <div className="text-center lg:text-left">
              <div
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full mb-6 text-sm font-semibold transition-all duration-700 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                style={{ background: 'white', border: '2px solid #8B5CF6', color: '#8B5CF6', boxShadow: '3px 3px 0px #8B5CF6', transitionDelay: '100ms' }}>
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
                AI assistant · Any spreadsheet · Any country
              </div>

              <h1
                className={`font-black leading-tight mb-6 transition-all duration-700 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}
                style={{ fontFamily: 'Outfit', fontSize: 'clamp(2.4rem, 5.5vw, 4rem)', color: '#1E293B', transitionDelay: '200ms' }}>
                Your entire business.
                <br />
                <span style={{
                  background: 'linear-gradient(135deg, #8B5CF6 0%, #F472B6 50%, #FBBF24 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                }}>
                  One workspace that adjusts to you.
                </span>
              </h1>

              <p
                className={`text-lg md:text-xl mb-8 max-w-xl mx-auto lg:mx-0 transition-all duration-700 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}
                style={{ color: '#64748B', lineHeight: 1.6, transitionDelay: '300ms' }}>
                Run your office, shop counter or workshop from one place: customers, sales, invoices, stock, HR and projects.
                Bring your own spreadsheet, ask the assistant in plain words, and approve every change before it happens.
              </p>

              <div
                className={`flex flex-col sm:flex-row gap-4 justify-center lg:justify-start mb-10 transition-all duration-700 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}
                style={{ transitionDelay: '400ms' }}>
                <Link href="/signup" onClick={() => trackEvent('hero_cta_click')}
                  className="inline-flex items-center justify-center gap-3 px-9 py-5 rounded-full font-black text-lg transition-all hover:scale-105"
                  style={{
                    background: 'linear-gradient(135deg, #8B5CF6, #7C3AED)',
                    color: 'white',
                    boxShadow: '0 8px 32px rgba(139,92,246,0.35), 4px 4px 0px #1E293B',
                    fontFamily: 'Outfit',
                  }}>
                  Start Free Trial <ArrowRight size={22} />
                </Link>
                <a href="#how-it-works" onClick={() => trackEvent('how_it_works_click')}
                  className="inline-flex items-center justify-center gap-2 px-8 py-5 rounded-full font-black text-lg transition-all hover:bg-white"
                  style={{ border: '2px solid #1E293B', color: '#1E293B', fontFamily: 'Outfit' }}>
                  See How It Works
                </a>
              </div>

              <p className="text-sm mb-6 text-center lg:text-left" style={{ color: '#64748B' }}>
                No setup project. Upload your spreadsheet, check the preview and get started.
              </p>

              <div
                className={`flex flex-wrap gap-3 justify-center lg:justify-start transition-all duration-700 ${mounted ? 'opacity-100' : 'opacity-0'}`}
                style={{ transitionDelay: '500ms' }}>
                {[
                  { label: `Weekly plans from ${planPrices(region, 'weekly')['CRM Starter']}`, color: '#8B5CF6', bg: '#EDE9FE' },
                  { label: '14-day free trial on every plan', color: '#34D399', bg: '#D1FAE5' },
                  { label: 'Cancel anytime', color: '#F472B6', bg: '#FCE7F3' },
                ].map(t => (
                  <span key={t.label}
                    className="px-4 py-1.5 rounded-full text-xs font-semibold"
                    style={{ background: t.bg, color: t.color, border: `1.5px solid ${t.color}30` }}>
                    ✦ {t.label}
                  </span>
                ))}
              </div>
            </div>

            <div
              className={`relative transition-all duration-1000 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
              style={{ transitionDelay: '600ms' }}>

              <HeroDemo />

              <div className="absolute -bottom-4 left-8 right-8 h-8 rounded-full pointer-events-none"
                style={{ background: 'rgba(139,92,246,0.1)', filter: 'blur(16px)' }} />
            </div>
          </div>
        </div>
      </section>

      {/* MARQUEE */}
      <div className="overflow-hidden py-4" style={{ background: '#1E293B' }}>
        <div className="flex gap-8 marquee-track whitespace-nowrap">
          {[...Array(3)].map((_, i) =>
            ['Adjusts to you', 'Shop billing counter', 'Split payments: cash, UPI, card', 'Approve every change', 'Undo anything', 'Import Excel, CSV or PDF', 'CRM and lead scoring', 'Invoicing and tax', 'Books and balance sheet', 'Stock and warehouses', 'Manufacturing', 'Payroll and attendance', 'Inventory + QR'].map(f => (
              <span key={`${i}-${f}`} className="text-white/70 text-sm font-medium px-4">⚡ {f}</span>
            ))
          )}
        </div>
      </div>

      {/* PROBLEM */}
      <section className="px-6 py-20" style={{ background: '#FFFDF5' }}>
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-black text-center mb-4" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
            Your business shouldn&apos;t be scattered across different tools.
          </h2>
          <p className="text-center mb-10 max-w-2xl mx-auto" style={{ color: '#64748B' }}>
            Most small businesses run on a mix of sheets, apps and memory. Samyojak puts it in one place.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {[
              'Customer details live in spreadsheets',
              'Invoices are made somewhere else',
              'Stock is counted by hand',
              'Projects sit in another app',
              'Reports are put together manually',
              'Hours go into repeat admin work',
            ].map(p => (
              <div key={p} className="flex items-start gap-3 p-4 rounded-2xl bg-white"
                style={{ border: '2px solid #E2E8F0' }}>
                <span className="text-red-400 font-black flex-shrink-0">✗</span>
                <span className="text-sm font-medium" style={{ color: '#475569' }}>{p}</span>
              </div>
            ))}
          </div>
          <div className="p-6 rounded-2xl text-center"
            style={{ background: '#EDE9FE', border: '2px solid #8B5CF6', boxShadow: '6px 6px 0px #8B5CF6' }}>
            <p className="font-black text-lg" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
              Samyojak keeps customers, sales, invoices, stock, people and projects together, so one change shows up everywhere.
            </p>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="px-6 py-20" style={{ background: '#F8FAFC' }}>
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-black text-center mb-10" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
            How Samyojak works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
            {[
              { n: '1', t: 'Bring your data', d: 'Upload an Excel, CSV or PDF file. Your own column names stay as they are, and you see a preview first.' },
              { n: '2', t: 'Work from one place', d: 'Customers, invoices, stock, HR and projects share one workspace on the plan you choose.' },
              { n: '3', t: 'Ask and approve', d: 'Ask in plain words. For anything that adds or changes records, you see a preview and approve it.' },
            ].map(s => (
              <div key={s.n} className="p-6 rounded-2xl bg-white"
                style={{ border: '2px solid #1E293B', boxShadow: '5px 5px 0px #E2E8F0' }}>
                <div className="w-10 h-10 rounded-full flex items-center justify-center font-black text-white mb-4"
                  style={{ background: '#8B5CF6', border: '2px solid #1E293B' }}>{s.n}</div>
                <h3 className="font-black text-lg mb-2" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>{s.t}</h3>
                <p className="text-sm" style={{ color: '#64748B' }}>{s.d}</p>
              </div>
            ))}
          </div>

          <h3 className="text-2xl font-black text-center mb-2" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
            What a conversation looks like
          </h3>
          <p className="text-center text-sm mb-8" style={{ color: '#94A3B8' }}>
            Example conversations with sample figures. Your own answers come from your own records.
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[
              {
                tag: 'Ask your business',
                you: 'Show me all unpaid invoices.',
                reply: ['Rao Traders: ₹24,000, due 12 Dec', 'Meera Stores: ₹8,500, 5 days overdue', 'Total unpaid: ₹32,500'],
                note: 'Read-only: nothing is changed.',
              },
              {
                tag: 'Record a sale',
                you: 'Raj bought a laptop for ₹12,000.',
                reply: ['Proposed: invoice for Raj, ₹12,000', 'Stock: laptop −1', 'Waiting for your approval'],
                note: 'Nothing is saved until you approve. You can undo it later.',
              },
              {
                tag: 'Understand the numbers',
                you: 'How much did we earn this month?',
                reply: ['Invoices raised: ₹3,42,000', 'Received: ₹2,86,000', 'Still to collect: ₹56,000'],
                note: 'Calculated from your records, not guessed.',
              },
            ].map(c => (
              <div key={c.tag} className="p-5 rounded-2xl bg-white" style={{ border: '2px solid #E2E8F0' }}>
                <p className="text-xs font-black uppercase tracking-wide mb-3" style={{ color: '#8B5CF6' }}>{c.tag}</p>
                <div className="ml-auto max-w-[85%] px-4 py-2 rounded-2xl text-sm font-medium mb-3"
                  style={{ background: '#8B5CF6', color: 'white' }}>{c.you}</div>
                <div className="px-4 py-3 rounded-2xl text-sm space-y-1" style={{ background: '#F1F5F9', color: '#1E293B' }}>
                  {c.reply.map(r => <p key={r}>{r}</p>)}
                </div>
                <p className="text-xs mt-3" style={{ color: '#64748B' }}>{c.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* REAL SCREEN */}
      <section className="px-6 py-16" style={{ background: '#FFFDF5' }}>
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-black mb-3" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
            This is the real app, not a mock-up.
          </h2>
          <p className="text-base mb-6" style={{ color: '#64748B' }}>
            Revenue, invoices, leads and team in one Reports screen. Figures shown are sample data from a test account.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/demo/reports-sample.jpg" width={806} height={524} loading="lazy"
            alt="Samyojak Reports and Analytics screen showing total leads, revenue collected, invoice summary and team figures"
            className="w-full h-auto rounded-2xl" style={{ border: '2px solid #1E293B', boxShadow: '6px 6px 0px #8B5CF6' }} />
        </div>
      </section>

      {/* DATA IMPORT */}
      <section className="px-6 py-20" style={{ background: '#FFFDF5' }}>
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-black mb-4" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
            Already have business data? Bring it with you.
          </h2>
          <p className="mb-8" style={{ color: '#64748B' }}>
            Upload the file you already use. You check a preview before anything is saved.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {['Excel, CSV or PDF files', 'Your column names stay yours', 'Preview before saving', 'Export your data when needed'].map(t => (
              <div key={t} className="p-4 rounded-2xl bg-white text-sm font-bold"
                style={{ border: '2px solid #E2E8F0', color: '#1E293B' }}>{t}</div>
            ))}
          </div>
        </div>
      </section>

      {/* ADAPTIVE ERP VISION */}
      <section className="px-6 py-24" style={{ background: '#0F172A' }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6 text-sm font-semibold"
              style={{ background: 'rgba(139,92,246,0.2)', border: '1.5px solid rgba(139,92,246,0.5)', color: '#C4B5FD' }}>
              <Zap size={14} /> Universal Adaptive ERP
            </div>
            <h2 className="text-4xl md:text-5xl font-black mb-6 text-white" style={{ fontFamily: 'Outfit' }}>
              One ERP for{' '}
              <span style={{ color: '#8B5CF6' }}>14+ types of businesses</span>
            </h2>
            <p className="text-lg max-w-2xl mx-auto" style={{ color: '#94A3B8' }}>
              Traditional ERP forces you to adapt to their structure. Samyojak flips this entirely — your data adapts, not you.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
            <div className="p-8 rounded-2xl" style={{ background: '#1E293B', border: '2px solid #334155' }}>
              <div className="text-3xl mb-4">😩</div>
              <h3 className="text-xl font-black text-white mb-4" style={{ fontFamily: 'Outfit' }}>Legacy ERP Software</h3>
              <ul className="space-y-3">
                {['Forces you to rename all your columns', 'Weeks or months of setup and configuration', 'Expensive consultants to migrate data', 'Your team has to unlearn everything', 'Rigid structure that does not fit your workflow'].map(p => (
                  <li key={p} className="flex items-start gap-3 text-sm" style={{ color: '#94A3B8' }}>
                    <span className="text-red-400 flex-shrink-0 mt-0.5">✗</span>{p}
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-8 rounded-2xl"
              style={{ background: 'rgba(139,92,246,0.15)', border: '2px solid #8B5CF6', boxShadow: '8px 8px 0px rgba(139,92,246,0.3)' }}>
              <div className="text-3xl mb-4">🚀</div>
              <h3 className="text-xl font-black text-white mb-4" style={{ fontFamily: 'Outfit' }}>Samyojak Adaptive ERP</h3>
              <ul className="space-y-3">
                {['Import any CSV — columns stay exactly as yours', 'Set up from a spreadsheet, not a long project', 'The assistant works with your own column names', 'Bring your data in with one upload', 'Ask in plain words, like a chat'].map(p => (
                  <li key={p} className="flex items-start gap-3 text-sm" style={{ color: '#C4B5FD' }}>
                    <span className="text-green-400 flex-shrink-0 mt-0.5">✓</span>{p}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <h3 className="text-2xl font-black text-white text-center mb-8" style={{ fontFamily: 'Outfit' }}>
            Works for every type of business
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12">
            {BUSINESS_TYPES.map(biz => (
              <div key={biz.name} className="p-5 rounded-2xl text-center hover:scale-105 transition-transform"
                style={{ background: '#1E293B', border: `2px solid ${biz.color}40` }}>
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3"
                  style={{ background: biz.color + '20', border: `1.5px solid ${biz.color}` }}>
                  <biz.icon size={22} style={{ color: biz.color }} />
                </div>
                <p className="font-black text-white text-sm mb-1" style={{ fontFamily: 'Outfit' }}>{biz.name}</p>
                <p className="text-xs" style={{ color: '#64748B' }}>{biz.desc}</p>
              </div>
            ))}
          </div>

          <div className="p-8 rounded-2xl text-center"
            style={{ background: 'rgba(139,92,246,0.1)', border: '2px solid rgba(139,92,246,0.3)' }}>
            <Brain size={40} className="mx-auto mb-4" style={{ color: '#8B5CF6' }} />
            <h3 className="text-2xl font-black text-white mb-4" style={{ fontFamily: 'Outfit' }}>Our Vision</h3>
            <p className="text-lg max-w-3xl mx-auto leading-relaxed" style={{ color: '#C4B5FD' }}>
              We are building a business system you talk to. It reads the data you already have, answers in plain words, does the repetitive admin, and always asks before it changes anything. Setup should take minutes, not months.
            </p>
            <p className="mt-4 text-sm font-bold" style={{ color: '#8B5CF6' }}>
              The ERP that adapts to you. Not the other way around.
            </p>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="px-6 py-24">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-black mb-4" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
              Everything your business needs
            </h2>
            <p className="text-lg" style={{ color: '#64748B' }}>Everything in one workspace, run from a chat</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map(f => (
              <div key={f.title}
                className="p-6 rounded-2xl hover:shadow-lg transition-all hover:-translate-y-1"
                style={{ background: 'white', border: '2px solid #E2E8F0', boxShadow: '4px 4px 0px #E2E8F0' }}>
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
                  style={{ background: f.bg, border: `2px solid ${f.color}` }}>
                  <f.icon size={24} style={{ color: f.color }} />
                </div>
                <h3 className="font-black text-base mb-2" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>{f.title}</h3>
                <p className="text-sm" style={{ color: '#64748B' }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="px-6 py-24" style={{ background: '#F8FAFC' }}>
        <PlanGuide />
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-4xl font-black mb-4" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>Simple pricing. Big value.</h2>
            <p className="text-lg mb-6" style={{ color: '#64748B' }}>No annual lock-in. No per-user fees. Cancel anytime.</p>

            <div className="inline-flex p-1 rounded-full" style={{ background: '#E2E8F0' }}>
              {(['weekly', 'monthly', 'yearly'] as BillingCycle[]).map(b => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBilling(b)}
                  className="px-5 py-2 rounded-full text-sm font-bold capitalize transition-all cursor-pointer"
                  style={{
                    background: billing === b ? '#1E293B' : 'transparent',
                    color: billing === b ? 'white' : '#64748B',
                  }}
                >
                  {b}{b === 'yearly' && <span style={{ color: '#FBBF24' }}> -20%</span>}
                </button>
              ))}
            </div>

            <div className="mt-3">
              <span className="text-xs font-semibold px-3 py-1 rounded-full"
                style={{ background: '#EDE9FE', color: '#8B5CF6' }}>
                {REGION_NOTES[region]} — detected automatically 🌍
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PLAN_DEFINITIONS.map(plan => (
              <div key={plan.key} className="relative p-6 rounded-2xl"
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
                <h3 className="font-black text-lg mb-2"
                  style={{ fontFamily: 'Outfit', color: plan.popular ? 'white' : '#1E293B' }}>
                  {plan.name}
                </h3>

                <div className="mb-3">
                  <span className="text-4xl font-black"
                    style={{ fontFamily: 'Outfit', color: plan.popular ? 'white' : '#1E293B' }}>
                    {currentPrices[plan.key]}
                  </span>
                  <span className="text-sm ml-1" style={{ color: plan.popular ? 'rgba(255,255,255,0.7)' : '#94A3B8' }}>
                    /{currentPeriod}
                  </span>
                </div>

                <div className="inline-block px-3 py-1 rounded-full text-xs font-bold mb-4"
                  style={{
                    background: currentBonus.hasTrial
                      ? (plan.popular ? 'rgba(255,255,255,0.2)' : '#D1FAE5')
                      : (plan.popular ? 'rgba(255,255,255,0.2)' : '#EDE9FE'),
                    color: currentBonus.hasTrial
                      ? (plan.popular ? 'white' : '#065F46')
                      : (plan.popular ? 'white' : '#5B21B6'),
                  }}>
                  {currentBonus.hasTrial ? '✨ ' : '🎁 '}{currentBonus.label}
                </div>

                <ul className="space-y-2 mb-6">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-2 text-xs"
                      style={{ color: plan.popular ? 'rgba(255,255,255,0.9)' : '#475569' }}>
                      <Check size={14} className="flex-shrink-0 mt-0.5" style={{ color: plan.popular ? 'white' : '#34D399' }} />
                      {f}
                    </li>
                  ))}
                  {plan.locked.map(f => (
                    <li key={f} className="flex items-start gap-2 text-xs opacity-40"
                      style={{ color: plan.popular ? 'white' : '#94A3B8' }}>
                      <span className="flex-shrink-0">🔒</span>{f}
                    </li>
                  ))}
                </ul>
                <Link href="/signup"
                  className="block w-full py-3 rounded-full text-sm font-bold text-center hover:opacity-90 transition-opacity"
                  style={{
                    background: plan.popular ? 'white' : '#1E293B',
                    color: plan.popular ? '#8B5CF6' : 'white',
                    border: '2px solid #1E293B',
                  }}>
                  Start Trial
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COMPARISON */}
      <section className="px-6 py-24">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-black mb-4" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
              Why businesses choose Samyojak
            </h2>
            <p style={{ color: '#64748B' }}>See how we compare to legacy ERP platforms</p>
          </div>
          <div className="rounded-2xl overflow-hidden" style={{ border: '2px solid #1E293B' }}>
            <table className="w-full">
              <thead>
                <tr style={{ background: '#1E293B' }}>
                  <th className="p-4 text-left text-sm font-bold text-white">Feature</th>
                  <th className="p-4 text-center text-sm font-bold" style={{ color: '#8B5CF6' }}>Samyojak</th>
                  <th className="p-4 text-center text-sm font-bold text-white/60">Typical traditional ERP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[
                  ['Getting started', 'Upload a spreadsheet and ask', 'Often a setup project'],
                  ['Import your own file', '✅ Excel, CSV, PDF', 'Often a fixed template'],
                  ['Weekly billing option', '✅ Yes', 'Usually monthly or yearly'],
                  ['Free QR codes', '✅ Included', 'Varies'],
                  ['WhatsApp invoicing', '✅ Send with one tap', 'Varies'],
                  ['Ask questions in chat', '✅ On supported plans', 'Varies'],
                  ['India & global pricing', '✅ Priced by region', 'Varies'],
                  ['Tax for many countries', '✅ One tax system', 'Often set up per country'],
                  ['Starting price', `${planPrices(region, 'weekly')['CRM Starter']}/week`, 'Often per user, per month'],
                ].map(([feature, us, a]) => (
                  <tr key={feature} className="hover:bg-gray-50">
                    <td className="p-4 text-sm font-medium text-gray-700">{feature}</td>
                    <td className="p-4 text-center text-sm font-bold" style={{ color: '#8B5CF6' }}>{us}</td>
                    <td className="p-4 text-center text-sm text-gray-500">{a}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* TRUST */}
      <section className="px-6 py-20" style={{ background: '#FFFDF5' }}>
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-black text-center mb-10" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
            You stay in control of your data
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              ['You approve every change', 'The assistant shows a preview and waits. Nothing is added or changed until you confirm.'],
              ['Activity log and undo', 'Every confirmed change is recorded, and you can undo it from the chat.'],
              ['Secure sign-in', 'Sign-in is handled by Supabase, and data is encrypted in transit.'],
              ['Your own data', 'Your records are not shared with third parties. You can export them when needed.'],
              ['Safe payments', 'Payments are processed by Dodo Payments.'],
              ['Real support', 'Write to hello@samyojak-erp.com or use the Support page.'],
            ].map(([t, d]) => (
              <div key={t} className="p-5 rounded-2xl bg-white flex gap-3"
                style={{ border: '2px solid #E2E8F0' }}>
                <ShieldCheck size={22} className="flex-shrink-0 mt-0.5" style={{ color: '#8B5CF6' }} />
                <div>
                  <p className="font-black text-sm mb-1" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>{t}</p>
                  <p className="text-sm" style={{ color: '#64748B' }}>{d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* INFRASTRUCTURE */}
      <section className="px-6 py-16" style={{ background: '#F8FAFC' }}>
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-sm font-bold uppercase tracking-wide mb-8" style={{ color: '#94A3B8' }}>
            Built on trusted cloud services
          </p>
          <div className="flex flex-wrap justify-center gap-10 items-center">
            {['▲ Vercel · Hosting', '⚡ Supabase · Auth', '🤖 Groq AI · Intelligence', '📊 Cloud · Data', '💳 Dodo · Payments'].map(item => (
              <div key={item} className="text-center">
                <p className="font-black text-gray-900 text-sm" style={{ fontFamily: 'Outfit' }}>
                  {item.split(' · ')[0]}
                </p>
                <p className="text-xs text-gray-400">{item.split(' · ')[1]}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-6 py-24">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-4xl font-black text-center mb-12" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
            Frequently asked questions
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

      {/* CTA */}
      <section className="px-6 py-24 text-center" style={{ background: '#1E293B' }}>
        <div className="max-w-3xl mx-auto">
          <div className="text-6xl mb-6 float">🚀</div>
          <h2 className="text-4xl md:text-5xl font-black text-white mb-6" style={{ fontFamily: 'Outfit' }}>
            Your business deserves
            <br />
            <span style={{ color: '#8B5CF6' }}>a better way to operate.</span>
          </h2>
          <p className="text-lg mb-8" style={{ color: '#94A3B8' }}>
            Bring your business together with Samyojak. 14-day free trial, cancel anytime.
          </p>
          <Link href="/signup" className="candy-btn px-12 py-5 text-xl inline-flex items-center gap-2">
            Start Free Trial <ArrowRight size={22} />
          </Link>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="px-6 py-12" style={{ background: '#0A1628', borderTop: '2px solid #1E293B' }}>
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-black text-sm"
                  style={{ background: '#8B5CF6' }}>S</div>
                <span className="font-black text-white" style={{ fontFamily: 'Outfit' }}>Samyojak</span>
              </div>
              <p className="text-xs mb-3" style={{ color: '#64748B' }}>
                The universal ERP that adapts to your business. Not the other way around.
              </p>
              <p className="text-xs font-medium" style={{ color: '#475569' }}>🌍 Made for the world</p>
            </div>
            <div>
              <p className="font-bold text-white text-sm mb-3" style={{ fontFamily: 'Outfit' }}>Product</p>
              <Link href="/features" className="block text-xs mb-2 hover:text-white transition-colors" style={{ color: '#64748B' }}>Features</Link>
              <Link href="/pricing" className="block text-xs mb-2 hover:text-white transition-colors" style={{ color: '#64748B' }}>Pricing</Link>
              <Link href="/industries" className="block text-xs mb-2 hover:text-white transition-colors" style={{ color: '#64748B' }}>Industries</Link>
              <Link href="/solutions" className="block text-xs mb-2 hover:text-white transition-colors" style={{ color: '#64748B' }}>Solutions</Link>
              <Link href="/referral" className="block text-xs mb-2 hover:text-white transition-colors" style={{ color: '#64748B' }}>Referral Program</Link>
            </div>
            <div>
              <p className="font-bold text-white text-sm mb-3" style={{ fontFamily: 'Outfit' }}>Company</p>
              <Link href="/about" className="block text-xs mb-2 hover:text-white transition-colors" style={{ color: '#64748B' }}>About Us</Link>
              <Link href="/contact" className="block text-xs mb-2 hover:text-white transition-colors" style={{ color: '#64748B' }}>Contact</Link>
              <Link href="/support" className="block text-xs mb-2 hover:text-white transition-colors" style={{ color: '#64748B' }}>Support</Link>
            </div>
            <div>
              <p className="font-bold text-white text-sm mb-3" style={{ fontFamily: 'Outfit' }}>Legal</p>
              <Link href="/privacy" className="block text-xs mb-2 hover:text-white transition-colors" style={{ color: '#64748B' }}>Privacy Policy</Link>
              <Link href="/terms" className="block text-xs mb-2 hover:text-white transition-colors" style={{ color: '#64748B' }}>Terms of Service</Link>
            </div>
          </div>
          <div className="flex items-center justify-between border-t pt-8 flex-wrap gap-4" style={{ borderColor: '#1E293B' }}>
            <p className="text-xs" style={{ color: '#334155' }}>© 2026 Samyojak. All rights reserved.</p>
            <div className="flex items-center gap-2">
              <span className="text-xs" style={{ color: '#334155' }}>Powered by</span>
              <span className="text-xs font-black text-white">▲ Vercel</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
   }
