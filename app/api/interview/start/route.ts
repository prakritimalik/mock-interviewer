import type { NextRequest } from "next/server";
import { generateQuestions } from "@/lib/agents/question-generator";
import {
  GLOBAL_BURST_KEY,
  checkLimit,
  getClientIp,
  globalBurstLimiter,
  rateLimitResponse,
  startLimiter,
} from "@/lib/rate-limit";
import { StartRequestSchema } from "@/lib/schemas";
import type { StartResponse } from "@/lib/schemas";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  // Gate 1: rate limits, before any parsing or LLM call.
  const globalCheck = await checkLimit(globalBurstLimiter, GLOBAL_BURST_KEY);
  if (!globalCheck.ok) {
    return rateLimitResponse(globalCheck.retryAfterSeconds);
  }

  const ip = getClientIp(request);
  const ipCheck = await checkLimit(startLimiter, ip);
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

  const parsed = StartRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid request", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  // Gate 3: call the LLM (Question Generator — the only stage that ever
  // sees the job posting).
  let result;
  try {
    result = await generateQuestions({
      seniority: parsed.data.seniority,
      jobPosting: parsed.data.jobPosting,
      mode: parsed.data.mode ?? "interview",
    });
  } catch (err) {
    console.error("Question Generator failed:", err);
    return Response.json(
      { error: "Failed to generate interview questions. Please try again." },
      { status: 502 },
    );
  }

  if (!result.domainSupported || result.questions.length === 0) {
    const response: StartResponse = {
      domainSupported: false,
      domainReason:
        result.domainReason ??
        "This job posting doesn't look like a full-stack software engineering role, which is the only domain this demo is tuned to grade.",
    };
    return Response.json(response);
  }

  const response: StartResponse = {
    domainSupported: true,
    seniority: result.seniority ?? "mid",
    startedAt: new Date().toISOString(),
    questionPlan: result.questions,
    firstQuestion: result.questions[0],
  };
  return Response.json(response);
}
