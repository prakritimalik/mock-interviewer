"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useInterview } from "@/lib/interview-store";
import type { GeneratedQuestion } from "@/lib/schemas";

const TOPIC_LABELS: Record<string, string> = {
  frontend: "Frontend",
  backend_api: "Backend / API",
  databases: "Databases",
  system_design_basics: "System design",
  debugging: "Debugging",
  testing: "Testing",
  collaboration: "Collaboration",
};

export default function QuestionsPage() {
  const router = useRouter();
  const { phase, hydrated, sessionMeta, reset } = useInterview();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [sampleAnswers, setSampleAnswers] = useState<Record<string, string>>(
    {},
  );
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());
  const [errorIds, setErrorIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!hydrated) return;
    if (phase !== "questions") {
      router.push("/");
    }
  }, [hydrated, phase, router]);

  function handleStartOver() {
    reset();
    router.push("/");
  }

  async function fetchSampleAnswer(q: GeneratedQuestion) {
    if (sampleAnswers[q.id] || loadingIds.has(q.id)) return;
    setErrorIds((prev) => {
      const next = new Set(prev);
      next.delete(q.id);
      return next;
    });
    setLoadingIds((prev) => new Set(prev).add(q.id));
    try {
      const res = await fetch("/api/interview/sample-answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: q.id,
          prompt: q.prompt,
          topic: q.topic,
          targetSeniority: q.targetSeniority,
        }),
      });
      if (!res.ok) throw new Error();
      const data: { sampleAnswer: string } = await res.json();
      setSampleAnswers((prev) => ({ ...prev, [q.id]: data.sampleAnswer }));
    } catch {
      setErrorIds((prev) => new Set(prev).add(q.id));
    } finally {
      setLoadingIds((prev) => {
        const next = new Set(prev);
        next.delete(q.id);
        return next;
      });
    }
  }

  function toggle(q: GeneratedQuestion) {
    const willOpen = !expanded.has(q.id);
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(q.id)) next.delete(q.id);
      else next.add(q.id);
      return next;
    });
    if (willOpen) {
      fetchSampleAnswer(q);
    }
  }

  if (!hydrated || !sessionMeta) {
    return (
      <main className="flex-1 flex items-center justify-center px-6 py-16 text-sm text-muted">
        Loading…
      </main>
    );
  }

  return (
    <main className="flex-1 flex justify-center px-6 py-16">
      <div className="w-full max-w-2xl space-y-8">
        <header className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="font-serif text-2xl tracking-tight text-foreground">
              Interview Questions
            </h1>
            <p className="text-sm text-muted">
              {sessionMeta.questionPlan.length} questions, calibrated to{" "}
              <span className="capitalize">{sessionMeta.seniority}</span>{" "}
              level. Not an interactive session — nothing is graded here.
              Expand a question to see a sample answer.
            </p>
          </div>
          <button
            type="button"
            onClick={handleStartOver}
            className="shrink-0 text-xs font-medium text-muted underline underline-offset-2 hover:text-foreground"
          >
            Start over
          </button>
        </header>

        <ol className="space-y-2.5">
          {sessionMeta.questionPlan.map((q, i) => {
            const isOpen = expanded.has(q.id);
            return (
              <li
                key={q.id}
                className="overflow-hidden rounded-lg border border-border bg-surface transition-colors hover:border-accent/40"
              >
                <button
                  type="button"
                  onClick={() => toggle(q)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start gap-3 px-4 py-3.5 text-left text-sm"
                >
                  <span className="mt-0.5 shrink-0 text-muted">
                    {isOpen ? "▲" : "▾"}
                  </span>
                  <span className="flex-1">
                    <span className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-muted">
                        Q{i + 1}
                      </span>
                      <span className="font-mono uppercase tracking-[0.08em] text-accent">
                        {TOPIC_LABELS[q.topic] ?? q.topic}
                      </span>
                    </span>
                    <span className="block text-foreground">{q.prompt}</span>
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t border-border bg-surface-muted/60 px-4 py-3.5 pl-11 text-sm leading-relaxed text-muted">
                    <p className="mb-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-accent">
                      Sample answer
                    </p>
                    {loadingIds.has(q.id) && "Generating…"}
                    {errorIds.has(q.id) && (
                      <span>
                        Couldn&apos;t load a sample answer.{" "}
                        <button
                          type="button"
                          onClick={() => fetchSampleAnswer(q)}
                          className="font-medium text-accent underline underline-offset-2 hover:no-underline"
                        >
                          Retry
                        </button>
                      </span>
                    )}
                    {sampleAnswers[q.id]}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </main>
  );
}
