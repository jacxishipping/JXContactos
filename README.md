# Nexus

Multi-domain AI agent SaaS for Contract Lifecycle, Compliance Evidence, Underwriting, Specialized Engineering, and General Research — with human-in-the-loop Approve / Modify / Reject gates and domain-scoped Postgres memory.

## Stack

- Next.js App Router + TypeScript + Tailwind CSS
- Vercel AI SDK (`streamText` / `generateObject` + tools + `useChat`)
- Postgres via Drizzle: unified `memories` (`domain` column) + dedicated `contracts`, `compliance_assessments`, and `underwriting_cases` tables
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

## Setup

```bash
npm install
cp .env.example .env.local
```

### Environment

| Variable | Required | Description |
| --- | --- | --- |
| `AI_GATEWAY_API_KEY` | Yes (for chat / AI extract) | [Vercel AI Gateway](https://vercel.com/docs/ai-gateway) API key |
| `AI_MODEL` | No | Gateway model id (default `openai/gpt-4o-mini`) |
| `DATABASE_URL` | No | Postgres URL. Without it, memories + contracts + assessments + underwriting cases use in-process storage (dev-only) |

### Database

```bash
# Apply schema (requires DATABASE_URL)
npm run db:push

# Or run SQL migrations manually
psql "$DATABASE_URL" -f drizzle/0000_init.sql
psql "$DATABASE_URL" -f drizzle/0001_contracts.sql
psql "$DATABASE_URL" -f drizzle/0002_compliance.sql
psql "$DATABASE_URL" -f drizzle/0003_underwriting.sql
```

### Develop

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Default active domain is **Contract Lifecycle**. Use the domain switcher for Compliance, Underwriting, and other domains; chat history resets per domain switch. Memories and domain records stay scoped appropriately.

### Verify domain logic

```bash
npm run verify:contract
npm run verify:compliance
npm run verify:underwriting
```

Applies sample grounded fixtures through deterministic engines (no model call).

## Product behavior

1. Dashboard switches domains (Contract / Compliance / Underwriting / Engineering / Research).
2. Each chat request injects Active Domain + User Context into the Nexus system prompt.
3. Contract workspace persists extracts in `contracts`; Compliance persists assessments in `compliance_assessments`; Underwriting persists cases in `underwriting_cases` (or in-memory fallback) and writes domain memories (`domain=contract` / `domain=compliance` / `domain=underwriting`).
4. Shared tools: `saveMemory`, `recallMemories`, `proposeAction`, `createDeadlineAlert`.
5. `proposeAction` requires human **Approve / Modify / Reject** before execution (`toolApproval: user-approval`).
6. Accuracy: never invent contract terms, compliance evidence, or underwriting numbers; label assumptions, gaps, and confidence.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Local development |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run verify:contract` | Deterministic contract artifact smoke test |
| `npm run verify:compliance` | Deterministic compliance gap/matrix/package/roadmap smoke test |
| `npm run verify:underwriting` | Deterministic underwriting red-flag/memo/conditions/comparative smoke test |
| `npm run db:push` | Push Drizzle schema to Postgres |
| `npm run db:generate` | Generate migrations |
| `npm run lint` | ESLint |

## Docs

- Product feature notes: project store `docs/contract-domain-features.md`, `docs/compliance-domain-features.md`, `docs/underwriting-domain-features.md`
- Base system prompt: `prompts/nexus-system-prompt.md`

## Deploy

Deploy on Vercel. Set `AI_GATEWAY_API_KEY` and `DATABASE_URL` in project environment variables. Bind HTTP to the platform-provided port (Vercel handles this for Next.js).
