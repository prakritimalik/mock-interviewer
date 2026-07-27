import type { NextRequest } from "next/server";
import { generateSampleAnswer } from "@/lib/agents/sample-answer";
import {
  checkLimit,
  getClientIp,
  rateLimitResponse,
  sampleAnswerLimiter,
} from "@/lib/rate-limit";
import { SampleAnswerRequestSchema } from "@/lib/schemas";
import type { SampleAnswerResponse } from "@/lib/schemas";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  // Gate 1: rate limit.
  const ip = getClientIp(request);
  const ipCheck = await checkLimit(sampleAnswerLimiter, ip);
  if (!ipCheck.ok) {
    return rateLimitResponse(ipCheck.retryAfterSeconds);
  }

  // Gate 2: validate the request body.
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = SampleAnswerRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid request", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  // Gate 3: call the LLM.
  let sampleAnswer: string;
  try {
    sampleAnswer = await generateSampleAnswer({
      prompt: parsed.data.prompt,
      topic: parsed.data.topic,
      targetSeniority: parsed.data.targetSeniority,
    });
  } catch (err) {
    console.error("Sample answer generation failed:", err);
    return Response.json(
      { error: "Failed to generate a sample answer. Please try again." },
      { status: 502 },
    );
  }

  const response: SampleAnswerResponse = {
    questionId: parsed.data.questionId,
    sampleAnswer,
  };
  return Response.json(response);
}
