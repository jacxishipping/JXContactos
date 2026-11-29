# Nexus

Multi-domain AI agent SaaS for Contract Lifecycle, Compliance Evidence, Underwriting, Specialized Engineering, and General Research — with human-in-the-loop Approve / Modify / Reject gates and domain-scoped Postgres memory.

## Stack

- Next.js App Router + TypeScript + Tailwind CSS
- Vercel AI SDK (`streamText` / `generateObject` + tools + `useChat`)
- Postgres via Drizzle: unified `memories` (`domain` column) + dedicated `contracts` table for extracts / scorecards / calendars / briefs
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
| `DATABASE_URL` | No | Postgres URL. Without it, memories + contracts use in-process storage (dev-only) |

### Database

```bash
# Apply schema (requires DATABASE_URL)
npm run db:push

# Or run SQL migrations manually
psql "$DATABASE_URL" -f drizzle/0000_init.sql
psql "$DATABASE_URL" -f drizzle/0001_contracts.sql
```

### Develop

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Default active domain is **Contract Lifecycle**. Use the domain switcher to change sessions; chat history resets per domain switch. Memories and contracts stay scoped appropriately.

### Verify contract logic

```bash
npm run verify:contract
```

Applies the sample grounded extraction through risk / renewal / brief engines (no model call).

## Product behavior

1. Dashboard switches domains (Contract / Compliance / Underwriting / Engineering / Research).
2. Each chat request injects Active Domain + User Context into the Nexus system prompt.
3. Contract workspace persists extracts in `contracts` (or in-memory fallback) and also writes domain memories.
4. Shared tools: `saveMemory`, `recallMemories`, `proposeAction`, `createDeadlineAlert`.
5. `proposeAction` requires human **Approve / Modify / Reject** before execution (`toolApproval: user-approval`).
6. Accuracy: never invent contract terms; label assumptions and confidence.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Local development |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run verify:contract` | Deterministic contract artifact smoke test |
| `npm run db:push` | Push Drizzle schema to Postgres |
| `npm run db:generate` | Generate migrations |
| `npm run lint` | ESLint |

## Docs

- Product feature notes: see project store doc `docs/contract-domain-features.md` (authored with this change set)
- Base system prompt: `prompts/nexus-system-prompt.md`

## Deploy

Deploy on Vercel. Set `AI_GATEWAY_API_KEY` and `DATABASE_URL` in project environment variables. Bind HTTP to the platform-provided port (Vercel handles this for Next.js).
