"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import type {
  CurrentQuestion,
  EvaluatorResult,
  ReportGeneratorOutput,
  SessionMeta,
  TranscriptTurn,
} from "@/lib/schemas";

export type Phase = "setup" | "interview" | "questions" | "report";

interface InterviewState {
  phase: Phase;
  domainUnsupportedReason: string | null;
  transcript: TranscriptTurn[];
  currentQuestion: CurrentQuestion | null;
  sessionMeta: SessionMeta | null;
  evaluatorResults: EvaluatorResult[];
  report: ReportGeneratorOutput | null;
  isLoading: boolean;
  errorMessage: string | null;
}

const STORAGE_KEY = "mock-interviewer-session-v1";

const initialState: InterviewState = {
  phase: "setup",
  domainUnsupportedReason: null,
  transcript: [],
  currentQuestion: null,
  sessionMeta: null,
  evaluatorResults: [],
  report: null,
  isLoading: false,
  errorMessage: null,
};

interface StartInterviewInput {
  jobPosting?: string;
  seniority?: "junior" | "mid" | "senior";
  /** "interview" (default) does the live back-and-forth; "questionsOnly"
   * generates the same question plan but skips straight to a static list
   * — no answering, no Conductor/Evaluator/Report Generator calls. */
  mode?: "interview" | "questionsOnly";
}

interface InterviewContextValue extends InterviewState {
  hydrated: boolean;
  /** Resolves to the phase reached ("interview" | "questions"), or null if
   * the start failed / the domain wasn't supported — lets the caller
   * navigate explicitly rather than reacting to background state changes. */
  startInterview: (
    input: StartInterviewInput,
  ) => Promise<"interview" | "questions" | null>;
  submitAnswer: (answerText: string) => Promise<void>;
  clearDomainNotice: () => void;
  reset: () => void;
}

const InterviewContext = createContext<InterviewContextValue | null>(null);

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.status === 429) {
    const retryAfter = res.headers.get("Retry-After");
    throw new Error(
      retryAfter
        ? `Too many requests — try again in ${retryAfter} seconds.`
        : "Too many requests — please try again shortly.",
    );
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `Request failed with status ${res.status}`);
  }
  return res.json();
}

interface StartApiResponse {
  domainSupported: boolean;
  domainReason?: string;
  seniority?: "junior" | "mid" | "senior";
  startedAt?: string;
  questionPlan?: SessionMeta["questionPlan"];
  firstQuestion?: { id: string; prompt: string };
}

interface AnswerApiResponse {
  evaluatorResult: EvaluatorResult;
  nextTurn: {
    type: "followup" | "nextQuestion" | "complete";
    questionId: string | null;
    question: string | null;
  };
  sessionMeta: SessionMeta;
}

