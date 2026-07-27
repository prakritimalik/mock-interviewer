import { z } from "zod";
import {
  CORE_QUESTIONS,
  MAX_ANSWER_CHARS,
  MAX_JD_CHARS,
  MAX_TOTAL_TURNS,
} from "@/lib/session-caps";

export const SeniorityEnum = z.enum(["junior", "mid", "senior"]);

export const TopicEnum = z.enum([
  "frontend",
  "backend_api",
  "databases",
  "system_design_basics",
  "debugging",
  "testing",
  "collaboration",
]);

export const QuestionSeedSchema = z.object({
  id: z.string(),
  prompt: z.string(),
  topic: TopicEnum,
  targetSeniority: SeniorityEnum,
});
export type QuestionSeed = z.infer<typeof QuestionSeedSchema>;

// A question as actually produced by the Question Generator. sampleAnswer is
// always empty at this stage — generating one for all 10 questions up front
// nearly doubled Question Generator latency and risked function timeouts, so
// it's fetched lazily, one at a time, via /api/interview/sample-answer only
// when a candidate expands a question in the "just show me the questions"
// study view.
export const GeneratedQuestionSchema = QuestionSeedSchema.extend({
  sampleAnswer: z.string(),
});
export type GeneratedQuestion = z.infer<typeof GeneratedQuestionSchema>;

// Question Generator structured output. `questions` is empty when
// domainSupported is false — the model must classify domain fit before
// attempting to generate anything. When domainSupported is true, it must
// be exactly CORE_QUESTIONS items — a `.max()`-only bound lets the model
// silently under-deliver (e.g. 9 instead of 10), so this is enforced via
// `.refine()`, which fails validation (and triggers callWithRetry's
// strict-reminder retry) rather than passing a short question plan through.
export const QuestionGeneratorOutputSchema = z
  .object({
    domainSupported: z.boolean(),
    domainReason: z.string().nullable(),
    seniority: SeniorityEnum.nullable(),
    questions: z.array(GeneratedQuestionSchema).max(CORE_QUESTIONS),
  })
  .refine(
    (v) =>
      v.domainSupported
        ? v.questions.length === CORE_QUESTIONS
        : v.questions.length === 0,
    {
      message: `questions must contain exactly ${CORE_QUESTIONS} items when domainSupported is true, or be empty when false`,
    },
  );
export type QuestionGeneratorOutput = z.infer<
  typeof QuestionGeneratorOutputSchema
>;

export const DimensionScoresSchema = z.object({
  structure: z.number().int().min(1).max(5),
  correctness_specificity: z.number().int().min(1).max(5),
  communication: z.number().int().min(1).max(5),
});
export type DimensionScores = z.infer<typeof DimensionScoresSchema>;

export const FlagEnum = z.enum(["vague", "incomplete", "off-topic"]);

// Evaluator structured output — grades exactly one answer.
export const EvaluatorOutputSchema = z.object({
  dimensionScores: DimensionScoresSchema,
  flags: z.array(FlagEnum),
  rationale: z.string(),
});
export type EvaluatorOutput = z.infer<typeof EvaluatorOutputSchema>;

// Conductor structured output — decides follow-up vs move-on.
export const ConductorOutputSchema = z
  .object({
    action: z.enum(["followup", "moveOn"]),
    followupQuestion: z.string().nullable(),
  })
  .refine(
    (v) => (v.action === "followup" ? v.followupQuestion !== null : true),
    { message: "followupQuestion is required when action is 'followup'" },
  );
export type ConductorOutput = z.infer<typeof ConductorOutputSchema>;

export const PerQuestionScoreSchema = z.object({
  questionId: z.string(),
  questionText: z.string(),
  dimensionScores: DimensionScoresSchema,
  note: z.string(),
});

// Report Generator structured output — synthesized once, at the end.
export const ReportGeneratorOutputSchema = z.object({
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  perQuestionScores: z.array(PerQuestionScoreSchema),
  overallRead: z.string(),
});
export type ReportGeneratorOutput = z.infer<
  typeof ReportGeneratorOutputSchema
>;

// --- Transcript / session-state shapes shared between client and server ---

