'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import HeroDemo from '@/components/HeroDemo'
import PlanGuide from '@/components/PlanGuide'
import { trackEvent } from '@/lib/track'
import { detectRegion, planPrices, type Region } from '@/lib/products'
import {
  ArrowRight, Check, Brain, Users, FileText, Package, UserCheck,
  FolderOpen, BarChart3, Globe, ChevronDown, ChevronUp,
  Building2, Stethoscope, ShoppingBag, Factory,
  GraduationCap, Truck, Code, UtensilsCrossed, Menu, X,
  Scissors, HomeIcon, Briefcase, Car, Dumbbell, Camera,
  Wallet, ShieldCheck, MessageCircle, Upload, ShoppingCart,
} from 'lucide-react'

const FEATURES = [
  { icon: ShoppingCart, title: 'A billing counter for your shop', desc: 'Tap items, split the bill across cash, UPI and card, sell by weight, and print or WhatsApp the receipt. Stock drops with every sale.', color: '#F472B6', bg: '#FCE7F3' },
  { icon: Brain, title: 'A chat that does the work', desc: 'Ask who has not paid, add a lead, record a sale. You see a preview and approve every change.', color: '#4A38F2', bg: '#ECEAFE' },
  { icon: Upload, title: 'Bring any spreadsheet', desc: 'Excel, CSV or PDF imported with your own column names. Preview first, nothing saves until you say so.', color: '#F472B6', bg: '#FCE7F3' },
  { icon: FileText, title: 'Tax that fits your country', desc: 'The tax follows your invoice currency: GST, VAT or sales tax. You can change the rate any time.', color: '#FBBF24', bg: '#FEF3C7' },
  { icon: Package, title: 'Stock that moves by itself', desc: 'A sale takes stock off, a purchase adds it. Warehouses, batches, expiry dates and low-stock warnings.', color: '#34D399', bg: '#D1FAE5' },
  { icon: BarChart3, title: 'Books kept for you', desc: 'Double-entry books are written as you work. Ask for a balance sheet, trial balance or cash position.', color: '#4A38F2', bg: '#ECEAFE' },
  { icon: Wallet, title: 'Expenses, bills and profit', desc: 'Record what you spend, track bills to pay, and ask for profit by month.', color: '#F472B6', bg: '#FCE7F3' },
  { icon: Users, title: 'CRM with lead scoring', desc: 'Leads, follow-ups and a pipeline. Ask which leads to call first and why.', color: '#FBBF24', bg: '#FEF3C7' },
  { icon: Factory, title: 'Make what you sell', desc: 'Bills of materials and production jobs use up the parts and add finished goods to stock.', color: '#34D399', bg: '#D1FAE5' },
  { icon: Truck, title: 'Quotes, orders and purchases', desc: 'Turn a quote into an invoice, keep sales orders, receive purchase orders and bill regular clients automatically.', color: '#4A38F2', bg: '#ECEAFE' },
  { icon: UserCheck, title: 'Payroll and attendance', desc: 'Attendance, leave, expense claims and a monthly payroll run, with a clear record of who was paid.', color: '#F472B6', bg: '#FCE7F3' },
  { icon: Globe, title: 'Bank matching and budgets', desc: 'Match your bank statement to your records and see budget against actual spending.', color: '#FBBF24', bg: '#FEF3C7' },
  { icon: FolderOpen, title: 'Projects on a board', desc: 'Client projects with status and deadlines, shown as a simple board you can move.', color: '#34D399', bg: '#D1FAE5' },
  { icon: Package, title: 'QR labels for products', desc: 'Print QR labels for your stock from the Inventory page, no second app needed.', color: '#4A38F2', bg: '#ECEAFE' },
  { icon: Brain, title: 'It learns how you work', desc: 'Tell it your habits once and it remembers. It asks the few details a good clerk would ask, once.', color: '#F472B6', bg: '#FCE7F3' },
  { icon: MessageCircle, title: 'Payment reminders on WhatsApp', desc: 'Overdue invoices come with a ready message. One tap opens it in WhatsApp.', color: '#FBBF24', bg: '#FEF3C7' },
  { icon: ShieldCheck, title: 'Activity log and undo', desc: 'See everything the assistant added or changed, who approved it, and undo it.', color: '#34D399', bg: '#D1FAE5' },
]

