# Nexus

Multi-domain AI agent SaaS for Contract Lifecycle, Compliance Evidence, Underwriting, Specialized Engineering, and General Research — with human-in-the-loop Approve / Modify / Reject gates and domain-scoped Postgres memory.

## Stack

- Next.js App Router + TypeScript + Tailwind CSS
- Vercel AI SDK (`streamText` + tools + `useChat`)
- Postgres memories via Drizzle (`memories.domain` column)
- System prompt in `prompts/nexus-system-prompt.md` with per-request **Active Domain** + **User Context** injection

## Setup

```bash
npm install
cp .env.example .env.local
```

### Environment

| Variable | Required | Description |
| --- | --- | --- |
| `AI_GATEWAY_API_KEY` | Yes (for chat) | [Vercel AI Gateway](https://vercel.com/docs/ai-gateway) API key |
| `AI_MODEL` | No | Gateway model id (default `openai/gpt-4o-mini`) |
| `DATABASE_URL` | No | Postgres URL. Without it, memories use in-process storage (dev-only) |

### Database

```bash
# Apply schema (requires DATABASE_URL)
npm run db:push

# Or run the SQL migration manually
psql "$DATABASE_URL" -f drizzle/0000_init.sql
```

### Develop

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Default active domain is **Contract Lifecycle**. Use the domain switcher to change sessions; chat history resets per domain switch. Memories stay scoped by domain.

## Product behavior

1. Dashboard switches domains (Contract / Compliance / Underwriting / Engineering / Research).
2. Each chat request injects Active Domain + User Context into the Nexus system prompt.
3. Tools: `saveMemory`, `recallMemories`, `proposeAction`, `createDeadlineAlert`.
4. `proposeAction` requires human **Approve / Modify / Reject** before execution (`toolApproval: user-approval`).
5. Memories persist in Postgres when `DATABASE_URL` is set (unified `memories` table with `domain` column).

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Local development |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run db:push` | Push Drizzle schema to Postgres |
| `npm run db:generate` | Generate migrations |
| `npm run lint` | ESLint |

## Deploy

Deploy on Vercel. Set `AI_GATEWAY_API_KEY` and `DATABASE_URL` in project environment variables. Bind HTTP to the platform-provided port (Vercel handles this for Next.js).
