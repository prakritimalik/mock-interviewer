# Mock Interview Tool — Implementation Plan

## Context

The user wants a publicly-hosted, live mock interview tool: a stranger opens it, does a real full-stack SWE interview against an LLM interviewer, and gets a structured feedback report at the end. Because it's public and the API bill is the owner's, the build must bound cost (session caps, rate limiting) and minimize data collection (no accounts, no persisted transcripts beyond the live session). The directory (`/Users/prakriti/Downloads/mock-interviewer`) is currently empty except `PROMPT.md` — this is a greenfield build. `interview_bank.md` (referenced in the prompt) doesn't exist; the user asked us to draft it as part of this work.

Confirmed with the user: Next.js on Vercel; Anthropic Claude (Haiku for per-turn stages, Sonnet for the final report); a 10-question interview with follow-ups as warranted; Upstash Redis for rate limiting. This plan fills in the remaining architecture: session-state storage, concrete rate-limit/cost-cap numbers, the domain-lock mechanism, and the question bank/rubric structure.

The user's "4 subagents" are **not** Claude Code Task-tool subagents — they are 4 backend responsibilities, each a plain TypeScript function making one Anthropic Messages API call with its own system prompt and Zod-validated structured output.

## Confirmed model IDs (verified against current API docs)

- `claude-haiku-4-5` — Question Generator, Conductor, Evaluator (per-turn calls)
- `claude-sonnet-5` — Report Generator (once per session)
- Structured JSON output via `client.messages.parse()` with `output_config: { format: zodOutputFormat(schema) }` (helper from `@anthropic-ai/sdk/helpers/beta/zod` or `@anthropic-ai/sdk/helpers/zod` depending on SDK version — confirm import path against the installed SDK version at build time). This is the current, non-deprecated mechanism — NOT prefill, NOT forced tool-use. No beta header required; GA on both Haiku 4.5 and Sonnet 5.
- Haiku 4.5 does not support `effort`/adaptive thinking — omit those params on Haiku calls. Sonnet 5 runs adaptive thinking by default; leave default (no `thinking` override needed) for the once-per-session Report Generator call.

## Stack

Next.js (App Router, TypeScript), deployed on Vercel. `@anthropic-ai/sdk` and `ANTHROPIC_API_KEY` used only in server-only modules (`lib/agents/*`, `lib/anthropic-client.ts`) and route handlers — never imported by a `"use client"` component. This import-graph rule is what actually keeps the key out of the client bundle; verified at the end via bundle grep.

## Session state: client holds the transcript

The client holds the full transcript and re-sends it each turn to stateless API routes. No server-side store for conversation content — this is the cleanest fit for "don't collect/log more than needed" (zero server-side retention of interview content, by construction). Redis is used **only** for rate-limit counters (IP + timestamps), never interview content.

Consequence: routes must never trust client-supplied data for *size or count* even though they trust it for *content*. Every route re-validates transcript length, per-answer length, and turn/follow-up counters against server-side constants before calling any LLM.

## Rate limiting (`lib/rate-limit.ts`, named constants, `@upstash/ratelimit` + `@upstash/redis`)

| Constant | Default | Applies to |
|---|---|---|
| `SESSION_START_LIMIT` | 5 / 24h sliding window, per IP | `POST /api/interview/start` |
| `ANSWER_ENDPOINT_LIMIT` | 30 / 10 min, per IP | `POST /api/interview/answer` |
| `REPORT_ENDPOINT_LIMIT` | 5 / 1h, per IP | `POST /api/interview/report` |
| `GLOBAL_BURST_LIMIT` | 10 / 5 min, global (not per-IP) | `POST /api/interview/start` only — blunt circuit breaker against a traffic spike/bot swarm |

IP via `x-forwarded-for` (first entry), fallback `"unknown"` bucket. Each route: rate-limit check → 429 + `Retry-After` if tripped, before any Zod validation or LLM call.

## Session/turn cost backstop (`lib/session-caps.ts`, named constants)