const BUSINESS_TYPES = [
  { icon: ShoppingBag, name: 'Retail & Trading', desc: 'Inventory, invoicing, customer tracking', color: '#4A38F2' },
  { icon: Factory, name: 'Manufacturing', desc: 'Production, stock, supplier management', color: '#F472B6' },
  { icon: Stethoscope, name: 'Healthcare & Clinics', desc: 'Patients, appointments, billing', color: '#34D399' },
  { icon: GraduationCap, name: 'Schools & Training', desc: 'Students, fees, staff management', color: '#FBBF24' },
  { icon: Building2, name: 'Agencies & Consultants', desc: 'Clients, projects, invoices, team', color: '#4A38F2' },
  { icon: Truck, name: 'Logistics & Delivery', desc: 'Fleet, shipments, tracking, billing', color: '#F472B6' },
  { icon: UtensilsCrossed, name: 'Restaurants & Food', desc: 'Orders, inventory, staff, billing', color: '#34D399' },
  { icon: Code, name: 'SaaS & Tech', desc: 'Leads, subscriptions, projects, team', color: '#FBBF24' },
  { icon: Scissors, name: 'Salons & Spas', desc: 'Appointments, staff, inventory, billing', color: '#4A38F2' },
  { icon: HomeIcon, name: 'Real Estate', desc: 'Property leads, client management, invoicing', color: '#F472B6' },
  { icon: Briefcase, name: 'Legal & Accounting', desc: 'Client cases, billing, document tracking', color: '#34D399' },
  { icon: Car, name: 'Automotive Services', desc: 'Service records, inventory, customer follow-ups', color: '#FBBF24' },
  { icon: Dumbbell, name: 'Gyms & Fitness', desc: 'Member management, billing, staff scheduling', color: '#4A38F2' },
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

const ADAPT_ROWS = [
  {
    name: 'Shop', note: 'Uses your own column names',
    cols: ['Item', 'Qty Left', 'Rate'], rows: [['Notebook', '40', '₹60'], ['Rice 1kg', '12', '₹90'], ['Tea 250g', '8', '₹95']],
    ask: 'What is running low?', answer: ['Rice 1kg · 12 left', 'Tea 250g · 8 left'], follow: 'Draft a purchase order? You approve first.',
    menu: ['Counter', 'Inventory', 'Invoices'],
  },
  {
    name: 'Clinic', note: 'Same assistant, different words',
    cols: ['Patient', 'Visit On', 'Fee Due'], rows: [['A. Kulkarni', '12 Dec', '₹800'], ['S. Mehta', '14 Dec', '₹0'], ['R. Iyer', '15 Dec', '₹1,200']],
    ask: 'Who still owes a fee?', answer: ['A. Kulkarni · ₹800', 'R. Iyer · ₹1,200', 'Total: ₹2,000'], follow: 'Send reminders? You approve first.',
    menu: ['Customers', 'Invoices', 'Reports'],
  },
  {
    name: 'Agency', note: 'Same assistant, different words',
    cols: ['Client', 'Project', 'Amt Pending'], rows: [['Nova Foods', 'Website', '₹40,000'], ['Kite Labs', 'App UI', '₹0'], ['Orbit Co', 'Brand kit', '₹15,000']],
    ask: 'What is pending this month?', answer: ['Nova Foods · ₹40,000', 'Orbit Co · ₹15,000', 'Total: ₹55,000'], follow: 'Raise invoices? You approve first.',
    menu: ['Projects', 'Invoices', 'Customers'],
  },
]

export default function Home() {
  const [billing, setBilling] = useState<BillingCycle>('weekly')
  const [region, setRegion] = useState<Region>('global')
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const [mobileMenu, setMobileMenu] = useState(false)

  useEffect(() => { setRegion(detectRegion()) }, [])

  const pp = planPrices(region, billing)
  const currentPrices = { starter: pp['CRM Starter'], basic: pp['ERP Basic'], business: pp['Business'], complete: pp['Complete'] }
  const currentBonus = BONUS_LABEL[billing]
  const currentPeriod = PERIOD_LABEL[billing]

  const navLinks = [
    { href: '/features', label: 'Features' },
    { href: '/industries', label: 'Industries' },
    { href: '#pricing', label: 'Pricing' },
    { href: '/about', label: 'About' },
    { href: '/contact', label: 'Contact' },
  ]

  return (
    <div className="mesh" style={{ fontFamily: 'var(--font-inter), Inter, sans-serif' }}>
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-5">

        {/* NAV */}
        <nav className="sticky top-3 z-[100] mb-6 sm:mb-12 rounded-[22px] px-4 sm:px-6 py-3"
          style={{ background: 'rgba(252,250,244,0.86)', backdropFilter: 'blur(16px)', border: '1px solid #E6DECD', boxShadow: '0 12px 40px rgba(60,40,140,.08)', isolation: 'isolate' }}>
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl grid place-items-center text-white font-black text-base flex-shrink-0" style={{ background: '#4A38F2' }}>S</span>
              <span className="serif text-[24px]" style={{ color: '#14120F' }}>Samyojak</span>
            </Link>
            <div className="hidden md:flex items-center gap-8 text-[13.5px]" style={{ color: '#3b382f' }}>
              {navLinks.map(l => <Link key={l.label} href={l.href} className="hover:opacity-60 transition-opacity">{l.label}</Link>)}
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden md:flex items-center gap-2">
                <Link href="/login" className="pill p-out">Sign in</Link>
                <Link href="/signup" className="pill p-ink" onClick={() => trackEvent('nav_cta_click')}>Start free trial <ArrowRight size={15} /></Link>
              </div>
              <button onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menu" className="md:hidden p-2 rounded-xl" style={{ border: '1px solid #E6DECD', background: '#FCFAF4' }}>
                {mobileMenu ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
          {mobileMenu && (
            <div className="md:hidden absolute left-0 right-0 top-full mt-2 p-3 flex flex-col gap-1 rounded-[22px] max-h-[75vh] overflow-y-auto" style={{ background: '#FCFAF4', border: '1px solid #E6DECD', boxShadow: '0 24px 60px rgba(40,30,90,.22)' }}>
              {navLinks.map(l => <Link key={l.label} href={l.href} onClick={() => setMobileMenu(false)} className="px-3 py-3.5 rounded-xl text-[15px] font-medium" style={{ color: '#14120F' }}>{l.label}</Link>)}
              <div className="flex gap-2 mt-2">
                <Link href="/login" onClick={() => setMobileMenu(false)} className="pill p-out flex-1 justify-center">Sign in</Link>
                <Link href="/signup" onClick={() => setMobileMenu(false)} className="pill p-ink flex-1 justify-center">Start free</Link>
              </div>
            </div>
          )}
        </nav>

        {/* HERO */}
        <section className="grid grid-cols-1 lg:grid-cols-[1.02fr_.98fr] gap-6 mb-6">
          <div>
            <span className="inline-flex items-center gap-2.5 rounded-full px-3.5 py-2 text-[12px] font-medium" style={{ background: 'rgba(255,255,255,.75)', border: '1px solid #E6DECD' }}>
              <b className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: '#14120F', color: '#fff' }}>ERP</b>
              invoices · stock · customers · books · team, in one chat
            </span>
            <h1 className="serif mt-5 mb-6" style={{ fontSize: 'clamp(3rem, 8.6vw, 6.8rem)', lineHeight: 0.92 }}>
              The ERP that <i>adjusts</i> to you.
            </h1>
            <p className="text-[17px] sm:text-[18px] leading-[1.55] max-w-[560px]" style={{ color: '#413e35' }}>
              Looking for an ERP? Get one you just <b style={{ color: '#14120F' }}>talk to</b>. It learns how your business works and <b style={{ color: '#14120F' }}>adjusts to you</b>, instead of making you adjust to it. Bring your own spreadsheet. Approve every change.
            </p>
            <div className="flex flex-wrap gap-3 mt-7">
              <Link href="/signup" onClick={() => trackEvent('hero_cta_click')} className="pill p-ind" style={{ padding: '15px 24px', fontSize: 14.5 }}>
                Start free trial <ArrowRight size={17} />
              </Link>
              <a href="#adapts" onClick={() => trackEvent('how_it_works_click')} className="pill p-out" style={{ padding: '15px 24px', fontSize: 14.5 }}>See it adapt</a>
            </div>
            <p className="text-[12.5px] mt-3" style={{ color: '#7A7466' }}>
              14-day free trial on every plan · No per-user fees · Cancel anytime · Weekly plans from {planPrices(region, 'weekly')['CRM Starter']}
            </p>
            <div className="hidden sm:grid grid-cols-3 gap-3 mt-8">
              {[
                ['1', 'Talk to it', '“Invoice Sharma 2 laptops at 50k.” Plain words.'],
                ['2', 'It adapts to you', 'Upload your Excel. Your own column names stay yours.'],
                ['3', 'You approve', 'Preview first. Nothing saves until you say so. Undo anytime.'],
              ].map(([n, t, d]) => (
                <div key={n} className="rounded-[18px] p-4" style={{ background: 'rgba(255,255,255,.7)', border: '1px solid #E6DECD' }}>
                  <div className="serif text-[30px] leading-none" style={{ color: '#4A38F2' }}>{n}</div>
                  <div className="text-[13px] font-semibold mt-1">{t}</div>
                  <div className="text-[12px] leading-snug mt-1" style={{ color: '#7A7466' }}>{d}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative rounded-[32px] p-5 sm:p-6 overflow-hidden text-white"
            style={{ background: 'radial-gradient(420px 300px at 88% 6%, #8B6BFF 0, transparent 70%), linear-gradient(165deg,#5645F5,#3A28D8)' }}>
            <div className="orb absolute right-6 top-5 w-14 h-14 hidden sm:block" aria-hidden />
            <div className="lab" style={{ color: '#C9C2FF' }}><span className="inline-block w-[7px] h-[7px] rounded-full mr-2" style={{ background: '#8BEA6B' }} />Live example · sample data</div>
            <div className="serif mt-2 mb-4" style={{ fontSize: 'clamp(2.4rem, 5vw, 3.4rem)', lineHeight: 0.95 }}>
              Say it.<br /><i style={{ color: '#8BEA6B' }}>Approve it.</i> Done.
            </div>
            <HeroDemo />
          </div>
        </section>

        {/* OLD VS NEW */}
        <section className="grid grid-cols-1 md:grid-cols-[1fr_1.15fr] gap-5 mb-4">
          <div className="bcard p-7">
            <div className="lab">The usual ERP</div>
            <h3 className="serif text-[40px] leading-none my-3">You adapt <i style={{ color: '#C0452E' }}>to it.</i></h3>
            <ul>
              {['Rename every column to its format', 'Weeks of setup and consultants', 'Staff must unlearn how they work', 'Menus, forms, training manuals'].map(t => (
                <li key={t} className="flex gap-2.5 py-2.5 text-[14.5px] line-through" style={{ color: '#6b665a', borderBottom: '1px dashed #E6DECD', textDecorationColor: '#d8cfbb' }}>
                  <span style={{ color: '#C0452E', fontWeight: 700 }}>✕</span>{t}
                </li>
              ))}
            </ul>
          </div>
          <div className="bcard ink p-7">
            <div className="lab" style={{ color: '#8C877A' }}>Samyojak</div>
            <h3 className="serif text-[40px] leading-none my-3">It adapts <i style={{ color: '#8BEA6B' }}>to you.</i></h3>
            <ul>
              {['Upload your own spreadsheet as it is', 'Ask in plain words, like a chat', 'Approve every change before it happens', 'Undo anything from the activity log'].map(t => (
                <li key={t} className="flex gap-2.5 py-2.5 text-[14.5px]" style={{ color: '#E8E3D6', borderBottom: '1px dashed #33312b' }}>
                  <span style={{ color: '#8BEA6B', fontWeight: 700 }}>✓</span>{t}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* SEE IT ADAPT */}
        <section id="adapts" className="pt-10 sm:pt-20">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
            <div>
              <div className="lab">See it adapt</div>
              <h2 className="serif mt-3" style={{ fontSize: 'clamp(3rem, 7vw, 5rem)', lineHeight: 0.92 }}>Same ERP.<br /><i>Your</i> business.</h2>
            </div>
            <p className="max-w-[380px] text-[15px] leading-relaxed" style={{ color: '#5b574c' }}>
              Three businesses, three different spreadsheets. The assistant reads each one in its own words, answers from it, and asks before it changes anything. Sample data shown.
            </p>
          </div>
          {ADAPT_ROWS.map((r, ri) => (
            <div key={r.name} className={`mb-6 ${ri > 0 ? 'hidden md:block' : ''}`}>
              <div className="flex items-center gap-2.5 mb-2.5">
                <span className="pill p-ink" style={{ padding: '6px 16px', fontSize: 12.5 }}>{r.name}</span>
                <span className="lab">{r.note}</span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_44px_1.1fr_44px_1fr] gap-3 lg:gap-0 items-stretch">
                <div className="bcard p-5" style={{ borderRadius: 26 }}>
                  <span className="lab block mb-2.5">Your spreadsheet</span>
                  <div className="text-[12.5px] rounded-[14px] overflow-hidden bg-white" style={{ border: '1px solid #E6DECD' }}>
                    <div className="grid grid-cols-3 px-3 py-2 font-semibold text-[11px]" style={{ background: '#EAF5EE', color: '#1F7A45' }}>{r.cols.map(c => <span key={c}>{c}</span>)}</div>
                    {r.rows.map(row => (
                      <div key={row[0]} className="grid grid-cols-3 px-3 py-2" style={{ borderTop: '1px solid #E6DECD' }}>{row.map(c => <span key={c}>{c}</span>)}</div>
                    ))}
                  </div>
                </div>
                <div className="hidden lg:grid place-items-center text-[26px]" style={{ color: '#4A38F2' }}>→</div>
                <div className="rounded-[26px] p-5 bg-white" style={{ border: '1px solid #E6DECD' }}>
                  <span className="lab block mb-2.5">Ask it</span>
                  <div className="ml-auto w-max max-w-full rounded-[16px] rounded-br-[4px] px-3.5 py-2.5 text-[13.5px] mb-2.5" style={{ background: '#14120F', color: '#fff' }}>{r.ask}</div>
                  <div className="rounded-[16px] rounded-bl-[4px] px-4 py-3 text-[13.5px] leading-[1.65]" style={{ background: '#FCFAF4', border: '1px solid #E6DECD' }}>
                    {r.answer.map(a => <div key={a}><b>{a}</b></div>)}
                    <div style={{ color: '#7A7466' }}>{r.follow}</div>
                  </div>
                </div>
                <div className="hidden lg:grid place-items-center text-[26px]" style={{ color: '#4A38F2' }}>→</div>
                <div className="rounded-[26px] p-5" style={{ background: '#14120F' }}>
                  <span className="lab block mb-2.5" style={{ color: '#8C877A' }}>It shapes itself</span>
                  <div className="flex flex-col gap-2">
                    {r.menu.map((m, i) => (
                      <span key={m} className="rounded-xl px-3.5 py-2.5 text-[13px]" style={i === 0 ? { background: '#fff', color: '#14120F', fontWeight: 600 } : { background: '#23211d', border: '1px solid #33312b', color: '#E8E3D6' }}>{m}</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </section>

        {/* BENTO */}
        <section className="hidden md:grid grid-cols-3 gap-5 mt-4">
          <div className="bcard ind p-7">
            <div className="lab" style={{ color: '#C9C2FF' }}>You stay in control</div>
            <h3 className="serif text-[40px] leading-none my-3">Every change asks <i style={{ color: '#8BEA6B' }}>first.</i></h3>
            <div className="rounded-2xl p-3.5 text-[13px] leading-[1.8] mt-4" style={{ background: 'rgba(255,255,255,.12)', border: '1px solid rgba(255,255,255,.28)' }}>
              <div className="lab mb-1" style={{ color: '#C9C2FF' }}>Waiting for your OK</div>
              Add lead: Rao Traders · ₹24,000
              <div className="flex gap-2 mt-2.5">
                <span className="pill p-lime" style={{ padding: '7px 14px', fontSize: 12 }}>Confirm</span>
                <span className="pill" style={{ padding: '7px 14px', fontSize: 12, border: '1px solid rgba(255,255,255,.4)' }}>Cancel</span>
              </div>
            </div>
            <p className="text-[13px] mt-4 leading-relaxed" style={{ color: '#DAD5FF' }}>Every confirmed change goes into an activity log, and you can undo it from the chat.</p>
          </div>
          <div className="bcard p-7">
            <div className="lab">Shop billing counter</div>
            <h3 className="serif text-[40px] leading-none my-3">Tap, split, <i>print.</i></h3>
            <div className="flex flex-wrap gap-2 mt-3">
              {['Cash ₹200', 'UPI ₹150', 'Print', 'WhatsApp'].map(c => <span key={c} className="rounded-full px-3 py-1.5 text-[12px]" style={{ background: '#fff', border: '1px solid #E6DECD' }}>{c}</span>)}
            </div>
            <p className="text-[13.5px] leading-relaxed mt-4" style={{ color: '#5b574c' }}>Tap items, split the bill across cash, UPI and card, sell by weight, and print or WhatsApp the receipt. Stock drops with every sale.</p>
          </div>
          <div className="bcard ink p-7">
            <div className="lab" style={{ color: '#8C877A' }}>Works for</div>
            <h3 className="serif text-[40px] leading-none my-3">14+ kinds of <i style={{ color: '#8BEA6B' }}>business.</i></h3>
            <div className="flex flex-wrap gap-2 mt-3">
              {BUSINESS_TYPES.map(b => <span key={b.name} className="rounded-full px-3 py-1.5 text-[12px]" style={{ border: '1px solid #3a3832', color: '#E8E3D6' }}>{b.name.split(' & ')[0]}</span>)}
            </div>
          </div>
        </section>

        {/* REAL SCREEN */}
        <section className="hidden md:block pt-16">
          <div className="bcard p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-[.8fr_1.2fr] gap-8 items-center">
            <div>
              <div className="lab">The real app</div>
              <h2 className="serif mt-3 mb-3" style={{ fontSize: 'clamp(2.4rem, 5vw, 3.6rem)', lineHeight: 0.95 }}>This is the real app, <i>not a mock-up.</i></h2>
              <p className="text-[14.5px] leading-relaxed" style={{ color: '#5b574c' }}>Revenue, invoices, leads and team in one Reports screen. Figures shown are sample data from a test account.</p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/demo/reports-sample.jpg" width={806} height={524} loading="lazy"
              alt="Samyojak Reports and Analytics screen showing total leads, revenue collected, invoice summary and team figures"
              className="w-full h-auto rounded-2xl" style={{ border: '1px solid #E6DECD', boxShadow: '0 30px 60px rgba(50,30,120,.14)' }} />
          </div>
        </section>

        {/* FEATURES */}
        <section id="features" className="pt-10 sm:pt-20">
          <div className="mb-8">
            <div className="lab">Everything inside</div>
            <h2 className="serif mt-3" style={{ fontSize: 'clamp(2.6rem, 6vw, 4.4rem)', lineHeight: 0.95 }}>One workspace, <i>run from a chat.</i></h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map((f, fi) => (
              <div key={f.title} className={`bcard p-5 transition-transform hover:-translate-y-1 ${fi >= 8 ? 'hidden sm:block' : ''}`} style={{ borderRadius: 22 }}>
                <div className="w-10 h-10 rounded-xl grid place-items-center mb-3" style={{ background: '#fff', border: '1px solid #E6DECD' }}>
                  <f.icon size={20} style={{ color: '#4A38F2' }} />
                </div>
                <h3 className="font-semibold text-[15px] mb-1.5">{f.title}</h3>
                <p className="text-[13px] leading-relaxed" style={{ color: '#6b665a' }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* TRUST */}
        <section className="pt-10 sm:pt-20">
          <div className="bcard ink p-7 sm:p-10">
            <div className="lab" style={{ color: '#8C877A' }}>Trust</div>
            <h2 className="serif mt-3 mb-8" style={{ fontSize: 'clamp(2.4rem, 5vw, 3.8rem)', lineHeight: 0.95 }}>You stay in control <i style={{ color: '#8BEA6B' }}>of your data.</i></h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                ['You approve every change', 'The assistant shows a preview and waits. Nothing is added or changed until you confirm.'],
                ['Activity log and undo', 'Every confirmed change is recorded, and you can undo it from the chat.'],
                ['Secure sign-in', 'Sign-in is handled by Supabase, and data is encrypted in transit.'],
                ['Your own data', 'Your records are not shared with third parties. You can export them when needed.'],
                ['Safe payments', 'Payments are processed by Dodo Payments.'],
                ['Real support', 'Write to hello@samyojak-erp.com or use the Support page.'],
              ].map(([t, d], ti) => (
                <div key={t} className={`rounded-2xl p-5 gap-3 ${ti >= 3 ? 'hidden md:flex' : 'flex'}`} style={{ border: '1px solid #2E2D29' }}>
                  <ShieldCheck size={20} className="flex-shrink-0 mt-0.5" style={{ color: '#8BEA6B' }} />
                  <div><p className="font-semibold text-[14px] mb-1">{t}</p><p className="text-[13px] leading-relaxed" style={{ color: '#B9B4A6' }}>{d}</p></div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PRICING */}
        <section id="pricing" className="pt-10 sm:pt-20">
          <div className="bcard p-5 sm:p-10">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-5">
              <div>
                <div className="lab">Pricing · {REGION_NOTES[region].toLowerCase()}, detected automatically</div>
                <h2 className="serif mt-3" style={{ fontSize: 'clamp(2.6rem, 6vw, 4.2rem)', lineHeight: 0.95 }}>Simple pricing, <i>no per-user</i> fees.</h2>
                <p className="text-[14px] mt-3" style={{ color: '#5b574c' }}>No annual lock-in. Cancel anytime.</p>
              </div>
              <div className="inline-flex p-1 rounded-full self-start md:self-auto" style={{ background: '#EFE8D8' }}>
                {(['weekly', 'monthly', 'yearly'] as BillingCycle[]).map(b => (
                  <button key={b} type="button" onClick={() => setBilling(b)}
                    className="px-4 sm:px-5 py-2 rounded-full text-[13px] font-semibold capitalize transition-all"
                    style={{ background: billing === b ? '#14120F' : 'transparent', color: billing === b ? '#fff' : '#5b574c' }}>
                    {b}{b === 'yearly' && <span style={{ color: billing === b ? '#8BEA6B' : '#4A38F2' }}> -20%</span>}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
              {PLAN_DEFINITIONS.map(plan => (
                <div key={plan.key} className="rounded-[22px] p-5 flex flex-col"
                  style={{ background: plan.popular ? '#14120F' : '#fff', color: plan.popular ? '#fff' : '#14120F', border: `1px solid ${plan.popular ? '#14120F' : '#E6DECD'}` }}>
                  <h3 className="text-[15px] font-semibold mb-2.5 flex items-center gap-2">
                    {plan.name}
                    {plan.popular && <span className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold" style={{ background: '#8BEA6B', color: '#14120F' }}>Most chosen</span>}
                  </h3>
                  <div className="serif leading-none" style={{ fontSize: 48 }}>
                    {currentPrices[plan.key]}<span className="text-[13px] ml-1" style={{ fontFamily: 'var(--font-inter), Inter', letterSpacing: 0, color: plan.popular ? '#B9B4A6' : '#7A7466' }}>/{currentPeriod}</span>
                  </div>
                  <div className="text-[12px] font-medium mt-2" style={{ color: plan.popular ? '#8BEA6B' : '#1F7A45' }}>{currentBonus.label}</div>
                  <ul className="my-5 space-y-2 text-[12.5px] flex-1" style={{ color: plan.popular ? '#cfcabb' : '#5b574c' }}>
                    {plan.features.map(f => (
                      <li key={f} className="flex items-start gap-2"><Check size={14} className="flex-shrink-0 mt-0.5" style={{ color: plan.popular ? '#8BEA6B' : '#4A38F2' }} />{f}</li>
                    ))}
                    {plan.locked.map(f => (
                      <li key={f} className="flex items-start gap-2 opacity-40"><span className="flex-shrink-0">🔒</span>{f}</li>
                    ))}
                  </ul>
                  <Link href="/signup" className={`pill ${plan.popular ? 'p-ind' : 'p-out'}`} style={{ width: '100%' }}>Start Trial</Link>
                </div>
              ))}
            </div>
          </div>
          <div className="pt-12"><PlanGuide /></div>
        </section>

        {/* COMPARISON */}
        <section className="hidden md:block pt-8 sm:pt-12">
          <div className="text-center mb-8">
            <h2 className="serif" style={{ fontSize: 'clamp(2.4rem, 5vw, 3.8rem)', lineHeight: 0.95 }}>Why businesses choose <i>Samyojak</i></h2>
            <p className="text-[14px] mt-3" style={{ color: '#7A7466' }}>See how we compare to legacy ERP platforms</p>
          </div>
          <div className="bcard overflow-x-auto" style={{ borderRadius: 24 }}>
            <table className="w-full min-w-[560px]">
              <thead>
                <tr style={{ background: '#14120F', color: '#fff' }}>
                  <th className="p-4 text-left text-[13px] font-semibold">Feature</th>
                  <th className="p-4 text-center text-[13px] font-semibold" style={{ color: '#8BEA6B' }}>Samyojak</th>
                  <th className="p-4 text-center text-[13px] font-semibold" style={{ color: '#B9B4A6' }}>Typical traditional ERP</th>
                </tr>
              </thead>
              <tbody>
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
                  <tr key={feature} style={{ borderTop: '1px solid #E6DECD' }}>
                    <td className="p-4 text-[13.5px] font-medium">{feature}</td>
                    <td className="p-4 text-center text-[13.5px] font-semibold" style={{ color: '#4A38F2' }}>{us}</td>
                    <td className="p-4 text-center text-[13.5px]" style={{ color: '#7A7466' }}>{a}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ */}
        <section className="pt-10 sm:pt-20 max-w-3xl mx-auto">
          <h2 className="serif text-center mb-8" style={{ fontSize: 'clamp(2.4rem, 5vw, 3.8rem)', lineHeight: 0.95 }}>Frequently asked <i>questions</i></h2>
          <div className="space-y-3">
            {FAQS.map((faq, i) => (
              <div key={i} className="rounded-2xl overflow-hidden" style={{ background: '#fff', border: '1px solid #E6DECD' }}>
                <button className="w-full flex items-center justify-between p-5 text-left" onClick={() => setOpenFaq(openFaq === i ? null : i)} aria-expanded={openFaq === i}>
                  <span className="font-semibold text-[14.5px] pr-4">{faq.q}</span>
                  {openFaq === i ? <ChevronUp size={18} className="flex-shrink-0" style={{ color: '#7A7466' }} /> : <ChevronDown size={18} className="flex-shrink-0" style={{ color: '#7A7466' }} />}
                </button>
                {openFaq === i && <div className="px-5 pb-5"><p className="text-[14px] leading-relaxed" style={{ color: '#5b574c' }}>{faq.a}</p></div>}
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mt-10 sm:mt-20 rounded-[34px] p-8 sm:p-14 text-white grid grid-cols-1 md:grid-cols-[1.4fr_1fr] gap-8 items-end"
          style={{ background: 'linear-gradient(165deg,#5645F5,#3A28D8)' }}>
          <div>
            <div className="lab" style={{ color: '#C9C2FF' }}>Start today</div>
            <h2 className="serif mt-3" style={{ fontSize: 'clamp(3rem, 7vw, 5.2rem)', lineHeight: 0.92 }}>Stop adapting<br />to <i style={{ color: '#8BEA6B' }}>software.</i></h2>
          </div>
          <div>
            <p className="text-[16px] leading-relaxed mb-5" style={{ color: '#DAD5FF' }}>Bring your spreadsheet, ask in plain words, approve each change. 14-day free trial, cancel anytime.</p>
            <Link href="/signup" onClick={() => trackEvent('footer_cta_click')} className="pill p-lime" style={{ padding: '16px 26px', fontSize: 15 }}>Start free trial <ArrowRight size={18} /></Link>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="pt-12 pb-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2.5 mb-3">
                <span className="w-[26px] h-[26px] rounded-lg grid place-items-center serif italic text-[16px]" style={{ background: '#14120F', color: '#F4EFE4' }}>S</span>
                <span className="serif text-[20px]">Samyojak</span>
              </div>
              <p className="text-[12.5px] leading-relaxed" style={{ color: '#7A7466' }}>The ERP that adapts to your business, not the other way around.</p>
            </div>
            {[
              ['Product', [['/features', 'Features'], ['/pricing', 'Pricing'], ['/industries', 'Industries'], ['/solutions', 'Solutions'], ['/referral', 'Referral Program']]],
              ['Company', [['/about', 'About Us'], ['/contact', 'Contact'], ['/support', 'Support']]],
              ['Legal', [['/privacy', 'Privacy Policy'], ['/terms', 'Terms of Service']]],
            ].map(([h, links]) => (
              <div key={h as string}>
                <p className="lab mb-3">{h as string}</p>
                {(links as string[][]).map(([href, label]) => (
                  <Link key={href} href={href} className="block text-[13px] mb-2 hover:opacity-60" style={{ color: '#3b382f' }}>{label}</Link>
                ))}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between flex-wrap gap-3 pt-6 text-[12px]" style={{ borderTop: '1px solid #E6DECD', color: '#7A7466' }}>
            <span>© 2026 Samyojak. All rights reserved.</span>
            <span>Powered by Vercel</span>
          </div>
        </footer>
      </div>
    </div>
  )
}
