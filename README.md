# Full-Stack Mock Interview

A live mock interview tool for full-stack software engineering roles. A visitor
optionally pastes a job posting or picks a seniority level, does a free-text
back-and-forth interview, and gets a structured feedback report at the end.

Scoped to full-stack SWE only for this public demo — if a pasted job posting
is clearly a different discipline, the app says so rather than attempting to
grade it. See `.claude/plans/partitioned-leaping-volcano.md` for the full
design writeup, and `.claude/agents/*.md` for the four LLM-stage prompts
(question generator, conductor, evaluator, report generator) as
Claude-Code-invocable dev tools for prototyping — the app itself calls the
Anthropic API directly from `lib/agents/*.ts`.

## Setup

1. Copy `.env.example` to `.env.local` and fill in:
   - `ANTHROPIC_API_KEY` — from the [Anthropic Console](https://console.anthropic.com/settings/keys).
   - `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` — from a free
     [Upstash Redis](https://console.upstash.com/) database created in REST
     mode. Used only for rate-limit counters, never for interview content.
2. Install dependencies and run the dev server:

   ```bash
   npm install
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000).

## Deploying (Vercel)

Add the same three environment variables to the Vercel project
(Production/Preview/Development) before deploying — the API key must never
be a `NEXT_PUBLIC_*` var, and it isn't: it's only read inside
`app/api/**/route.ts` and the server-only modules under `lib/agents/` and
`lib/anthropic-client.ts`.

## Cost / abuse guardrails

- Rate limits (`lib/rate-limit.ts`): 5 interviews / 24h and a 10-req/5min
  global burst cap on starting a session; 30 req/10min on the answer
  endpoint; 5 req/hour on report generation — all per IP via Upstash Redis.
- Session caps (`lib/session-caps.ts`): 10 core questions, up to 2
  follow-ups each (30-turn hard ceiling), a 35-minute wall-clock limit, and
  character caps on both the pasted job posting and each answer. These are
  enforced in application code and always override the model's own
  judgment about whether to ask "just one more" follow-up.
- No accounts, no server-side transcript storage — the client holds the
  interview transcript and re-sends it each turn to stateless API routes.
