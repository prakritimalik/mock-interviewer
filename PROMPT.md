Hey, I want to build a live mock interview tool. A stranger should be able to
open it, do a real mock interview, and get honest feedback — it needs to work
end-to-end, not just be a case study.

Since anyone can access it, it needs reasonable guardrails: rate-limit or cap
session length so one visitor can't run up unbounded API cost, and don't
collect or log anything beyond what's needed to run the interview.

Scope: full-stack software engineering interviews only, for this public demo.
The system should be built so the role/domain is a parameter internally (not
hardcoded), but the demo itself should be locked to full-stack and should say so
explicitly rather than attempting to grade a domain it wasn't tuned for.

Flow:
- User optionally pastes a job posting (or picks a seniority level: junior /
  mid / senior) to seed the interview. If nothing is provided, default to a
  general full-stack mid-level bar.
- The interview proceeds as a live back-and-forth. The user types free-text
  answers — no multiple choice. Each answer should get a natural follow-up
  where warranted (e.g. "you mentioned X — walk me through that") rather than
  marching through a fixed question list regardless of what was said.
- At the end, the user gets a structured feedback report.

I've put a sample question bank and grading rubric in interview_bank.md.

My rough idea is to build this with 4 subagents:

1. Question Generator — given the role/seniority param (and JD if provided),
   produces the opening question set. This is the only agent that sees the
   JD/role config.
2. Conductor — holds the live conversation state, decides whether to follow
   up on the candidate's last answer or move to the next topic. Follow-ups
   must be grounded in what the candidate actually said, not generic.
3. Evaluator — grades each answer against the rubric (structure, correctness/
   specificity, communication). It should not give credit for skills or
   experience the candidate didn't actually demonstrate in that answer, and
   should flag vague or incomplete answers explicitly rather than being
   generous by default.
4. Report Generator — takes the evaluator's per-answer scores and writes the
   final feedback report: strengths, weaknesses, a score per question, and an
   overall read. Professional tone, honest about weak spots.

Since this will be hosted on a public website, the API key that powers it
must live server-side only (a backend function/service), never in frontend
JS — and it's billed to me, not the visitor, which is exactly why the rate
limits above matter.

Before you build anything, ask me clarifying questions in MCQ format.
