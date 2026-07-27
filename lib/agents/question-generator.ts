import "server-only";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { anthropic, HAIKU_MODEL } from "@/lib/anthropic-client";
import { formatBankForPrompt, formatRubricForPrompt } from "@/lib/interview-bank";
import { QuestionGeneratorOutputSchema } from "@/lib/schemas";
import type { QuestionGeneratorOutput } from "@/lib/schemas";
import { CORE_QUESTIONS } from "@/lib/session-caps";
import { callWithRetry, STRICT_RETRY_REMINDER } from "@/lib/agents/parse-with-retry";

export interface QuestionGeneratorInput {
  seniority?: "junior" | "mid" | "senior";
  jobPosting?: string;
}

// This is the ONLY module in the pipeline that ever receives the raw job
// posting text — Conductor, Evaluator, and Report Generator never see it.
const SYSTEM_PROMPT = `You are an expert software engineering interview designer, generating the opening question set for a live mock interview.

This demo covers web/software engineering roles graded against these topics: frontend, backend/API, databases, system design basics, debugging, testing, and collaboration. Full-stack, frontend-focused, and backend-focused postings are ALL in scope — a role does not need to touch every topic to qualify. Before generating anything, if a job posting was provided, classify whether it is reasonably a software engineering role these topics could cover. Only set domainSupported to false if it is clearly a different discipline where these topics wouldn't meaningfully apply — pure ML/data science, mobile-only (native iOS/Android), embedded/firmware, DevOps/SRE-only, pure product/UX design, QA-only, or similar. Do not reject a posting merely for being frontend-only or backend-only. If domain is unsupported, set domainSupported to false with a one-sentence, specific domainReason, seniority to null, and questions to an empty array.

If no job posting was provided at all, skip classification — proceed with domainSupported true.

If the domain is supported (or no job posting was given), resolve seniority in this priority order: an explicitly requested seniority param, then inferred from the job posting's stated years of experience or title, then default to "mid" if neither is available.

Then select and adapt exactly ${CORE_QUESTIONS} core questions for the resolved seniority level (juniors: more implementation/debugging-weighted, lighter system design; seniors: more system design, tradeoff, and collaboration questions). Weight the topic spread to match the role: a full-stack posting should span all topics roughly evenly; a frontend-focused posting should lean heavily on frontend, testing, and collaboration with only light backend/database coverage; a backend-focused posting should lean heavily on backend/API, databases, system design, and debugging with only light frontend coverage. Use the seed bank below as raw material to remix and adapt — if a job posting mentions specific technologies, rephrase relevant seeds to reference them by name rather than asking generic seeds verbatim.

Every question needs a sampleAnswer field (the schema requires it) — set it to an empty string for every question. Sample answers are generated separately, one at a time, only when a candidate actually asks to see one, so don't spend any effort on them here.

${formatRubricForPrompt()}

${formatBankForPrompt()}`;

export async function generateQuestions(
  input: QuestionGeneratorInput,
): Promise<QuestionGeneratorOutput> {
  const userMessage = [
    input.seniority
      ? `Requested seniority: ${input.seniority}.`
      : 'No seniority explicitly requested — infer from the job posting if provided, else default to "mid".',
    input.jobPosting
      ? `Job posting:\n${input.jobPosting}`
      : "No job posting provided.",
  ].join("\n\n");

  return callWithRetry((attempt) =>
    anthropic.messages.parse({
      model: HAIKU_MODEL,
      max_tokens: 8192,
      // Cached: this system prompt (bank + rubric) is identical across every
      // call regardless of who's asking — only the user message varies. A
      // 1h TTL favors cache hits across sporadic public traffic over the
      // default 5m window; reads cost ~10% of a fresh call.
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT,
          cache_control: { type: "ephemeral", ttl: "1h" },
        },
      ],
      messages: [
        { role: "user", content: userMessage },
        ...(attempt > 1
          ? [{ role: "user" as const, content: STRICT_RETRY_REMINDER }]
          : []),
      ],
      output_config: {
        format: zodOutputFormat(QuestionGeneratorOutputSchema),
      },
    }),
  );
}
