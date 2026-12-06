import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import MarketingNav from '@/components/MarketingNav'
import MarketingFooter from '@/components/MarketingFooter'
import SeoBreadcrumb from '@/components/SeoBreadcrumb'
import SeoFaqAccordion from '@/components/SeoFaqAccordion'
import SeoCtaSection from '@/components/SeoCtaSection'

export const metadata: Metadata = {
  title: 'AI-Powered ERP: What to Look For Before You Buy',
  description: 'Many ERPs now say "AI-powered". Here is how to tell a useful assistant from a chat box: approvals, undo, live data and a real way to import your spreadsheets.',
  alternates: { canonical: 'https://www.samyojak-erp.com/best/ai-powered-erp' },
  openGraph: {
    title: 'AI-Powered ERP: What to Look For Before You Buy',
    description: 'How to judge an AI assistant inside business software.',
    url: 'https://www.samyojak-erp.com/best/ai-powered-erp',
  },
}

const criteria = [
  'It works on your real data. Ask "which customers have not paid?" and the answer should come from your invoices, not a generic reply.',
  'It shows a preview before it saves anything. You should be able to approve or reject every change it proposes.',
  'You can undo what it did. A mistake should be one step to reverse, not a support ticket.',
  'You can type a sentence in your own words, such as "Raj bought a laptop for 12,000", instead of filling in five forms.',
  'It sits on a full workspace (customers, invoices, stock, HR, projects) so the answers cover the whole business.',
  'You can bring your existing spreadsheets in and check the preview first, so you are not retyping years of records.',
  'The pricing is clear and the AI is not a separate paid add-on you discover later.',
]

const faqs = [
  { q: 'What is an AI-powered ERP?', a: 'It is business software for customers, sales, invoices, stock and people, with an assistant you can talk to. Instead of finding the right screen, you describe what happened or ask a question and the assistant does the lookup or prepares the entry.' },
  { q: 'Can an AI assistant change my records by itself?', a: 'It should not. A safe design shows a preview of the change and waits for your approval. In Samyojak the assistant shows a preview and nothing is saved until you confirm.' },
  { q: 'Do I need clean data before I start?', a: 'Not if the product reads your spreadsheet as it is. Upload the file, check the preview and confirm. Samyojak does not make you rename columns first.' },
  { q: 'Is an AI assistant a replacement for an accountant?', a: 'No. It saves time on entries and questions. For tax filing and compliance advice you still need a qualified professional.' },
]

export default function AiPoweredErpPage() {
  return (
    <div style={{ background: '#FFFDF5', fontFamily: 'Plus Jakarta Sans' }}>
      <MarketingNav />

      <section className="px-6 py-16">
        <div className="max-w-4xl mx-auto">
          <SeoBreadcrumb items={[{ label: 'Best', href: '/best' }, { label: 'AI-Powered ERP' }]} />
          <h1 className="text-4xl md:text-5xl font-black mb-6" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
            AI-Powered ERP: What to Look For
          </h1>
          <p className="text-lg mb-8" style={{ color: '#64748B' }}>
            Almost every business tool now says &ldquo;AI-powered&rdquo;. For a small business the useful
            question is simple: does the assistant save you work, and can you trust what it does with your records?
          </p>
          <Link href="/signup"
            className="px-6 py-3 rounded-full text-sm font-black text-white inline-flex items-center gap-2 hover:opacity-90 transition-opacity"
            style={{ background: '#8B5CF6', border: '2px solid #1E293B', boxShadow: '3px 3px 0px #1E293B' }}>
            Start Free Trial <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <section className="px-6 pb-16" style={{ background: '#F8FAFC' }}>
        <div className="max-w-4xl mx-auto py-16">
          <h2 className="text-2xl font-black mb-6" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>
            Seven checks before you choose
          </h2>
          <ul className="space-y-3">
            {criteria.map(item => (
              <li key={item} className="flex items-start gap-3 text-sm" style={{ color: '#475569' }}>
                <Check size={18} className="flex-shrink-0 mt-0.5" style={{ color: '#34D399' }} />{item}
              </li>
            ))}
          </ul>
          <p className="text-sm mt-8" style={{ color: '#64748B' }}>
            This is how Samyojak is designed: the assistant reads your live records, shows a preview, waits
            for your approval, and lets you import your spreadsheets with a preview first.
          </p>
        </div>
      </section>

      <section className="px-6 pb-16">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-black mb-6" style={{ fontFamily: 'Outfit', color: '#1E293B' }}>Frequently asked questions</h2>
          <SeoFaqAccordion faqs={faqs} />
        </div>
      </section>

      <section className="px-6 pb-16">
        <div className="max-w-4xl mx-auto flex flex-wrap gap-3">
          <Link href="/features/ai-assistant" className="text-sm font-bold hover:underline" style={{ color: '#8B5CF6' }}>See the AI assistant →</Link>
          <Link href="/migration/from-excel" className="text-sm font-bold hover:underline" style={{ color: '#8B5CF6' }}>Move from Excel to Samyojak →</Link>
          <Link href="/alternatives/zoho" className="text-sm font-bold hover:underline" style={{ color: '#8B5CF6' }}>Zoho alternative →</Link>
          <Link href="/alternatives/odoo" className="text-sm font-bold hover:underline" style={{ color: '#8B5CF6' }}>Odoo alternative →</Link>
        </div>
      </section>

      <SeoCtaSection heading="Try the assistant on your own data" subheading="Start your free trial, import a spreadsheet and ask your first question." />
      <MarketingFooter />
    </div>
  )
}
