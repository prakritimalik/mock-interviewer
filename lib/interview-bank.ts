import type { QuestionSeed } from "@/lib/schemas";

export type TopicId =
  | "frontend"
  | "backend_api"
  | "databases"
  | "system_design_basics"
  | "debugging"
  | "testing"
  | "collaboration";

export const TOPICS: { id: TopicId; label: string; description: string }[] = [
  {
    id: "frontend",
    label: "Frontend",
    description:
      "Component/state design, rendering performance, accessibility basics.",
  },
  {
    id: "backend_api",
    label: "Backend / API design",
    description: "REST/API design, error handling, idempotency, auth basics.",
  },
  {
    id: "databases",
    label: "Databases",
    description: "Schema design, indexing, transactions, N+1 / query patterns.",
  },
  {
    id: "system_design_basics",
    label: "System design basics",
    description:
      "Scaling, caching, load balancing, basic tradeoffs — lighter for junior, load-bearing for senior.",
  },
  {
    id: "debugging",
    label: "Debugging",
    description: "Root-causing a described bug or incident.",
  },
  {
    id: "testing",
    label: "Testing",
    description: "Unit/integration/E2E, mocking, what to test and why.",
  },
  {
    id: "collaboration",
    label: "Collaboration",
    description:
      "Communicating a technical tradeoff to a non-technical stakeholder, or working through disagreement on an approach.",
  },
];

/**
 * Seed questions, keyed by seniority. These are raw material for the
 * Question Generator to remix and adapt to a pasted JD's specific stack —
 * not a fixed script to recite verbatim.
 */
export const SEED_QUESTIONS: Record<
  "junior" | "mid" | "senior",
  QuestionSeed[]
