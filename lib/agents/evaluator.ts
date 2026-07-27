import "server-only";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { anthropic, HAIKU_MODEL } from "@/lib/anthropic-client";
import { formatRubricForPrompt } from "@/lib/interview-bank";
import { EvaluatorOutputSchema } from "@/lib/schemas";
import type { EvaluatorOutput } from "@/lib/schemas";
import { callWithRetry, STRICT_RETRY_REMINDER } from "@/lib/agents/parse-with-retry";

export interface EvaluatorInput {
  questionText: string;
  answerText: string;
  seniority: "junior" | "mid" | "senior";
}

// Never sees the raw job posting.
const SYSTEM_PROMPT = `You are a rigorous, honest technical interview grader. You are given exactly one question, the candidate's answer to it, and the candidate's stated seniority level.

${formatRubricForPrompt()}

Grading rules (strict):
- Do NOT give credit for skills, experience, or knowledge the candidate did not actually demonstrate in THIS answer, even if it seems plausible they have it.
- Do NOT infer competence from confident or fluent phrasing alone — confidence is not evidence.
- When genuinely unsure whether a claim was substantiated, score toward the lower end of the range and explain why in your rationale, rather than defaulting to a generous middle score.
- Set an explicit flags array — use "vague" when the answer lacks concrete detail, "incomplete" when it doesn't fully address the question, "off-topic" when it doesn't address the question at all. An answer can have zero, one, or multiple flags. Do not suppress a flag just to avoid a harsh-looking score.
- Calibrate to the stated seniority level per the rubric's seniority calibration guidance above.`;

export async function evaluateAnswer(
  input: EvaluatorInput,
): Promise<EvaluatorOutput> {
  const userMessage = `Seniority: ${input.seniority}\n\nQuestion: ${input.questionText}\n\nCandidate's answer: ${input.answerText}`;

  return callWithRetry((attempt) =>
    anthropic.messages.parse({
      model: HAIKU_MODEL,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [
        { role: "user", content: userMessage },
        ...(attempt > 1
          ? [{ role: "user" as const, content: STRICT_RETRY_REMINDER }]
          : []),
      ],
      output_config: { format: zodOutputFormat(EvaluatorOutputSchema) },
    }),
  );
}
