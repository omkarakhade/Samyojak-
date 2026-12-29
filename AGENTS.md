# AGENTS.md - Samyojak (shared by Claude and Google Antigravity)

Owner: Omkar (solo founder, works from a phone only). Claude and Antigravity are both his partners on this repo.
Read this file fully before you change anything. Update the HANDOFF LOG at the bottom when you finish.

## What Samyojak is
AI-powered adaptive ERP SaaS: "An ERP that adjusts to you". The home screen is a chat at /ai. Questions ("show low stock") are answered by code-computed report cards. Commands ("invoice Sharma 2 laptops at 50k") go to the agent, which only PROPOSES changes; the owner confirms; everything can be undone. Any spreadsheet can be imported with no field mapping.
Goal: global market, not India-only. Honest claims only (no fake reviews, no features we have not built).

## Stack
- Next.js 16.5.x + React 19 (middleware is proxy.ts), TypeScript
- Supabase (auth + all data; Airtable is fully removed). Project ref: wavcmghlcstwlcllrudf
- Vercel hosting, main branch auto-deploys to www.samyojak-erp.com
- Dodo Payments (Samyojak subscriptions only), Resend (email), Groq models (agent + vision)
- Design: Playful Geometric, Outfit + Plus Jakarta Sans, violet #8B5CF6
- Tests: `npm test` (offline). `npm run test:live` needs GROQ_API_KEY.

## Hard rules (both agents)
1. Never print, commit or paste secrets or API keys. Env vars live in Vercel only.
2. Always give COMPLETE file replacements with the file path (Omkar edits on a phone; partial snippets break files).
3. Code a whole series first, then deploy once. Do not deploy piece by piece.
4. Do not copy ERPNext code (GPL-3.0). Build features independently.
5. Run `npm test` before pushing to main. Do not push to main if tests fail.
6. Do not touch real customer data. Demo and test data may be deleted.
7. Table `agent_notes` belongs to the PRODUCT (the in-app agent's learned habits per owner). Do NOT use it for agent-to-agent notes. Use the HANDOFF LOG below.
8. No marketing or site claims we cannot back up.

## How we split work (avoid editing the same file)
- Before you start: pull latest, read the HANDOFF LOG, claim an area in "IN PROGRESS".
- Default split (Omkar can change it):
  - Claude: backend, agent logic, lib/*, API routes, database, tests, SEO/content copy
  - Antigravity: UI screens, components, styling, mobile layout, previews
- Use your own branch (claude/<topic> or agy/<topic>). Omkar merges to main. Small direct fixes to main are fine only if nobody else is in that file.
- If you must change a file in the other agent's area, say so in the log first.

## HANDOFF LOG (newest first; keep each entry to 1-3 lines)
IN PROGRESS:
- (nobody yet)

DONE:
- 2026-12-29 Claude: created this file.
