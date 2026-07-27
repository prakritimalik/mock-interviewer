// Hard cost/length backstops for a single interview session. These are
// enforced in application code and always override the Conductor's
// qualitative follow-up-or-move-on judgment — the LLM never gets to decide
// it wants "just one more" turn past these limits.

/** Number of core questions the Question Generator produces. */
export const CORE_QUESTIONS = 10;

/** Hard ceiling on follow-ups per core question. */
export const MAX_FOLLOWUPS_PER_QUESTION = 2;

/** Absolute ceiling on candidate answers in one session. */
export const MAX_TOTAL_TURNS = CORE_QUESTIONS * (1 + MAX_FOLLOWUPS_PER_QUESTION);

/** Wall-clock ceiling from session start; forces completion once exceeded. */
export const SESSION_WALL_CLOCK_LIMIT_MINUTES = 35;

/** Per-answer character cap (client-enforced too, for immediate UX feedback). */
export const MAX_ANSWER_CHARS = 4000;

/** Pasted job-posting character cap. */
export const MAX_JD_CHARS = 6000;

export interface SessionCapsInput {
  turnCount: number;
  startedAt: string;
  followUpCountForCurrentQuestion: number;
  coreQuestionIndex: number;
}

export interface SessionCapsResult {
  /** True if any hard cap is hit and the session must end now. */
  mustComplete: boolean;
  /** True if the per-question follow-up budget is exhausted (but the
   * session isn't over — move to the next core question instead). */
  followUpBudgetExhausted: boolean;
}

/**
 * Deterministic (non-LLM) evaluation of the hard caps. Called before ever
 * invoking the Conductor — if a cap is hit, the caller must not ask the
 * Conductor for a qualitative decision at all.
 */
export function evaluateSessionCaps(input: SessionCapsInput): SessionCapsResult {
  const elapsedMinutes =
    (Date.now() - new Date(input.startedAt).getTime()) / 60_000;

  const wallClockExceeded = elapsedMinutes >= SESSION_WALL_CLOCK_LIMIT_MINUTES;
  const turnsExhausted = input.turnCount >= MAX_TOTAL_TURNS;
  const isLastCoreQuestion = input.coreQuestionIndex >= CORE_QUESTIONS - 1;
  const followUpBudgetExhausted =
    input.followUpCountForCurrentQuestion >= MAX_FOLLOWUPS_PER_QUESTION;

  const mustComplete =
    wallClockExceeded ||
    turnsExhausted ||
    (followUpBudgetExhausted && isLastCoreQuestion);

  return { mustComplete, followUpBudgetExhausted };
}