> = {
  junior: [
    {
      id: "jr-frontend-1",
      prompt:
        "Walk me through how you'd build a component that fetches a list of items from an API and displays a loading state, an error state, and the loaded list.",
      topic: "frontend",
      targetSeniority: "junior",
    },
    {
      id: "jr-frontend-2",
      prompt:
        "What's the difference between controlled and uncontrolled form inputs, and when would you reach for each?",
      topic: "frontend",
      targetSeniority: "junior",
    },
    {
      id: "jr-backend-1",
      prompt:
        "Design a simple REST endpoint for creating a new resource. What status codes would you return, and for what situations?",
      topic: "backend_api",
      targetSeniority: "junior",
    },
    {
      id: "jr-backend-2",
      prompt:
        "A client reports that calling your 'create user' endpoint twice created two users with the same email. What's going on, and how would you fix it?",
      topic: "backend_api",
      targetSeniority: "junior",
    },
    {
      id: "jr-databases-1",
      prompt:
        "You have a `users` table and a `posts` table. Walk through how you'd fetch all posts for a given user, and what an index would do for that query.",
      topic: "databases",
      targetSeniority: "junior",
    },
    {
      id: "jr-system-design-1",
      prompt:
        "At a high level, what happens between a user typing a URL into their browser and a page appearing on screen?",
      topic: "system_design_basics",
      targetSeniority: "junior",
    },
    {
      id: "jr-debugging-1",
      prompt:
        "A page that used to load fine is now taking 8 seconds to render. Walk me through how you'd start investigating.",
      topic: "debugging",
      targetSeniority: "junior",
    },
    {
      id: "jr-testing-1",
      prompt:
        "You've just written a function that calculates a shopping cart total including discounts. What tests would you write for it?",
      topic: "testing",
      targetSeniority: "junior",
    },
    {
      id: "jr-testing-2",
      prompt:
        "What's the difference between a unit test and an integration test, and can you give an example of each for a login form?",
      topic: "testing",
      targetSeniority: "junior",
    },
    {
      id: "jr-collaboration-1",
      prompt:
        "A teammate asks you to skip writing tests for a feature so you can ship faster. How do you respond?",
      topic: "collaboration",
      targetSeniority: "junior",
    },
    {
      id: "jr-frontend-3",
      prompt:
        "What does it mean for a website to be accessible, and can you name a couple of concrete things you'd check for?",
      topic: "frontend",
      targetSeniority: "junior",
    },
    {
      id: "jr-databases-2",
      prompt:
        "What's the difference between a `JOIN` and making two separate queries and combining the results in your application code? When might you choose one over the other?",
      topic: "databases",
      targetSeniority: "junior",
    },
  ],
  mid: [
    {
      id: "mid-frontend-1",
      prompt:
        "You've noticed a list component re-renders every time any part of the app's state changes, even unrelated parts. How would you diagnose and fix that?",
      topic: "frontend",
      targetSeniority: "mid",
    },
    {
      id: "mid-backend-1",
      prompt:
        "Design the API for a commenting system on a blog post — endpoints, request/response shapes, and how you'd handle pagination.",
      topic: "backend_api",
      targetSeniority: "mid",
    },
    {
      id: "mid-backend-2",
      prompt:
        "How would you design authentication for a public API that's used by both your own frontend and third-party developers?",
      topic: "backend_api",
      targetSeniority: "mid",
    },
    {
      id: "mid-databases-1",
      prompt:
        "You're seeing a query that joins three tables get slow as the data grows. Walk through how you'd figure out why, and what options you have to fix it.",
      topic: "databases",
      targetSeniority: "mid",
    },
    {
      id: "mid-databases-2",
      prompt:
        "When would you reach for a database transaction, and what can go wrong if you don't use one when you should?",
      topic: "databases",
      targetSeniority: "mid",
    },
    {
      id: "mid-system-design-1",
      prompt:
        "Design a URL shortener service. What are the core components, and where would caching help?",
      topic: "system_design_basics",
      targetSeniority: "mid",
    },
    {
      id: "mid-system-design-2",
      prompt:
        "Walk through a caching strategy you'd use for a product page that gets read heavily but updated rarely.",
      topic: "system_design_basics",
      targetSeniority: "mid",
    },
    {
      id: "mid-debugging-1",
      prompt:
        "Users are intermittently getting logged out of your app for no clear reason. How would you approach debugging something that's hard to reproduce?",
      topic: "debugging",
      targetSeniority: "mid",
    },
    {
      id: "mid-testing-1",
      prompt:
        "How do you decide what to mock versus what to let run for real in an integration test?",
      topic: "testing",
      targetSeniority: "mid",
    },
    {
      id: "mid-collaboration-1",
      prompt:
        "You disagree with a senior engineer's proposed approach to a feature you're building together. How do you handle that conversation?",
      topic: "collaboration",
      targetSeniority: "mid",
    },
    {
      id: "mid-frontend-2",
      prompt:
        "How would you structure state management in a mid-sized app — what goes in local component state versus something more global?",
      topic: "frontend",
      targetSeniority: "mid",
    },
    {
      id: "mid-backend-3",
      prompt:
        "How would you version a public API so you can make breaking changes without breaking existing clients?",
      topic: "backend_api",
      targetSeniority: "mid",
    },
  ],
  senior: [
    {
      id: "sr-system-design-1",
      prompt:
        "Design a system that needs to handle 10x its current traffic within the next year. Walk through your approach, including what you'd measure first.",
      topic: "system_design_basics",
      targetSeniority: "senior",
    },
    {
      id: "sr-system-design-2",
      prompt:
        "Describe a time you had to choose between consistency and availability in a system design. What did you choose, and why?",
      topic: "system_design_basics",
      targetSeniority: "senior",
    },
    {
      id: "sr-backend-1",
      prompt:
        "How would you design a system for processing payments that must never double-charge a customer, even if a request is retried or a service crashes mid-transaction?",
      topic: "backend_api",
      targetSeniority: "senior",
    },
    {
      id: "sr-databases-1",
      prompt:
        "Walk through how you'd decide between a relational database and a NoSQL store for a new service, using a concrete example from your own experience if you have one.",
      topic: "databases",
      targetSeniority: "senior",
    },
    {
      id: "sr-databases-2",
      prompt:
        "How would you approach migrating a large production table's schema with zero downtime?",
      topic: "databases",
      targetSeniority: "senior",
    },
    {
      id: "sr-debugging-1",
      prompt:
        "Walk me through the most gnarly production incident you've debugged — what made it hard, and what did you change afterward to prevent a repeat?",
      topic: "debugging",
      targetSeniority: "senior",
    },
    {
      id: "sr-testing-1",
      prompt:
        "How do you think about test strategy and coverage for a team, not just for your own code — where do you draw the line on what's worth testing?",
      topic: "testing",
      targetSeniority: "senior",
    },
    {
      id: "sr-collaboration-1",
      prompt:
        "Tell me about a time you had to explain a significant technical tradeoff or delay to a non-technical stakeholder. How did you frame it?",
      topic: "collaboration",
      targetSeniority: "senior",
    },
    {
      id: "sr-collaboration-2",
      prompt:
        "Describe a technical decision you made that you'd now make differently. What did you learn from it?",
      topic: "collaboration",
      targetSeniority: "senior",
    },
    {
      id: "sr-frontend-1",
      prompt:
        "How would you evaluate whether to adopt a new frontend framework or major dependency for an existing production app?",
      topic: "frontend",
      targetSeniority: "senior",
    },
    {
      id: "sr-system-design-3",
      prompt:
        "How do you approach designing a system to be observable — what would you want logged, metriced, or traced, and why?",
      topic: "system_design_basics",
      targetSeniority: "senior",
    },
    {
      id: "sr-backend-2",
      prompt:
        "How would you design a rate limiter for a public API, and what tradeoffs are involved in the approach you'd pick?",
      topic: "backend_api",
      targetSeniority: "senior",
    },
  ],
};

