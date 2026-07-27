"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useInterview } from "@/lib/interview-store";

const DIMENSION_LABELS: Record<string, string> = {
  structure: "Structure",
  correctness_specificity: "Correctness / specificity",
  communication: "Communication",
};

export default function ReportPage() {
  const router = useRouter();
  const { phase, hydrated, report, reset } = useInterview();

  useEffect(() => {
    if (!hydrated) return;
    if (phase !== "report") {
      router.push("/");
    }
  }, [hydrated, phase, router]);

  function handleReset() {
    reset();
    router.push("/");
  }

  if (!hydrated || !report) {
    return (
      <main className="flex-1 flex items-center justify-center px-6 py-16 text-sm text-muted">
        Loading…
      </main>
    );
  }

  return (
    <main className="flex-1 flex justify-center px-6 py-16">
      <div className="w-full max-w-2xl space-y-8">
        <header className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">
            Session complete
          </p>
          <h1 className="font-serif text-3xl tracking-tight text-foreground">
            Your Feedback Report
          </h1>
        </header>

        <section className="space-y-2 border-l-2 border-accent pl-5 py-1">
          <h2 className="font-mono text-xs uppercase tracking-[0.15em] text-accent">
            Overall read
          </h2>
          <p className="text-sm leading-relaxed text-foreground/90">
            {report.overallRead}
          </p>
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <section className="space-y-3 rounded-lg border border-border bg-surface px-5 py-4">
            <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.12em] text-success">
              <svg
                aria-hidden
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5 shrink-0"
                fill="none"
              >
                <path
                  d="M3 8.5l3 3 7-7"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Strengths
            </h2>
            <ul className="space-y-2 text-sm leading-relaxed">
              {report.strengths.map((s, i) => (
                <li key={i} className="flex gap-2">
                  <span aria-hidden className="mt-1 h-1 w-1 shrink-0 rounded-full bg-success" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3 rounded-lg border border-border bg-surface px-5 py-4">
            <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.12em] text-warning">
              <svg
                aria-hidden
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5 shrink-0"
                fill="none"
              >
                <path
                  d="M8 4.5v4.25M8 11.25h.01"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.25" />
              </svg>
              Weaknesses
            </h2>
            <ul className="space-y-2 text-sm leading-relaxed">
              {report.weaknesses.map((w, i) => (
                <li key={i} className="flex gap-2">
                  <span aria-hidden className="mt-1 h-1 w-1 shrink-0 rounded-full bg-warning" />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="space-y-4">
          <h2 className="font-mono text-xs uppercase tracking-[0.15em] text-muted">
            Per-question scores
          </h2>
          <div className="space-y-4">
            {report.perQuestionScores.map((q, i) => (
              <div
                key={q.questionId}
                className="rounded-lg border border-border bg-surface px-5 py-4 text-sm"
              >
                <p className="mb-3 font-medium text-foreground">
                  {i + 1}. {q.questionText}
                </p>
                <div className="mb-3 grid gap-2.5 sm:grid-cols-3">
                  {Object.entries(q.dimensionScores).map(([key, score]) => (
                    <div key={key} className="space-y-1">
                      <div className="flex items-baseline justify-between text-xs text-muted">
                        <span>{DIMENSION_LABELS[key] ?? key}</span>
                        <span className="font-mono tabular-nums">{score}/5</span>
                      </div>
                      <div className="h-1 w-full overflow-hidden bg-surface-muted">
                        <div
                          className="h-full bg-accent"
                          style={{ width: `${(score / 5) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="leading-relaxed text-muted">{q.note}</p>
              </div>
            ))}
          </div>
        </section>

        <button
          type="button"
          onClick={handleReset}
          className="w-full rounded-md bg-accent px-4 py-3 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
        >
          Start a new interview
        </button>
      </div>
    </main>
  );
}
