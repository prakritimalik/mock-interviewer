"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useInterview } from "@/lib/interview-store";
import { CORE_QUESTIONS, MAX_JD_CHARS } from "@/lib/session-caps";

type Seniority = "junior" | "mid" | "senior";

// Only "interview" and "report" represent real invested progress worth
// protecting from accidental loss. "questions" is just a static reference
// list — regenerating it is cheap and there's nothing to "resume", so
// landing on "/" after that mode falls through to the normal setup form.
const RESUME_INFO = {
  interview: { path: "/interview", label: "Resume interview" },
  report: { path: "/report", label: "View report" },
} as const;

const LANDING_STEPS = [
  {
    n: "01",
    title: "Paste a job posting",
    body: "Optional — tailors the questions to it. Skip it for a generic set.",
  },
  {
    n: "02",
    title: "Pick a level",
    body: "Junior, mid, or senior. Defaults to mid if you skip it.",
  },
  {
    n: "03",
    title: "Answer live",
    body: "Free text, no time pressure per question. Follow-ups when an answer runs vague.",
  },
  {
    n: "04",
    title: "Get your report",
    body: "Strengths, weaknesses, and a score for every question.",
  },
] as const;

export default function HomePage() {
  const router = useRouter();
  const {
    phase,
    sessionMeta,
    isLoading,
    errorMessage,
    domainUnsupportedReason,
    startInterview,
    clearDomainNotice,
    reset,
  } = useInterview();

  const [jobPosting, setJobPosting] = useState("");
  const [seniority, setSeniority] = useState<Seniority | "">("");

  async function handleStart(mode: "interview" | "questionsOnly") {
    const resultPhase = await startInterview({
      jobPosting: jobPosting.trim() || undefined,
      seniority: seniority || undefined,
      mode,
    });
    if (resultPhase) {
      router.push(resultPhase === "questions" ? "/questions" : "/interview");
    }
  }

  if (phase === "interview" || phase === "report") {
    const resume = RESUME_INFO[phase];
    return (
      <main className="flex-1 flex justify-center px-6 py-16">
        <div className="w-full max-w-xl space-y-6">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">
            Full-Stack · Mock Interview
          </p>
          <h1 className="font-serif text-3xl tracking-tight text-foreground">
            Session in progress
          </h1>
          <div className="space-y-4 rounded-lg border border-border bg-surface px-5 py-5 text-sm">
            <p className="text-foreground/90">
              {phase === "interview"
                ? `You have a live interview in progress (question ${
                    (sessionMeta?.coreQuestionIndex ?? 0) + 1
                  } of ${CORE_QUESTIONS}).`
                : "Your feedback report is ready."}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => router.push(resume.path)}
                className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
              >
                {resume.label}
              </button>
              <button
                type="button"
                onClick={reset}
                className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground/80 transition-colors hover:bg-surface-muted"
              >
                Start new
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 px-6 py-12 sm:py-16">
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-10 flex items-baseline justify-between border-b border-border pb-4">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">
            Full-Stack · Mock Interview
          </p>
          <p className="hidden font-mono text-xs uppercase tracking-[0.2em] text-muted sm:block">
            No account needed
          </p>
        </div>

        <div className="mb-8 space-y-2">
          <h1 className="font-serif text-3xl tracking-tight text-foreground sm:text-4xl">
            Practice the interview,{" "}
            <em className="font-medium text-accent italic">
              not the small talk.
            </em>
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-muted">
            A live, free-text mock interview for software engineers —
            full-stack, frontend, or backend — graded honestly at the end.
            No accounts, nothing saved after you close the tab.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-6 py-3.5">
            <p className="font-mono text-xs uppercase tracking-[0.15em] text-muted">
              Session setup
            </p>
          </div>

          <div className="space-y-6 px-6 py-6">
            {phase === "questions" && sessionMeta && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-accent/25 bg-accent-soft px-4 py-3.5 text-sm text-accent-soft-foreground">
                <span>
                  You have a {sessionMeta.questionPlan.length}-question list
                  from earlier (
                  <span className="capitalize">{sessionMeta.seniority}</span>{" "}
                  level).
                </span>
                <button
                  type="button"
                  onClick={() => router.push("/questions")}
                  className="shrink-0 font-medium underline underline-offset-2 hover:no-underline"
                >
                  View it
                </button>
              </div>
            )}

            {domainUnsupportedReason && (
              <div className="space-y-2 rounded-lg border border-danger/25 bg-danger-soft px-4 py-3.5 text-sm text-danger-soft-foreground">
                <p className="font-semibold">
                  Can&apos;t grade this domain here
                </p>
                <p>{domainUnsupportedReason}</p>
                <button
                  type="button"
                  onClick={clearDomainNotice}
                  className="font-medium underline underline-offset-2 hover:no-underline"
                >
                  Edit and try again
                </button>
              </div>
            )}

            {errorMessage && (
              <div className="rounded-lg border border-danger/25 bg-danger-soft px-4 py-3.5 text-sm text-danger-soft-foreground">
                {errorMessage}
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="jobPosting" className="block text-sm font-medium">
                Job posting{" "}
                <span className="font-normal text-muted">(optional)</span>
              </label>
              <textarea
                id="jobPosting"
                rows={6}
                maxLength={MAX_JD_CHARS}
                value={jobPosting}
                onChange={(e) => setJobPosting(e.target.value)}
                placeholder="Paste a full-stack engineering job posting to tailor the interview to it…"
                className="w-full rounded-md border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/15"
              />
              <p className="text-right font-mono text-xs text-muted">
                {jobPosting.length}/{MAX_JD_CHARS}
              </p>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">
                Seniority level{" "}
                <span className="font-normal text-muted">
                  (optional — defaults to mid-level)
                </span>
              </legend>
              <div className="grid grid-cols-3 gap-2 text-sm">
                {(["junior", "mid", "senior"] as const).map((level) => (
                  <label
                    key={level}
                    className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2.5 text-center transition-colors has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent-soft-foreground hover:border-accent/50"
                  >
                    <input
                      type="radio"
                      name="seniority"
                      value={level}
                      checked={seniority === level}
                      onChange={() => setSeniority(level)}
                      className="sr-only"
                    />
                    <span className="capitalize font-medium">{level}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleStart("interview")}
                disabled={isLoading}
                className="w-full rounded-md bg-accent px-4 py-3 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? "Preparing…" : "Start Live Interview"}
              </button>
              <button
                type="button"
                onClick={() => handleStart("questionsOnly")}
                disabled={isLoading}
                className="w-full rounded-md border border-border bg-surface px-4 py-3 text-sm font-medium transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? "Preparing…" : "Just Show Me the Questions"}
              </button>
            </div>
          </div>
        </div>

        <ol className="my-9 grid gap-x-8 gap-y-5 border-y border-border py-7 sm:grid-cols-2">
          {LANDING_STEPS.map((step) => (
            <li key={step.n} className="flex gap-4">
              <span className="font-mono text-sm text-accent">{step.n}</span>
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-foreground">
                  {step.title}
                </p>
                <p className="text-sm leading-relaxed text-muted">
                  {step.body}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <p className="text-xs leading-relaxed text-muted">
          Covers{" "}
          <strong className="font-semibold text-foreground">
            full-stack, frontend, and backend
          </strong>{" "}
          software engineering roles. Paste a posting for a different
          discipline (ML, mobile, DevOps, design) and we&apos;ll say so
          rather than grade it anyway.
        </p>
      </div>
    </main>
  );
}