/**
 * Grading rubric, injected verbatim into the Evaluator's system prompt.
 * Three dimensions, each on a 1-5 scale with a concrete description per
 * level so scoring is grounded in a written standard rather than
 * free-floating model judgment.
 */
export const RUBRIC = {
  dimensions: {
    structure: {
      label: "Structure",
      levels: {
        1: "Answer is disorganized or doesn't address the question asked; no discernible line of reasoning.",
        2: "Answer touches the question but wanders; the structure has to be untangled by the listener.",
        3: "Answer addresses the question with a followable structure, though transitions or prioritization could be cleaner.",
        4: "Answer is clearly organized, addresses the question directly, and follows a logical progression.",
        5: "Answer is tightly organized, anticipates the natural follow-up points, and structures itself around the most important tradeoffs first.",
      },
    },
    correctness_specificity: {
      label: "Correctness / specificity",
      levels: {
        1: "Generic or textbook answer with no concrete detail, or contains a factual error central to the question.",
        2: "Mostly correct but vague — relies on buzzwords or high-level statements without concrete mechanisms.",
        3: "Correct and reasonably specific, but misses some relevant detail, edge case, or tradeoff a strong answer would include.",
        4: "Technically correct and specific, citing real mechanisms or tradeoffs relevant to the question.",
        5: "Technically correct, cites specific mechanisms/tradeoffs, and anticipates edge cases unprompted.",
      },
    },
    communication: {
      label: "Communication",
      levels: {
        1: "Difficult to follow; conclusion isn't clear or reasoning isn't communicated at all.",
        2: "Gets the point across eventually but is rambling, or jumps to a conclusion without showing reasoning.",
        3: "Clear enough to follow with some effort; reasoning is present but could be more concise or better sequenced.",
        4: "Clear and appropriately concise; explains reasoning, not just a conclusion.",
        5: "Clear, concise, and well-sequenced; reasoning is easy to follow and appropriately calibrated to the question's complexity.",
      },
    },
  },
  seniorityCalibration:
    "Calibrate the bar to the stated seniority level, not an absolute standard. For a junior candidate, a 4 means solid grasp of fundamentals with correct, if simple, reasoning — deep system-design tradeoff analysis is not expected. For a mid-level candidate, a 4 means the candidate can reason about tradeoffs and has clearly done the work described, not just read about it. For a senior candidate, a 4 requires demonstrating judgment under ambiguity, awareness of second-order consequences, and the ability to justify a decision against real alternatives — competent-but-generic answers should not score above a 3 at this level.",
};

/** Serializes the topic list + all seed questions into a prompt-ready block
 * for the Question Generator (seeds across all seniority levels are
 * included since the model may need to infer seniority from a JD). */
export function formatBankForPrompt(): string {
  const topicsText = TOPICS.map((t) => `- ${t.id}: ${t.description}`).join(
    "\n",
  );
  const seedsText = (["junior", "mid", "senior"] as const)
    .map((level) => {
      const questions = SEED_QUESTIONS[level]
        .map((q) => `  - [${q.id}] (${q.topic}) ${q.prompt}`)
        .join("\n");
      return `${level.toUpperCase()} seeds:\n${questions}`;
    })
    .join("\n\n");
  return `Topics:\n${topicsText}\n\nSeed questions (adapt/remix, do not recite verbatim):\n${seedsText}`;
}

/** Serializes the rubric into a prompt-ready block for the Evaluator. */
export function formatRubricForPrompt(): string {
  const dimensionsText = Object.entries(RUBRIC.dimensions)
    .map(([key, dim]) => {
      const levels = Object.entries(dim.levels)
        .map(([score, desc]) => `    ${score}: ${desc}`)
        .join("\n");
      return `  ${key} (${dim.label}):\n${levels}`;
    })
    .join("\n\n");
  return `Rubric dimensions:\n${dimensionsText}\n\nSeniority calibration:\n${RUBRIC.seniorityCalibration}`;
}
