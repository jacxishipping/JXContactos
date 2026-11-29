# Nexus roadmap

Multi-domain AI agent SaaS. One active domain per session; shared chat/memory shell; human Approve / Modify / Reject for high-stakes actions.

## Status

| Domain | Status | Notes |
| --- | --- | --- |
| Contract Lifecycle | **Done** | Intake, extraction, risk scorecard, renewal calendar, negotiation brief |
| Compliance Evidence & Gap Analysis | **Done** | Assessments, evidence mapping, matrix, gaps, package, remediation roadmap |
| Underwriting & Decision Support | **Done** | Cases, scoring, red flags, decision memo, conditions, comparative analysis |
| Specialized Engineering | **Done** | Issue briefs, architecture notes, quality flags, fix plan, PR draft |
| General Research & Analysis | **Next** | Fallback domain in prompt/switcher; no dedicated workspace/tools yet |

Platform scaffold (Next.js App Router, Vercel AI SDK streaming + tools, Drizzle `memories`, domain switcher, review gate) is **done**.

## Done

### Scaffold

- Dashboard with domain switcher (`src/app/page.tsx`, `src/components/domain-switcher.tsx`)
- Streaming agent + runtime Active Domain / User Context injection (`src/app/api/chat/route.ts`, `src/lib/prompt.ts`)
- Shared tools: `saveMemory`, `recallMemories`, `proposeAction`, `createDeadlineAlert` (`src/lib/tools.ts`)
- Unified Postgres `memories` (+ in-memory fallback) and base prompt at `prompts/nexus-system-prompt.md`

### Contract Lifecycle (default)

- Workspace + API + deterministic risk / renewal / brief engines
- Domain tools and `contracts` persistence (`drizzle/0001_contracts.sql`)
- Verify: `npm run verify:contract`

### Compliance Evidence & Gap Analysis

- Workspace + API + deterministic gap / matrix / package / roadmap engines
- Domain tools and `compliance_assessments` persistence (`drizzle/0002_compliance.sql`)
- Verify: `npm run verify:compliance`

### Underwriting & Decision Support

- Workspace + API + deterministic red flags / memo / conditions / comparative engines
- Domain tools and `underwriting_cases` persistence (`drizzle/0003_underwriting.sql`)
- Verify: `npm run verify:underwriting`

### Specialized Engineering

- Workspace + API + deterministic quality / architecture / fix-plan / PR-draft engines
- Domain tools and `engineering_briefs` persistence (`drizzle/0004_engineering.sql`)
- Verify: `npm run verify:engineering`
- Key paths: `src/components/engineering/*`, `src/lib/engineering/*`, `src/app/api/engineering/**`

## Next

### General Research & Analysis

Focus: open-ended research, summarization, cited cross-domain questions (fallback mode).

Planned shape (mirror Contract / Compliance / Underwriting / Engineering):

1. Lightweight Research workspace (query / sources / brief) or chat-only polish — `src/components/research/*`
2. Domain lib (`src/lib/research/*`) — types, schema, store, analyze, citation helpers
3. API routes (`src/app/api/research/**`) when persistence is needed
4. Research tools + runtime operating addendum in `src/lib/prompt.ts` / `src/lib/tools.ts`
5. Optional migration under `drizzle/` and `npm run verify:research`
6. Fixtures under `fixtures/` for smoke tests

Constraints: stay factual, cite sources, clearly separate analysis from recommendation; never invent citations.

## Cross-cutting (later)

- Stronger User Context assembly (recent decisions, open deadlines, domain record summaries)
- Auth / multi-tenant isolation
- Richer framework catalogs (ISO 27001, HIPAA, GDPR beyond stubs)
- Production Postgres-only paths; trim in-memory fallbacks for deploy
- Observability for tool approvals and domain switches

## Conventions for new domains

Follow the pattern used by Contract / Compliance / Underwriting / Engineering:

| Layer | Location |
| --- | --- |
| Domain id + labels | `src/lib/domains.ts` |
| Types / schema / store / analyze / engines | `src/lib/<domain>/` |
| Workspace UI | `src/components/<domain>/` |
| REST API | `src/app/api/<domain>/` |
| Agent tools + addendum | `src/lib/tools.ts`, `src/lib/prompt.ts` |
| SQL migration | `drizzle/000N_<domain>.sql` |
| Fixtures + verify script | `fixtures/`, `scripts/verify-<domain>-logic.ts` |
| README section | Document workspace steps, tools, fixtures, verify script |

Accuracy rules are universal: never invent facts; label missing data; high-stakes actions go through `proposeAction`.

## Docs

- Agent guidance: [`AGENTS.md`](./AGENTS.md)
- System prompt: [`prompts/nexus-system-prompt.md`](./prompts/nexus-system-prompt.md)
- Setup & domain overview: [`README.md`](./README.md)
