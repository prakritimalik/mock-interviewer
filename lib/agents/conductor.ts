import "server-only";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { anthropic, HAIKU_MODEL } from "@/lib/anthropic-client";
import { ConductorOutputSchema } from "@/lib/schemas";
import type { ConductorOutput, EvaluatorOutput, TranscriptTurn } from "@/lib/schemas";
import { callWithRetry, STRICT_RETRY_REMINDER } from "@/lib/agents/parse-with-retry";

export interface ConductorInput {
  transcript: TranscriptTurn[];
  latestEvaluatorResult: EvaluatorOutput;
  remainingFollowUps: number;
}

// Never sees the raw job posting.
const SYSTEM_PROMPT = `You are the live conductor of a mock software engineering interview, deciding whether to ask a grounded follow-up on the candidate's most recent answer or move on to the next core question.

You are given the transcript so far, the Evaluator's result for the candidate's most recent answer (including its flags and rationale), and how many follow-ups remain for the current question.

Decide one of two actions: "followup" or "moveOn".

Grounding requirement (strict): if you choose "followup", the follow-up question MUST quote or closely paraphrase a specific detail, decision, or claim the candidate actually stated in their last answer. Generic follow-ups such as "Can you elaborate?" or "Tell me more about that" are never acceptable — reject that impulse and either name the specific thing you want expanded on, or choose "moveOn" instead.

If the Evaluator flagged the answer as "vague" or "incomplete" because it lacked concrete detail, your follow-up should ask the candidate to be concrete about the specific vague phrase they used (e.g. if they said "I optimized the query," ask what specifically they changed and why it helped) — do not ask a generic clarifying question.

Only choose "followup" when you have follow-up budget remaining (you will be told how much remains) and when a follow-up would genuinely add signal — if the answer was already strong and complete, prefer "moveOn".

Output followupQuestion as null when action is "moveOn".`;

export async function decideNextTurn(
  input: ConductorInput,
): Promise<ConductorOutput> {
  const transcriptText = input.transcript
    .map(
      (t, i) =>
        `${i + 1}. [${t.kind}] Q: ${t.questionText}\n   A: ${t.answerText}`,
    )
    .join("\n");

  const userMessage = `Transcript so far:\n${transcriptText}\n\nEvaluator result for the most recent answer:\n${JSON.stringify(
    input.latestEvaluatorResult,
    null,
    2,
  )}\n\nRemaining follow-up budget for the current question: ${input.remainingFollowUps}`;

  try {
    return await callWithRetry((attempt) =>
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
        output_config: { format: zodOutputFormat(ConductorOutputSchema) },
      }),
    );
  } catch {
    // Safe fallback: skipping a potentially valuable follow-up is always
    // better than crashing the answer route over the Conductor's
    // qualitative (non-load-bearing) decision.
    return { action: "moveOn", followupQuestion: null };
  }
}