| Constant | Default |
|---|---|
| `CORE_QUESTIONS` | 10 |
| `MAX_FOLLOWUPS_PER_QUESTION` | 2 |
| `MAX_TOTAL_TURNS` | 30 (10 × (1+2)) |
| `SESSION_WALL_CLOCK_LIMIT_MINUTES` | 35 |
| `MAX_ANSWER_CHARS` | 4000 |
| `MAX_JD_CHARS` | 6000 |

These are enforced in application code, never left to the LLM's judgment. On every `/api/interview/answer` call: Evaluator always runs; then the server computes whether `MAX_TOTAL_TURNS`, wall-clock, or per-question follow-up cap is hit — if so, skip the Conductor call and deterministically set `nextTurn.type` (`"nextQuestion"` or `"complete"`); only call the Conductor (for its qualitative follow-up-or-move-on decision) when no hard cap applies. This bounds total LLM calls per session to at most `MAX_TOTAL_TURNS` Evaluator calls + `MAX_TOTAL_TURNS` Conductor calls + 1 Question Generator + 1 Report Generator.

## Domain lock

Enforced only in the Question Generator (the only stage that ever sees the JD). Its structured output schema starts with `domainSupported: boolean`, `domainReason: string`, then `seniority`, then `questions` (empty if unsupported). System prompt: classify the JD against "full-stack SWE" *before* generating anything; if it's clearly a different discipline (ML/data science, mobile-only, embedded, DevOps/SRE-only, design-only), return `domainSupported: false` with a one-sentence reason rather than forcing questions onto it. `/api/interview/start` returns this as a normal 200; the frontend shows a dedicated notice and does not start the interview. No JD pasted → skip classification, static "full-stack only" disclosure copy on the landing page instead.

## Question bank + rubric (`lib/interview-bank.ts`, structured TS data — not markdown)

- `TOPICS`: `frontend`, `backend_api`, `databases`, `system_design_basics`, `debugging`, `testing`, `collaboration` — label + description each.
- `SEED_QUESTIONS`: keyed by seniority (`junior`/`mid`/`senior`) → topic → seed question objects (`id`, `prompt`, `topic`, `targetSeniority`, optional `followUpHints`). These are seeds the Question Generator remixes/adapts to a pasted JD, not a fixed script.
- `RUBRIC`: 3 dimensions — `structure`, `correctness_specificity`, `communication` — each 1–5 with a concrete description per level (what a 1 vs a 5 looks like), calibrated per seniority in the prose. Injected verbatim into the Evaluator's system prompt.

## API routes (Node.js runtime, POST only; gate order: rate-limit → Zod validate → session-cap check (answer route) → LLM call(s))

- **`POST /api/interview/start`** — `{jobPosting?, seniority?}` → Question Generator (Haiku) → `{domainSupported: false, domainReason}` or `{domainSupported: true, seniority, startedAt, questionPlan, firstQuestion}`.
- **`POST /api/interview/answer`** — `{transcript, currentAnswer, sessionMeta}` → Evaluator (Haiku) always, Conductor (Haiku) conditionally (per cap logic above) → `{evaluatorResult, nextTurn, sessionMeta}`.
- **`POST /api/interview/report`** — `{transcript, evaluatorResults, seniority}` → Zod-validate lengths/IDs against `MAX_TOTAL_TURNS` → Report Generator (Sonnet, once) → `{strengths, weaknesses, perQuestionScores, overallRead}`.

Known, deliberate tradeoff: `/report` trusts client-echoed `evaluatorResults` (only ever received verbatim from earlier `/answer` responses) rather than re-deriving scores server-side from the raw transcript — acceptable for a low-stakes public demo with no leaderboard value; a tampering visitor only inflates their own report.

## Prompt responsibilities per stage

