import type { NextRequest } from "next/server";
import { decideNextTurn } from "@/lib/agents/conductor";
import { evaluateAnswer } from "@/lib/agents/evaluator";
import {
  answerLimiter,
  checkLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { AnswerRequestSchema } from "@/lib/schemas";
import type {
  AnswerResponse,
  NextTurn,
  SessionMeta,
  TranscriptTurn,
} from "@/lib/schemas";
import {
  MAX_FOLLOWUPS_PER_QUESTION,
  evaluateSessionCaps,
} from "@/lib/session-caps";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  // Gate 1: rate limit.
  const ip = getClientIp(request);
  const ipCheck = await checkLimit(answerLimiter, ip);
  if (!ipCheck.ok) {
    return rateLimitResponse(ipCheck.retryAfterSeconds);
  }

  // Gate 2: validate the request body (size/shape — including per-answer
  // and transcript-length caps).
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = AnswerRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid request", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const { transcript, currentQuestion, currentAnswer, sessionMeta } =
    parsed.data;

  // Defense against client-supplied count tampering: transcript length and
  // the coreQuestionIndex must be internally consistent before we trust
  // them for cap arithmetic.
  if (transcript.length !== sessionMeta.turnCount) {
    return Response.json(
      { error: "transcript length does not match sessionMeta.turnCount" },
      { status: 400 },
    );
  }
  if (
    sessionMeta.coreQuestionIndex < 0 ||
    sessionMeta.coreQuestionIndex >= sessionMeta.questionPlan.length
  ) {
    return Response.json(
      { error: "coreQuestionIndex out of range" },
      { status: 400 },
    );
  }

  // Gate 3 (Evaluator always runs — every answer gets scored, no
  // exceptions from the cap logic below).
  let evaluatorOutput;
  try {
    evaluatorOutput = await evaluateAnswer({
      questionText: currentQuestion.text,
      answerText: currentAnswer,
      seniority: sessionMeta.seniority,
    });
  } catch (err) {
    console.error("Evaluator failed:", err);
    return Response.json(
      { error: "Failed to evaluate the answer. Please try again." },
      { status: 502 },
    );
  }

  const evaluatorResult = {
    questionId: currentQuestion.id,
    dimensionScores: evaluatorOutput.dimensionScores,
    flags: evaluatorOutput.flags,
    rationale: evaluatorOutput.rationale,
  };

  const newTurn: TranscriptTurn = {
    questionId: currentQuestion.id,
    questionText: currentQuestion.text,
    answerText: currentAnswer,
    kind: currentQuestion.kind,
  };
  const updatedTranscript = [...transcript, newTurn];
  const newTurnCount = sessionMeta.turnCount + 1;

  const caps = evaluateSessionCaps({
    turnCount: newTurnCount,
    startedAt: sessionMeta.startedAt,
    followUpCountForCurrentQuestion: sessionMeta.followUpCountForCurrentQuestion,
    coreQuestionIndex: sessionMeta.coreQuestionIndex,
  });

  function advanceToNextCoreQuestion(): {
    nextTurn: NextTurn;
    sessionMeta: SessionMeta;
  } {
    const nextIndex = sessionMeta.coreQuestionIndex + 1;
    if (nextIndex >= sessionMeta.questionPlan.length) {
      return {
        nextTurn: { type: "complete", questionId: null, question: null },
        sessionMeta: { ...sessionMeta, turnCount: newTurnCount },
      };
    }
    const next = sessionMeta.questionPlan[nextIndex];
    return {
      nextTurn: { type: "nextQuestion", questionId: next.id, question: next.prompt },
      sessionMeta: {
        ...sessionMeta,
        turnCount: newTurnCount,
        coreQuestionIndex: nextIndex,
        followUpCountForCurrentQuestion: 0,
      },
    };
  }

  let nextTurn: NextTurn;
  let newSessionMeta: SessionMeta;

  if (caps.mustComplete) {
    // Hard cap hit — force completion deterministically, no Conductor call.
    nextTurn = { type: "complete", questionId: null, question: null };
    newSessionMeta = { ...sessionMeta, turnCount: newTurnCount };
  } else if (caps.followUpBudgetExhausted) {
    // Per-question follow-up budget used up — move on deterministically,
    // without asking the Conductor (follow-up isn't an option right now).
    ({ nextTurn, sessionMeta: newSessionMeta } = advanceToNextCoreQuestion());
  } else {
    // No hard cap applies — ask the Conductor for its qualitative call.
    let conductorOutput;
    try {
      conductorOutput = await decideNextTurn({
        transcript: updatedTranscript,
        latestEvaluatorResult: evaluatorOutput,
        remainingFollowUps:
          MAX_FOLLOWUPS_PER_QUESTION -
          sessionMeta.followUpCountForCurrentQuestion,
      });
    } catch (err) {
      console.error("Conductor failed:", err);
      conductorOutput = { action: "moveOn" as const, followupQuestion: null };
    }

    if (conductorOutput.action === "followup" && conductorOutput.followupQuestion) {
      const followUpIndex = sessionMeta.followUpCountForCurrentQuestion + 1;
      nextTurn = {
        type: "followup",
        questionId: `${currentQuestion.id}-followup-${followUpIndex}`,
        question: conductorOutput.followupQuestion,
      };
      newSessionMeta = {
        ...sessionMeta,
        turnCount: newTurnCount,
        followUpCountForCurrentQuestion: followUpIndex,
      };
    } else {
      ({ nextTurn, sessionMeta: newSessionMeta } = advanceToNextCoreQuestion());
    }
  }

  const response: AnswerResponse = {
    evaluatorResult,
    nextTurn,
    sessionMeta: newSessionMeta,
  };
  return Response.json(response);
}
