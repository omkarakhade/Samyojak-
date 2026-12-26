import type { Metadata } from 'next'
import './globals.css'
import { Inter, Instrument_Serif } from 'next/font/google'
import CookieBanner from '@/components/CookieBanner'
import SessionManager from '@/components/SessionManager'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/next'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-serif', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL('https://www.samyojak-erp.com'),
  title: {
    default: 'Samyojak: One Workspace for Your Whole Business',
    template: '%s | Samyojak ERP',
  },
  description: 'One workspace for customers, sales, invoices, stock, HR and projects. Import your spreadsheet, ask the assistant, and approve every change before it is saved.',
  keywords: [
    'ERP', 'CRM', 'GST invoicing', 'inventory management',
    'HR software', 'project management', 'SaaS ERP',
    'small business ERP', 'AI ERP', 'business software India',
    'AI agent for business', 'agentic ERP', 'AI accounting assistant', 'ERP you can talk to',
  ],
  authors: [{ name: 'Samyojak', url: 'https://www.samyojak-erp.com' }],
  creator: 'Samyojak',
  publisher: 'Samyojak',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://www.samyojak-erp.com',
    siteName: 'Samyojak',
    title: 'Samyojak: One Workspace for Your Whole Business',
    description: 'One workspace for customers, sales, invoices, stock, HR and projects. Import your spreadsheet, ask the assistant, and approve every change before it is saved.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Samyojak: One Workspace for Your Whole Business',
    description: 'One workspace for customers, sales, invoices, stock, HR and projects. Import your spreadsheet, ask the assistant, and approve every change before it is saved.',
  },
  alternates: { canonical: './' },
  icons: { icon: '/favicon.svg', shortcut: '/favicon.svg' },
}

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'SoftwareApplication',
      '@id': 'https://www.samyojak-erp.com/#software',
      name: 'Samyojak',
      description: 'An AI agent that records and answers for your business: invoices, stock, leads, returns and production. Every change is approved by you and can be undone.',
      url: 'https://www.samyojak-erp.com',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      offers: {
        '@type': 'AggregateOffer',
        lowPrice: '4.99',
        highPrice: '1299',
        priceCurrency: 'USD',
        offerCount: '36',
      },
      featureList: [
        'CRM with AI lead scoring',
        'Universal tax invoicing GST VAT HST Sales Tax',
        'Inventory management with free QR codes',
        'HR and payroll management',
        'Project management Kanban board',
        'Tax reports GSTR-1 format',
        'AI business intelligence',
        'Support ticket system',
        'White label program',
        'Mobile-first design',
      ],
    },
    {
      '@type': 'Organization',
      '@id': 'https://www.samyojak-erp.com/#organization',
      name: 'Samyojak',
      url: 'https://www.samyojak-erp.com',
      description: 'Samyojak builds an agentic ERP: an AI agent that records and answers for growing businesses worldwide.',
      contactPoint: {
        '@type': 'ContactPoint',
        email: 'hello@samyojak-erp.com',
        contactType: 'customer support',
      },
    },
    {
      '@type': 'WebSite',
      '@id': 'https://www.samyojak-erp.com/#website',
      url: 'https://www.samyojak-erp.com',
      name: 'Samyojak',
      description: 'The AI agent that runs your business records',
      publisher: { '@id': 'https://www.samyojak-erp.com/#organization' },
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'What is Samyojak?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Samyojak is an all-in-one AI-powered ERP for modern businesses including CRM, invoicing, inventory with QR codes, HR, projects, and tax reports.',
          },
        },
        {
          '@type': 'Question',
          name: 'How much does Samyojak cost?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Plans start at $4.99 per week for India, $6.99 for global, $9.99 for western markets. Weekly plans include a bonus period; monthly and yearly plans include a 14-day free trial.',
          },
        },
        {
          '@type': 'Question',
          name: 'Does Samyojak support GST and VAT?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. Universal tax engine supports GST, VAT, HST, Sales Tax across 15 countries.',
          },
        },
        {
          '@type': 'Question',
          name: 'Does Samyojak work on mobile?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. Mobile-first design with dedicated bottom navigation bar.',
          },
        },
      ],
    },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${serif.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>
      <body style={{ fontFamily: 'var(--font-inter), Inter, system-ui, sans-serif' }}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:px-6 focus:py-3 focus:rounded-xl focus:font-bold focus:text-white"
          style={{ background: '#4A38F2' }}
        >
          Skip to main content
        </a>
        <main id="main-content">
          {children}
        </main>
        <CookieBanner />
        <SessionManager />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