- **Question Generator (Haiku):** domain classification first (short-circuit if unsupported) → resolve seniority (param → JD-inferred → `"mid"` default) → select/adapt ~10 questions from the bank spanning topics appropriate to seniority, adapting phrasing to JD specifics when present → strict JSON per schema.
- **Conductor (Haiku):** given transcript + latest Evaluator result (incl. flags) + remaining follow-up budget, decide `followup` vs `moveOn`. Repeated, explicit instruction: a follow-up must quote/closely paraphrase a specific detail the candidate actually said; generic follow-ups ("tell me more") are disallowed; if the answer was too vague to ground a follow-up, ask the candidate to be concrete about the specific vague phrase. Never sees the raw JD.
- **Evaluator (Haiku):** grades one answer against the rubric (injected verbatim, calibrated to seniority). No credit for undemonstrated skills/experience; don't infer competence from confident phrasing; when unsure, score low and say why; explicit `flags` field (`vague`/`incomplete`/`off-topic`) rather than defaulting to a generous middle score. Never sees the raw JD.
- **Report Generator (Sonnet, once):** synthesizes all Evaluator results + transcript into strengths (specific, cite questions), weaknesses (honest, not softened), per-question score summary, overall read calibrated to seniority. Never sees the raw JD either.

## Frontend (kept simple — this is a demo)

1. **Landing (`/`)** — "full-stack SWE only" disclosure banner, optional JD textarea (client char-cap), optional seniority picker, "Start Interview" button. Handles domain-unsupported response and 429 (`Retry-After`-based message).
2. **Interview (`/interview`)** — chat-style transcript, free-text input (char-capped), "Question X of 10" + elapsed time, disabled while awaiting response. On `nextTurn.type === "complete"` → calls `/api/interview/report`.
3. **Report** — overall read, strengths, weaknesses, per-question scores, "start a new interview" (pure client-state reset, nothing to delete server-side).

State lives in React state, optionally mirrored to `sessionStorage` for refresh-resilience (still client-only, not a collection concern).

## File/folder layout

```
app/
  page.tsx, interview/page.tsx, report/page.tsx, layout.tsx
  api/interview/start/route.ts
  api/interview/answer/route.ts
  api/interview/report/route.ts
components/
  JobPostingForm.tsx, SeniorityPicker.tsx, DomainUnsupportedNotice.tsx,
  ChatTranscript.tsx, AnswerInput.tsx, ProgressIndicator.tsx, ReportView.tsx
lib/
  agents/question-generator.ts, conductor.ts, evaluator.ts, report-generator.ts  (server-only)
  anthropic-client.ts   (server-only, shared SDK client)
  rate-limit.ts         (Upstash Ratelimit instances + constants + getClientIp())
  session-caps.ts        (constants + cap-decision helpers)
  interview-bank.ts      (topics/seeds/rubric — no secrets, importable client-side too)
  schemas.ts             (Zod schemas: 4 LLM output schemas + API contracts)
  types.ts               (z.infer'd shared types)
.env.example
```

`lib/agents/*` and `lib/anthropic-client.ts` are imported only from `app/api/**/route.ts`. No `"use client"` component may import from either — this is what keeps the API key out of the client bundle.

## Env vars / setup

`.env.example`: `ANTHROPIC_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`. Setup: create Anthropic key, create free Upstash Redis DB (REST mode), populate `.env.local` for `next dev`, add same three to Vercel env (Production/Preview/Development) before deploying.

## Verification plan

- `npm run dev`, full click-through with no JD (mid-level default); include one deliberately vague answer — confirm Evaluator flags it (not generous) and Conductor's next follow-up is grounded in a specific detail from a different answer, or asks the candidate to be concrete about the vague part.
- Paste a clearly non-full-stack JD (e.g. "Senior iOS Engineer, Swift/UIKit only") → confirm `domainSupported: false` and no interview starts.
- Script repeated `/api/interview/start` calls past `SESSION_START_LIMIT` → confirm 429 + `Retry-After`, inspect Upstash dashboard for TTL'd key.
- Temporarily lower `MAX_TOTAL_TURNS`/`SESSION_WALL_CLOCK_LIMIT_MINUTES` → confirm mid-interview force-completion still produces a coherent report from the partial transcript.
- Oversized answer: blocked client-side; direct `curl` to `/api/interview/answer` bypassing the UI → confirm server-side 400.
- `next build`, then grep `.next/static` for the API key / `ANTHROPIC` substring, and grep all `"use client"` components for imports of `lib/agents` or `lib/anthropic-client` — both should return nothing.
- Send `/report` with mismatched/oversized `evaluatorResults` → confirm Zod rejects with 400 before any Sonnet call.
- Run varied JD/transcript combinations through all 4 stages, confirm `.parse()` never throws unhandled.
