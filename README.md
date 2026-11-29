# Nexus

Multi-domain AI agent SaaS for Contract Lifecycle, Compliance Evidence, Underwriting, Specialized Engineering, and General Research — with human-in-the-loop Approve / Modify / Reject gates and domain-scoped Postgres memory.

## Stack

- Next.js App Router + TypeScript + Tailwind CSS
- Vercel AI SDK (`streamText` / `generateObject` + tools + `useChat`)
- Postgres via Drizzle: unified `memories` (`domain` column) + dedicated `contracts`, `compliance_assessments`, `underwriting_cases`, `engineering_briefs`, and `research_briefs` tables
- System prompt in `prompts/nexus-system-prompt.md` with per-request **Active Domain** + **User Context** injection

## Contract Lifecycle (default domain)

Document workspace on the dashboard:

1. **Intake** — paste or upload contract text (`.txt`)
2. **Extraction** — structured fields (parties, term, auto-renewal, notice, pricing, liability, indemnity, SLAs, termination, data) with evidence + confidence; missing terms stay missing
3. **Risk scorecard** — deterministic flags (short notice, uncapped liability, missing TFC, price escalators, weak SLAs) with severity
4. **Renewal calendar** — notice deadlines derived only from extracted dates/notice windows
5. **Negotiation brief** — positions grounded in extraction + triggered flags (no invented clauses)
6. **Human gate** — high-stakes recommendations use `proposeAction` → Approve / Modify / Reject

Agent tools (Contract domain): `ingestContractDocument`, `listIngestedContracts`, `saveContractExtraction`, `getContractAnalysis`, `recomputeContractArtifacts`, plus shared memory / deadline / `proposeAction` tools.

Sample fixtures: `fixtures/sample-msa.txt`, `fixtures/sample-extraction.json`.

## Compliance Evidence & Gap Analysis

Control / evidence workspace (SOC 2 starter catalog; ISO 27001 / HIPAA / GDPR extensible):

1. **Intake** — create a framework assessment + evidence notes
2. **Mapping** — map evidence to controls with kinds, collection dates, population completeness, and OE status (never invented)
3. **Control status matrix** — satisfied / partial / gap / unmapped across the catalog
4. **Gap report** — stale evidence (>90 days), policy-only controls, incomplete populations, missing operating effectiveness
5. **Evidence package summary** — readiness blockers (undated, stale, untested)
6. **Remediation roadmap** — prioritized actions; each requires Approve / Modify / Reject
7. **Human gate** — remediations use `proposeAction` → Approve / Modify / Reject

Agent tools (Compliance domain): `createComplianceAssessment`, `listComplianceAssessments`, `listFrameworkControls`, `saveComplianceMapping`, `getComplianceAnalysis`, `recomputeComplianceArtifacts`, plus shared tools.

Sample fixtures: `fixtures/sample-compliance-notes.txt`, `fixtures/sample-compliance-mapping.json`.

## Underwriting & Decision Support

Case workspace for finance, insurance, credit, and equipment finance:

1. **Intake** — create a product-type case + submission notes
2. **Data points & scoring** — structured fields with evidence, thresholds, and catalog criteria (never invent numbers)
3. **Red flags** — incomplete data, outlier financials, concentration risk, policy exceptions
4. **Decision memo** — risk rating + approve / decline / refer with grounded rationale
5. **Conditions** — remedial / precedent conditions from flags and gaps only
6. **Comparative analysis** — submitted values vs stated thresholds only (no invented peer/market figures)
7. **Human gate** — decisions and conditions use `proposeAction` → Approve / Modify / Reject

Agent tools (Underwriting domain): `createUnderwritingCase`, `listUnderwritingCases`, `listScoringCriteria`, `saveUnderwritingCaseData`, `getUnderwritingAnalysis`, `recomputeUnderwritingArtifacts`, plus shared tools.

Sample fixtures: `fixtures/sample-underwriting-case.txt`, `fixtures/sample-underwriting-datapoints.json`.

## Specialized Engineering

Issue / debug workspace for Next.js, Vercel, React, TypeScript, AI SDK, and related stack work:

1. **Intake** — create a stack-focus brief + issue/debug notes
2. **Issue brief** — symptoms, repro, expected/actual, environment facts, named files (never invent undocumented framework behavior)
3. **Architecture notes** — components and flows grounded only in the brief
4. **Quality flags** — missing repro, undocumented assumptions, speculative APIs, high-stakes changes
5. **Fix plan** — step-by-step actions with verification; high-stakes steps require approval
6. **PR draft** — description grounded in brief + plan only (no invented diffs/CI)
7. **Human gate** — merge / deploy / migration proposals use `proposeAction` → Approve / Modify / Reject

Agent tools (Engineering domain): `createEngineeringBrief`, `listEngineeringBriefs`, `listEngineeringStackHints`, `saveEngineeringIssueBrief`, `getEngineeringAnalysis`, `recomputeEngineeringArtifacts`, plus shared tools.

Sample fixtures: `fixtures/sample-engineering-issue.txt`, `fixtures/sample-engineering-brief.json`.

## General Research & Analysis

Research workspace for open-ended questions with cited notes and separated synthesis:

1. **Intake** — create a topic-focus brief + research notes / source excerpts
2. **Research brief** — question, scope, known facts, open questions, gaps (never invent sources)
3. **Sourced notes** — claims linked to citation stub ids; unsourced claims stay labeled
4. **Citation stubs** — title / locator / publisher only when provided — never invented
5. **Synthesis** — analysis findings and recommendations in separate sections
6. **Quality flags** — missing sources, unsourced claims, incomplete stubs, high-stakes recommendations
7. **Human gate** — recommendations use `proposeAction` → Approve / Modify / Reject

