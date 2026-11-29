# AGENTS.md — Nexus

Guidance for coding agents working in this repository.

## Product

**Nexus** is a multi-domain AI digital-employee SaaS. Lock **exactly one** active domain per session unless the user explicitly asks to cross domains.

| Domain id | Label | Implementation |
| --- | --- | --- |
| `contract` | Contract Lifecycle (default) | Full workspace + tools + persistence |
| `compliance` | Compliance Evidence & Gap Analysis | Full workspace + tools + persistence |
| `underwriting` | Underwriting & Decision Support | Full workspace + tools + persistence |
| `engineering` | Specialized Engineering | Full workspace + tools + persistence |
| `research` | General Research & Analysis | Full workspace + tools + persistence |

See [`ROADMAP.md`](./ROADMAP.md) for status and planned work.

## Stack

- Next.js App Router + TypeScript + Tailwind
- Vercel AI SDK (`streamText` / `generateObject` + tools + `useChat`)
- Postgres via Drizzle (`memories` + domain tables); in-memory fallback without `DATABASE_URL`
- System prompt: `prompts/nexus-system-prompt.md` (inject Active Domain + User Context every request)

## Operating principles

- Accuracy, traceability, and auditability before speed.
- Never invent contract terms, compliance evidence, underwriting numbers, undocumented framework behavior, or citations. Missing → `missing` / null / labeled gap.
- Prefer structured outputs that can be stored and reviewed.
- High-stakes recommendations must use `proposeAction` → human Approve / Modify / Reject.
- Decision support only — not formal legal, financial, medical, or audit attestation.
- Default output shape when acting as Nexus: Active Domain, Executive Summary, Key Findings, Recommended Actions, Risks & Assumptions, Sources & Confidence, Next Steps for Human.

## Key paths

| Area | Path |
| --- | --- |
| Dashboard / domain shell | `src/app/page.tsx` |
| Domain registry | `src/lib/domains.ts` |
| Prompt + domain addenda | `src/lib/prompt.ts`, `prompts/nexus-system-prompt.md` |
| Agent tools | `src/lib/tools.ts` |
| Chat API | `src/app/api/chat/route.ts` |
| AI provider / settings | `src/lib/ai/*`, `src/app/api/settings/ai/route.ts`, `src/components/ai-settings.tsx` |
| Memories API / store | `src/app/api/memories/route.ts`, `src/lib/db/memories.ts` |
| Contract | `src/components/contract/*`, `src/lib/contract/*`, `src/app/api/contracts/**` |
| Compliance | `src/components/compliance/*`, `src/lib/compliance/*`, `src/app/api/compliance/**` |
| Underwriting | `src/components/underwriting/*`, `src/lib/underwriting/*`, `src/app/api/underwriting/**` |
| Engineering | `src/components/engineering/*`, `src/lib/engineering/*`, `src/app/api/engineering/**` |
| Research | `src/components/research/*`, `src/lib/research/*`, `src/app/api/research/**` |
| Review gate UI | `src/components/review-gate.tsx` |
| Schema / migrations | `src/lib/db/schema.ts`, `drizzle/` |
| Fixtures / verify | `fixtures/`, `scripts/verify-*-logic.ts` |

## Conventions when adding a domain

1. Register in `src/lib/domains.ts`.
2. Add `src/lib/<domain>/` (types, schema, store, analyze, deterministic engines).
3. Add workspace under `src/components/<domain>/` and wire it in `src/app/page.tsx`.
4. Add `src/app/api/<domain>/` routes (list / create / get / analyze pattern).
5. Gate domain tools in `src/lib/tools.ts`; add a runtime operating addendum in `src/lib/prompt.ts`.
6. Prefer deterministic post-processing for scorecards, flags, calendars, matrices, memos, fix plans — AI extracts structured facts; engines compute artifacts.
7. Add Drizzle migration + fixtures + `npm run verify:<domain>`; document in `README.md` and `ROADMAP.md`.

## Verification

```bash
npm run verify:contract
npm run verify:compliance
npm run verify:underwriting
npm run verify:engineering
npm run verify:research
npm run build
```

## Env

See `.env.example`: AI via `AI_GATEWAY_API_KEY`, or custom OpenAI-compatible `AI_BASE_URL` + `AI_API_KEY`, or `OPENAI_API_KEY`; optional `AI_MODEL`, `AI_SETTINGS_SECRET`, `DATABASE_URL`. Runtime Settings UI: `/api/settings/ai` + `src/lib/ai/provider.ts`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