export function InterviewProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<InterviewState>(initialState);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from sessionStorage on mount (refresh-resilience). Purely
  // client-side state that never leaves the browser — not a "collection"
  // concern.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        setState((prev) => ({ ...prev, ...JSON.parse(raw), isLoading: false }));
      }
    } catch {
      // Ignore corrupt/unavailable storage — start fresh.
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage may be unavailable (private browsing, quota) — non-fatal.
    }
  }, [state, hydrated]);

  const startInterview = useCallback(async (input: StartInterviewInput) => {
    setState((prev) => ({ ...prev, isLoading: true, errorMessage: null }));
    try {
      const data = await postJson<StartApiResponse>("/api/interview/start", {
        jobPosting: input.jobPosting,
        seniority: input.seniority,
        mode: input.mode ?? "interview",
      });

      if (!data.domainSupported) {
        setState((prev) => ({
          ...prev,
          isLoading: false,
          domainUnsupportedReason:
            data.domainReason ?? "This domain isn't supported by this demo.",
        }));
        return null;
      }

      const sessionMeta: SessionMeta = {
        seniority: data.seniority!,
        questionPlan: data.questionPlan!,
        startedAt: data.startedAt!,
        coreQuestionIndex: 0,
        followUpCountForCurrentQuestion: 0,
        turnCount: 0,
      };
      const currentQuestion: CurrentQuestion = {
        id: data.firstQuestion!.id,
        text: data.firstQuestion!.prompt,
        kind: "core",
      };

      const resultPhase = input.mode === "questionsOnly" ? "questions" : "interview";

      setState({
        phase: resultPhase,
        domainUnsupportedReason: null,
        transcript: [],
        currentQuestion,
        sessionMeta,
        evaluatorResults: [],
        report: null,
        isLoading: false,
        errorMessage: null,
      });
      return resultPhase;
    } catch (err) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        errorMessage: err instanceof Error ? err.message : "Something went wrong.",
      }));
      return null;
    }
  }, []);

  const submitAnswer = useCallback(
    async (answerText: string) => {
      const { currentQuestion, sessionMeta, transcript, evaluatorResults } =
        state;
      if (!currentQuestion || !sessionMeta) return;

      setState((prev) => ({ ...prev, isLoading: true, errorMessage: null }));

      let answerData: AnswerApiResponse;
      try {
        answerData = await postJson<AnswerApiResponse>(
          "/api/interview/answer",
          {
            transcript,
            currentQuestion,
            currentAnswer: answerText,
            sessionMeta,
          },
        );
      } catch (err) {
        setState((prev) => ({
          ...prev,
          isLoading: false,
          errorMessage: err instanceof Error ? err.message : "Something went wrong.",
        }));
        return;
      }

      const newTurn: TranscriptTurn = {
        questionId: currentQuestion.id,
        questionText: currentQuestion.text,
        answerText,
        kind: currentQuestion.kind,
      };
      const newTranscript = [...transcript, newTurn];
      const newEvaluatorResults = [...evaluatorResults, answerData.evaluatorResult];

      if (answerData.nextTurn.type === "complete") {
        setState((prev) => ({
          ...prev,
          transcript: newTranscript,
          evaluatorResults: newEvaluatorResults,
          sessionMeta: answerData.sessionMeta,
        }));

        try {
          const report = await postJson<ReportGeneratorOutput>(
            "/api/interview/report",
            {
              transcript: newTranscript,
              evaluatorResults: newEvaluatorResults,
              seniority: answerData.sessionMeta.seniority,
            },
          );
          setState((prev) => ({
            ...prev,
            phase: "report",
            report,
            isLoading: false,
          }));
        } catch (err) {
          setState((prev) => ({
            ...prev,
            isLoading: false,
            errorMessage:
              err instanceof Error ? err.message : "Failed to generate report.",
          }));
        }
        return;
      }

      const nextQuestion: CurrentQuestion = {
        id: answerData.nextTurn.questionId!,
        text: answerData.nextTurn.question!,
        kind: answerData.nextTurn.type === "followup" ? "followup" : "core",
      };

      setState((prev) => ({
        ...prev,
        transcript: newTranscript,
        evaluatorResults: newEvaluatorResults,
        sessionMeta: answerData.sessionMeta,
        currentQuestion: nextQuestion,
        isLoading: false,
      }));
    },
    [state],
  );

  const clearDomainNotice = useCallback(() => {
    setState((prev) => ({ ...prev, domainUnsupportedReason: null }));
  }, []);

  const reset = useCallback(() => {
    setState(initialState);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // non-fatal
    }
  }, []);

  const value = useMemo<InterviewContextValue>(
    () => ({
      ...state,
      hydrated,
      startInterview,
      submitAnswer,
      clearDomainNotice,
      reset,
    }),
    [state, hydrated, startInterview, submitAnswer, clearDomainNotice, reset],
  );

  return (
    <InterviewContext.Provider value={value}>
      {children}
    </InterviewContext.Provider>
  );
}

export function useInterview(): InterviewContextValue {
  const ctx = useContext(InterviewContext);
  if (!ctx) {
    throw new Error("useInterview must be used within an InterviewProvider");
  }
  return ctx;
}