Agent tools (Research domain): `createResearchBrief`, `listResearchBriefs`, `listResearchTopicHints`, `saveResearchPacket`, `getResearchAnalysis`, `recomputeResearchArtifacts`, plus shared tools.

Sample fixtures: `fixtures/sample-research-notes.txt`, `fixtures/sample-research-packet.json`.

## Setup

```bash
npm install
cp .env.example .env.local
```

### Environment

Configure **one** AI path (Gateway, custom OpenAI-compatible provider, or direct OpenAI). You can also set a custom provider at runtime via **AI provider** in the dashboard (API keys are encrypted server-side and never returned to the browser).

| Variable | Required | Description |
| --- | --- | --- |
| `AI_GATEWAY_API_KEY` | One of the AI keys | [Vercel AI Gateway](https://vercel.com/docs/ai-gateway) API key |
| `AI_BASE_URL` | With `AI_API_KEY` | OpenAI-compatible base URL (e.g. `https://api.groq.com/openai/v1`) |
| `AI_API_KEY` | With `AI_BASE_URL` | API key for the custom provider (`CUSTOM_AI_API_KEY` alias also works) |
| `OPENAI_API_KEY` | Alternative | Direct OpenAI when not using Gateway or a custom base URL |
| `AI_MODEL` | No | Model id (Gateway: `openai/gpt-4o-mini`; custom/OpenAI: provider id e.g. `gpt-4o-mini`) |
| `AI_SETTINGS_SECRET` | Recommended in prod | Secret used to encrypt runtime API keys saved from Settings |
| `DATABASE_URL` | No | Postgres URL. Without it, memories + domain records use in-process storage (dev-only) |

**Resolution order:** runtime Settings (custom base URL + key) → env `AI_BASE_URL` + `AI_API_KEY` → AI Gateway → `OPENAI_API_KEY`. Custom providers use the Vercel AI SDK `createOpenAI({ baseURL, apiKey }).chat(modelId)` Chat Completions path so OpenAI-compatible hosts work.

### Database

```bash
# Apply schema (requires DATABASE_URL)
npm run db:push

# Or run SQL migrations manually
psql "$DATABASE_URL" -f drizzle/0000_init.sql
psql "$DATABASE_URL" -f drizzle/0001_contracts.sql
psql "$DATABASE_URL" -f drizzle/0002_compliance.sql
psql "$DATABASE_URL" -f drizzle/0003_underwriting.sql
psql "$DATABASE_URL" -f drizzle/0004_engineering.sql
psql "$DATABASE_URL" -f drizzle/0005_research.sql
```

### Develop

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Default active domain is **Contract Lifecycle**. Use the domain switcher for Compliance, Underwriting, Engineering, and Research; chat history resets per domain switch. Memories and domain records stay scoped appropriately.

### Verify domain logic

```bash
npm run verify:contract
npm run verify:compliance
npm run verify:underwriting
npm run verify:engineering
npm run verify:research
```

Applies sample grounded fixtures through deterministic engines (no model call).

## Product behavior

1. Dashboard switches domains (Contract / Compliance / Underwriting / Engineering / Research).
2. Each chat request injects Active Domain + User Context into the Nexus system prompt.
3. Domain workspaces persist in dedicated tables (`contracts`, `compliance_assessments`, `underwriting_cases`, `engineering_briefs`, `research_briefs`) or in-memory fallback, and write domain memories (`domain=…`).
4. Shared tools: `saveMemory`, `recallMemories`, `proposeAction`, `createDeadlineAlert`.
5. `proposeAction` requires human **Approve / Modify / Reject** before execution (`toolApproval: user-approval`).
6. Accuracy: never invent contract terms, compliance evidence, underwriting numbers, undocumented engineering framework behavior, or research citations; label assumptions, gaps, and confidence; keep research analysis separate from recommendations.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Local development |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run verify:contract` | Deterministic contract artifact smoke test |
| `npm run verify:compliance` | Deterministic compliance gap/matrix/package/roadmap smoke test |
| `npm run verify:underwriting` | Deterministic underwriting red-flag/memo/conditions/comparative smoke test |
| `npm run verify:engineering` | Deterministic engineering quality/architecture/fix-plan/PR smoke test |
| `npm run verify:research` | Deterministic research citations/notes/synthesis/quality smoke test |
| `npm run db:push` | Push Drizzle schema to Postgres |
| `npm run db:generate` | Generate migrations |
| `npm run lint` | ESLint |

## Docs

- Roadmap (domain status + next): [`ROADMAP.md`](./ROADMAP.md)
- Agent guidance: [`AGENTS.md`](./AGENTS.md)
- Product feature notes: project store `docs/contract-domain-features.md`, `docs/compliance-domain-features.md`, `docs/underwriting-domain-features.md`, `docs/engineering-domain-features.md`, `docs/research-domain-features.md`
- Base system prompt: `prompts/nexus-system-prompt.md`

## Deploy

Deploy on Vercel. Set your AI provider env (`AI_GATEWAY_API_KEY`, or `AI_BASE_URL` + `AI_API_KEY`, or `OPENAI_API_KEY`), optional `AI_SETTINGS_SECRET`, and `DATABASE_URL` in project environment variables. Bind HTTP to the platform-provided port (Vercel handles this for Next.js).