export const TranscriptTurnSchema = z.object({
  questionId: z.string(),
  questionText: z.string(),
  answerText: z.string().max(MAX_ANSWER_CHARS),
  kind: z.enum(["core", "followup"]),
});
export type TranscriptTurn = z.infer<typeof TranscriptTurnSchema>;

// Evaluator result as echoed back to the client and later replayed to
// /api/interview/report — questionId ties it back to a TranscriptTurn.
export const EvaluatorResultSchema = z.object({
  questionId: z.string(),
  dimensionScores: DimensionScoresSchema,
  flags: z.array(FlagEnum),
  rationale: z.string(),
});
export type EvaluatorResult = z.infer<typeof EvaluatorResultSchema>;

export const SessionMetaSchema = z.object({
  seniority: SeniorityEnum,
  questionPlan: z.array(GeneratedQuestionSchema).max(CORE_QUESTIONS),
  startedAt: z.string(),
  coreQuestionIndex: z.number().int().min(0),
  followUpCountForCurrentQuestion: z.number().int().min(0),
  turnCount: z.number().int().min(0),
});
export type SessionMeta = z.infer<typeof SessionMetaSchema>;

// --- API request/response contracts ---

export const StartRequestSchema = z.object({
  jobPosting: z.string().max(MAX_JD_CHARS).optional(),
  seniority: SeniorityEnum.optional(),
});
export type StartRequest = z.infer<typeof StartRequestSchema>;

export const StartResponseSchema = z.discriminatedUnion("domainSupported", [
  z.object({
    domainSupported: z.literal(false),
    domainReason: z.string(),
  }),
  z.object({
    domainSupported: z.literal(true),
    seniority: SeniorityEnum,
    startedAt: z.string(),
    questionPlan: z.array(GeneratedQuestionSchema).max(CORE_QUESTIONS),
    firstQuestion: GeneratedQuestionSchema,
  }),
]);
export type StartResponse = z.infer<typeof StartResponseSchema>;

export const CurrentQuestionSchema = z.object({
  id: z.string(),
  text: z.string(),
  kind: z.enum(["core", "followup"]),
});
export type CurrentQuestion = z.infer<typeof CurrentQuestionSchema>;

export const AnswerRequestSchema = z.object({
  transcript: z.array(TranscriptTurnSchema).max(MAX_TOTAL_TURNS),
  currentQuestion: CurrentQuestionSchema,
  currentAnswer: z.string().min(1).max(MAX_ANSWER_CHARS),
  sessionMeta: SessionMetaSchema,
});
export type AnswerRequest = z.infer<typeof AnswerRequestSchema>;

export const NextTurnSchema = z.object({
  type: z.enum(["followup", "nextQuestion", "complete"]),
  questionId: z.string().nullable(),
  question: z.string().nullable(),
});
export type NextTurn = z.infer<typeof NextTurnSchema>;

export const AnswerResponseSchema = z.object({
  evaluatorResult: EvaluatorResultSchema,
  nextTurn: NextTurnSchema,
  sessionMeta: SessionMetaSchema,
});
export type AnswerResponse = z.infer<typeof AnswerResponseSchema>;

export const ReportRequestSchema = z.object({
  transcript: z.array(TranscriptTurnSchema).max(MAX_TOTAL_TURNS),
  evaluatorResults: z.array(EvaluatorResultSchema).max(MAX_TOTAL_TURNS),
  seniority: SeniorityEnum,
});
export type ReportRequest = z.infer<typeof ReportRequestSchema>;

export const ReportResponseSchema = ReportGeneratorOutputSchema;
export type ReportResponse = z.infer<typeof ReportResponseSchema>;

// Lazy per-question sample answer, requested only when a candidate expands
// a question in the study view. Echoes back the question's own fields
// (already generated server-side moments earlier) rather than trusting an
// arbitrary client-supplied prompt string wholesale — capped defensively.
export const SampleAnswerRequestSchema = z.object({
  questionId: z.string(),
  prompt: z.string().max(2000),
  topic: TopicEnum,
  targetSeniority: SeniorityEnum,
});
export type SampleAnswerRequest = z.infer<typeof SampleAnswerRequestSchema>;

export const SampleAnswerResponseSchema = z.object({
  questionId: z.string(),
  sampleAnswer: z.string(),
});
export type SampleAnswerResponse = z.infer<typeof SampleAnswerResponseSchema>;
