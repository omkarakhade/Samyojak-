// Funnel events, sent to Vercel Analytics. Never pass personal data (email, name, company) here.
import { track as vaTrack } from '@vercel/analytics'

export type FunnelEvent =
  | 'hero_cta_click'
  | 'how_it_works_click'
  | 'nav_cta_click'
  | 'footer_cta_click'
  | 'pricing_view'
  | 'signup_started'
  | 'signup_completed'
  | 'signup_failed'
  | 'onboarding_completed'
  | 'ai_assistant_used'
  | 'checkout_started'

export function trackEvent(name: FunnelEvent, props?: Record<string, string | number | boolean>) {
  try { vaTrack(name, props) } catch { /* analytics must never break the page */ }
}
