import type { NextRequest } from "next/server";
import { generateReport } from "@/lib/agents/report-generator";
import {
  checkLimit,
  getClientIp,
  rateLimitResponse,
  reportLimiter,
} from "@/lib/rate-limit";
import { ReportRequestSchema } from "@/lib/schemas";
import type { ReportResponse } from "@/lib/schemas";
import { MAX_TOTAL_TURNS } from "@/lib/session-caps";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  // Gate 1: rate limit.
  const ip = getClientIp(request);
  const ipCheck = await checkLimit(reportLimiter, ip);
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

  const parsed = ReportRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid request", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const { transcript, evaluatorResults, seniority } = parsed.data;

  if (
    transcript.length > MAX_TOTAL_TURNS ||
    evaluatorResults.length > MAX_TOTAL_TURNS
  ) {
    return Response.json(
      { error: "transcript/evaluatorResults exceed the maximum session length" },
      { status: 400 },
    );
  }

  const transcriptQuestionIds = new Set(transcript.map((t) => t.questionId));
  const evaluatorIdsAreSubset = evaluatorResults.every((r) =>
    transcriptQuestionIds.has(r.questionId),
  );
  if (!evaluatorIdsAreSubset) {
    return Response.json(
      {
        error:
          "evaluatorResults reference questionIds not present in the transcript",
      },
      { status: 400 },
    );
  }

  // Gate 3: call the LLM (Report Generator, once).
  let result: ReportResponse;
  try {
    result = await generateReport({ transcript, evaluatorResults, seniority });
  } catch (err) {
    console.error("Report Generator failed:", err);
    return Response.json(
      { error: "Failed to generate the report. Please try again." },
      { status: 502 },
    );
  }

  return Response.json(result);
}
