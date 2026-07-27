"use client";

import { useEffect, useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { useInterview } from "@/lib/interview-store";
import { CORE_QUESTIONS, MAX_ANSWER_CHARS } from "@/lib/session-caps";

export default function InterviewPage() {
  const router = useRouter();
  const {
    phase,
    hydrated,
    transcript,
    currentQuestion,
    sessionMeta,
    isLoading,
    errorMessage,
    submitAnswer,
    reset,
  } = useInterview();

  const [answer, setAnswer] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!hydrated) return;
    if (phase === "setup") {
      router.push("/");
    } else if (phase === "questions") {
      router.push("/questions");
    } else if (phase === "report") {
      router.push("/report");
    }
  }, [hydrated, phase, router]);

  useEffect(() => {
    if (!sessionMeta) return;
    const startedAt = new Date(sessionMeta.startedAt).getTime();
    const tick = () =>
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [sessionMeta]);

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    if (!answer.trim() || isLoading) return;
    const text = answer;
    setAnswer("");
    await submitAnswer(text);
  }

  function handleStartOver() {
    if (
      window.confirm(
        "Start over? This ends the current interview and discards your progress.",
      )
    ) {
      reset();
      router.push("/");
    }
  }

  if (!hydrated || !currentQuestion || !sessionMeta) {
    return (
      <main className="flex-1 flex items-center justify-center px-6 py-16 text-sm text-muted">
        Loading…
      </main>
    );
  }

  const minutes = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
  const seconds = String(elapsedSeconds % 60).padStart(2, "0");

  // The full transcript (kept for grading/report purposes) accumulates every
  // question asked all session. On screen, only show the current core
  // question's thread — its own follow-ups, not prior questions' history.
  const currentBaseQuestionId =
    sessionMeta.questionPlan[sessionMeta.coreQuestionIndex]?.id;
  const visibleTranscript = transcript.filter(
    (turn) =>
      turn.questionId === currentBaseQuestionId ||
      turn.questionId.startsWith(`${currentBaseQuestionId}-followup-`),
  );

  // +1 so Question 1 of 10 shows as "started" (10%), not 0% — coreQuestionIndex
  // is 0-based, but the bar should reflect the question you're actively on.
  const progressPct = Math.min(
    100,
    Math.round(((sessionMeta.coreQuestionIndex + 1) / CORE_QUESTIONS) * 100),
  );

  return (
    <main className="flex-1 flex justify-center px-6 py-10">
      <div className="w-full max-w-2xl flex flex-col gap-6">
        <header className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-mono text-xs uppercase tracking-[0.15em] text-muted">
              Question{" "}
              <span className="text-foreground">
                {sessionMeta.coreQuestionIndex + 1}
              </span>{" "}
              / {CORE_QUESTIONS}
            </span>
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs tabular-nums text-muted">
                {minutes}:{seconds}
              </span>
              <button
                type="button"
                onClick={handleStartOver}
                className="text-xs font-medium text-muted underline underline-offset-2 hover:text-foreground"
              >
                Start over
              </button>
            </div>
          </div>
          <div
            className="h-0.75 w-full overflow-hidden bg-surface-muted"
            role="progressbar"
            aria-valuenow={sessionMeta.coreQuestionIndex + 1}
            aria-valuemin={1}
            aria-valuemax={CORE_QUESTIONS}
          >
            <div
              className="h-full bg-accent transition-[width] duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </header>

        {errorMessage && (
          <div className="rounded-lg border border-danger/25 bg-danger-soft px-4 py-3.5 text-sm text-danger-soft-foreground">
            {errorMessage}
          </div>
        )}

        <div className="flex flex-col gap-5">
          {visibleTranscript.map((turn, i) => (
            <div key={`${turn.questionId}-${i}`} className="flex flex-col gap-2.5">
              <div className="max-w-[85%] border-l-2 border-border pl-3.5 text-sm leading-relaxed">
                <p className="mb-1 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
                  Interviewer
                  {turn.kind === "followup" && (
                    <span className="rounded-sm bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium normal-case tracking-normal text-accent-soft-foreground">
                      Follow-up
                    </span>
                  )}
                </p>
                {turn.questionText}
              </div>
              <div className="ml-auto max-w-[85%] rounded-lg bg-accent px-4 py-3 text-sm leading-relaxed text-accent-foreground">
                <p className="mb-1 font-mono text-[11px] uppercase tracking-[0.12em] text-accent-foreground/70">
                  You
                </p>
                {turn.answerText}
              </div>
            </div>
          ))}

          <div className="max-w-[85%] border-l-2 border-accent/60 pl-3.5 text-sm leading-relaxed">
            <p className="mb-1 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
              Interviewer
              {currentQuestion.kind === "followup" && (
                <span className="rounded-sm bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium normal-case tracking-normal text-accent-soft-foreground">
                  Follow-up
                </span>
              )}
            </p>
            {currentQuestion.text}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2">
          <textarea
            rows={5}
            maxLength={MAX_ANSWER_CHARS}
            value={answer}
            disabled={isLoading}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Type your answer…"
            className="w-full rounded-md border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:cursor-not-allowed disabled:opacity-60"
          />
          <div className="flex items-center justify-between">
            <p className="font-mono text-xs text-muted">
              {answer.length}/{MAX_ANSWER_CHARS}
            </p>
            <button
              type="submit"
              disabled={isLoading || !answer.trim()}
              className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading && (
                <span
                  aria-hidden
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-accent-foreground/30 border-t-accent-foreground"
                />
              )}
              {isLoading ? "Thinking…" : "Send"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
