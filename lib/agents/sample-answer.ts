import "server-only";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { anthropic, HAIKU_MODEL } from "@/lib/anthropic-client";
import { formatRubricForPrompt } from "@/lib/interview-bank";
import { z } from "zod";
import { callWithRetry, STRICT_RETRY_REMINDER } from "@/lib/agents/parse-with-retry";

export interface SampleAnswerInput {
  prompt: string;
  topic: string;
  targetSeniority: "junior" | "mid" | "senior";
}

const SampleAnswerOutputSchema = z.object({ sampleAnswer: z.string() });

// Never sees the raw job posting. Generates exactly one sample answer at a
// time — split out from the Question Generator so the initial question list
// loads fast; this is only called when a candidate expands a question in the
// study view.
const SYSTEM_PROMPT = `You are an expert software engineering interview designer. Given a single interview question, topic, and target seniority level, write a sampleAnswer: a concise, concrete model answer that would score at or near the top of the rubric below for that seniority level — specific mechanisms and tradeoffs, not generic platitudes. Calibrate to the seniority level (don't write a senior-level answer for a junior question or vice versa).

${formatRubricForPrompt()}`;

export async function generateSampleAnswer(
  input: SampleAnswerInput,
): Promise<string> {
  const userMessage = `Target seniority: ${input.targetSeniority}\nTopic: ${input.topic}\n\nQuestion: ${input.prompt}`;

  const result = await callWithRetry((attempt) =>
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
      output_config: { format: zodOutputFormat(SampleAnswerOutputSchema) },
    }),
  );
  return result.sampleAnswer;
}
