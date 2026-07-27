import "server-only";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { anthropic, SONNET_MODEL } from "@/lib/anthropic-client";
import { ReportGeneratorOutputSchema } from "@/lib/schemas";
import type {
  EvaluatorResult,
  ReportGeneratorOutput,
  TranscriptTurn,
} from "@/lib/schemas";
import { callWithRetry, STRICT_RETRY_REMINDER } from "@/lib/agents/parse-with-retry";

export interface ReportGeneratorInput {
  transcript: TranscriptTurn[];
  evaluatorResults: EvaluatorResult[];
  seniority: "junior" | "mid" | "senior";
}

// Never sees the raw job posting.
const SYSTEM_PROMPT = `You are writing the final feedback report for a candidate who just completed a full-stack software engineering mock interview. You are given the full transcript (questions, follow-ups, answers) and the Evaluator's per-answer scores/flags/rationales for every answer, plus the candidate's seniority level.

Requirements:
- Strengths: patterns of what genuinely went well, citing specific questions/answers as evidence. Do not fabricate positives that aren't supported by the Evaluator results you were given.
- Weaknesses: specific and honest, not softened or hedged into meaninglessness. This report is explicitly "not generous by default" — if the Evaluator flagged multiple answers as vague or incomplete, say so plainly and name which topics were weakest.
- Per-question score summary: the question text, the dimension scores, and a short note per question.
- Overall read: a paragraph giving your honest overall assessment, calibrated to the stated seniority bar (i.e. what this performance would mean if this were a real interview for that level).
- Professional tone throughout. This is meant to help the candidate improve, not to flatter them.`;

export async function generateReport(
  input: ReportGeneratorInput,
): Promise<ReportGeneratorOutput> {
  const transcriptText = input.transcript
    .map(
      (t, i) =>
        `${i + 1}. [${t.kind}] Q (${t.questionId}): ${t.questionText}\n   A: ${t.answerText}`,
    )
    .join("\n");

  const evaluatorText = input.evaluatorResults
    .map((r) => `Q (${r.questionId}): ${JSON.stringify(r)}`)
    .join("\n");

  const userMessage = `Seniority: ${input.seniority}\n\nTranscript:\n${transcriptText}\n\nEvaluator results:\n${evaluatorText}`;

  return callWithRetry((attempt) =>
    anthropic.messages.parse({
      model: SONNET_MODEL,
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: [
        { role: "user", content: userMessage },
        ...(attempt > 1
          ? [{ role: "user" as const, content: STRICT_RETRY_REMINDER }]
          : []),
      ],
      output_config: { format: zodOutputFormat(ReportGeneratorOutputSchema) },
    }),
  );
}
