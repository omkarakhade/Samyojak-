# AGENTS.md - Samyojak

Samyojak is built by Omkar (founder, works only from a phone) and Claude as partners. Claude is the lead builder. Google Antigravity is the backup: it takes over when Claude's usage limit runs out. If you are Antigravity, read this whole file, then the HANDOFF LOG, before touching code. Omkar tests on his phone and cannot resolve merge conflicts easily, so keep changes safe and simple.

## Product in one minute
AI-powered adaptive ERP SaaS, tagline "An ERP that adjusts to you". Home is the chat at /ai.
- Questions ("show low stock", "who owes me money") are answered by code-computed report cards (lib/insights.ts), no AI cost.
- Commands ("invoice Sharma 2 laptops at 50k", "new lead Neha") go to the agent (lib/agentTools.ts, agentPlan.ts). The agent only PROPOSES; the owner confirms; every change can be undone.
- Any spreadsheet imports with no field mapping (UniversalImport, /api/universal-import). Data is stored as JSON per record in Supabase table `records` (columns user_id, module, data jsonb).
- The agent behaves like a human clerk: asks the few missing details once (paid or not, phone, GST, bill no). Rules live in lib/agentKnowledge.ts.
- Global product: tax rules for IN, UK, UAE, SG, AU, CA, NZ, EU, US (lib/worldTax.ts, indiaGst.ts, taxRules.ts). Honest claims only.

## Stack and layout
Next.js 16.5.x + React 19 (middleware file is proxy.ts), TypeScript, Tailwind, Supabase (auth + data), Vercel (main auto-deploys to www.samyojak-erp.com), Dodo Payments (Samyojak subscriptions only), Resend (email), Groq models (agent; vision for photo-to-records).
- app/<module>/page.tsx: one folder per module (crm, invoices, inventory, hr, projects, bom, production, quality, returns, counter POS, journal, bank, budgets, currencies, timesheets, attendance, leave, claims, tickets, approvals, recurring, sales-orders, purchase-orders, quotations, recruiting, vendors, reports, bi, settings, admin...). app/api/* are server routes.
- Marketing/SEO: app/{best,compare,alternatives,glossary,industries,solutions,tax,learn,resources}, lib/seoPages.ts, lib/altPages.ts, lib/landing.ts.
- components/ModulePage.tsx is the reusable page for simple modules. components/UniversalDataView.tsx is the generic table.
- lib/ holds the logic: ledger.ts (automatic double-entry books), payroll.ts, depreciation.ts, production.ts, leadScore.ts, paymentSplit.ts, planAccess.ts (which plan unlocks which module), aiGuard.ts (per-user AI rate limits, model tiers, usage logs), agentMemory.ts (per-owner learned habits in Supabase table `agent_notes`).
- tests/*.test.js: offline tests (~130). tests/live-eval.js: golden cases against the real model.

## Supabase
Project ref wavcmghlcstwlcllrudf (ap-south-1). Tables: records, subscriptions, support_tickets, agent_notes. Airtable is fully removed.
- `agent_notes` is PRODUCT data (the in-app agent's memory per owner). Never use it for agent-to-agent notes.
- Omkar's own CRM for his outreach is module 'CRM' in `records` under his user id. Do not delete or edit those rows unless asked.
- Trial: 14 days, data stays in Supabase after trial and after paying. Unpaid data is purged only after the final warning email.

## Hard rules
1. Never print, log or commit secrets or API keys. Env vars live in Vercel only.
2. Give COMPLETE file replacements with the path when handing code to Omkar. No partial snippets.
3. Build a whole series first, then deploy once. No piece-by-piece deploys.
4. Run `npm test` before anything goes to main. If tests fail, do not merge or push.
5. Do not copy ERPNext code (GPL-3.0). Build features independently.
6. Do not touch real customer data. Demo/test data may be deleted.
7. No marketing or site claim that the product cannot do. No invented reviews or ratings.
8. Do not mention Omkar, "founder" or Pune in marketing copy; write as "we"/Samyojak. Do not claim to be a big company.
9. Dodo is only for Samyojak subscriptions.

## How to work as backup (Antigravity)
1. `git pull` main. Read the HANDOFF LOG and NEXT UP below.
2. Write your plan in IN PROGRESS before editing.
3. Work on a branch `agy/<topic>` and tell Omkar to merge it. Small safe fixes that pass `npm test` can go straight to main.
4. When done, move your entry to DONE with the commit id and what Omkar should test on his phone.
5. When Claude comes back, it reads the log and continues from it. Do not rewrite files you were not asked to change.

## Known gaps (honest list)
- Invoice stock deduction takes from the first warehouse row only. No serial-level tracking beyond the field.
- TDS in payroll is an estimate. GST return is figures only (no portal filing).
- Currency conversion applies in the books only; other reports show raw amounts.
- Counter (POS) has no thermal-printer drivers. No QR scan-to-open link (QR text is name | SKU | price).
- Offline mode exists but must not be advertised.
- First-use flow (tappable starter sentence, sample data, 24h reminder email) is agreed but not built.
- Connector layer (user connects HubSpot / a bulk-mail tool, leads flow into Samyojak) is a roadmap idea, not built.

## NEXT UP (priority order; Omkar can reorder)
1. First-use flow for new signups (the funnel shows outside users log in once and add nothing).
2. Make sure every claim on marketing pages matches shipped features.
3. SEO/AEO pages aimed at paying users (free invoice maker stays, no usage cap).
4. Items from Known gaps, smallest first.

## HANDOFF LOG (newest first, 1-3 lines each)
IN PROGRESS:
- (nobody)

DONE:
- 2026-12-29 Claude: rewrote this file as a full takeover guide; Antigravity is backup, Claude is lead.
