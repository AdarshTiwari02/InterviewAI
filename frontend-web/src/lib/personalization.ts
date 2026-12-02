import {
  challenges,
  mockQuestions,
  roadmap,
  type RoadmapStep,
} from "../data/learning";

export const targetRoleOptions = [
  "Software engineer",
  "Frontend engineer",
  "Backend engineer",
  "Full-stack engineer",
  "Data / ML engineer",
  "Technical product manager",
] as const;

export const experienceLevelOptions = [
  "Early career",
  "Mid-level",
  "Senior / staff",
] as const;

export const interviewTimelineOptions = [
  "Just exploring",
  "Within 1 month",
  "1–3 months",
  "3+ months",
] as const;

export const weeklyTimeOptions = [60, 120, 240, 360] as const;

export const preparationTopicOptions = [
  "Arrays & hash maps",
  "Stacks & queues",
  "Search & sorting",
  "Dynamic programming",
  "System design",
  "Behavioral",
  "Project deep dive",
  "Communication",
] as const;

export type PreparationProfile = {
  targetRole: (typeof targetRoleOptions)[number];
  experienceLevel: (typeof experienceLevelOptions)[number];
  interviewTimeline: (typeof interviewTimelineOptions)[number];
  weeklyMinutes: (typeof weeklyTimeOptions)[number];
  focusTopics: (typeof preparationTopicOptions)[number][];
  comfortableTopics: (typeof preparationTopicOptions)[number][];
};

export type MockPreparationContext = {
  company: string;
  resumeContext: string;
  projectLinks: string;
  jobDescription: string;
};

export type ProfileTopicList = "focusTopics" | "comfortableTopics";

export type PersonalizedRoadmapStep = {
  step: RoadmapStep;
  recommended: boolean;
  reason: string;
};

export type PersonalizedMockQuestion = {
  id: string;
  type: string;
  title: string;
  prompt: string;
  followUp: string;
  minutes: number;
  reason: string;
};

const defaultProfile: PreparationProfile = {
  targetRole: "Software engineer",
  experienceLevel: "Mid-level",
  interviewTimeline: "Just exploring",
  weeklyMinutes: 120,
  focusTopics: [],
  comfortableTopics: [],
};

const roleRoadmapOrder: Record<PreparationProfile["targetRole"], string[]> = {
  "Software engineer": [
    "arrays", "stacks", "search", "dynamic-programming",
    "system-design", "project-deep-dive", "behavioral", "communication",
  ],
  "Frontend engineer": [
    "arrays", "search", "stacks", "dynamic-programming",
    "project-deep-dive", "system-design", "communication", "behavioral",
  ],
  "Backend engineer": [
    "stacks", "arrays", "dynamic-programming", "search",
    "system-design", "project-deep-dive", "behavioral", "communication",
  ],
  "Full-stack engineer": [
    "arrays", "search", "stacks", "dynamic-programming",
    "project-deep-dive", "system-design", "communication", "behavioral",
  ],
  "Data / ML engineer": [
    "dynamic-programming", "search", "arrays", "stacks",
    "system-design", "project-deep-dive", "communication", "behavioral",
  ],
  "Technical product manager": [
    "project-deep-dive", "communication", "behavioral", "system-design",
    "arrays", "search", "stacks", "dynamic-programming",
  ],
};

export function createDefaultPreparationProfile(): PreparationProfile {
  return {
    ...defaultProfile,
    focusTopics: [],
    comfortableTopics: [],
  };
}

export function createDefaultMockPreparationContext(): MockPreparationContext {
  return { company: "", resumeContext: "", projectLinks: "", jobDescription: "" };
}

function boundedText(value: unknown, limit: number): string {
  return typeof value === "string" ? value.slice(0, limit) : "";
}

export function normalizeMockPreparationContext(value: unknown): MockPreparationContext {
  const saved = isRecord(value) ? value : {};
  return {
    company: boundedText(saved.company, 120),
    resumeContext: boundedText(saved.resumeContext, 12000),
    projectLinks: boundedText(saved.projectLinks, 2400),
    jobDescription: boundedText(saved.jobDescription, 12000),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function selectOption<T extends readonly string[]>(
  value: unknown,
  options: T,
  fallback: T[number],
): T[number] {
  return typeof value === "string" && options.includes(value)
    ? (value as T[number])
    : fallback;
}

function normalizeTopics(value: unknown): PreparationProfile["focusTopics"] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(
    (topic): topic is PreparationProfile["focusTopics"][number] =>
      typeof topic === "string" &&
      preparationTopicOptions.includes(
        topic as (typeof preparationTopicOptions)[number],
      ),
  ))];
}

export function normalizePreparationProfile(value: unknown): PreparationProfile {
  const saved = isRecord(value) ? value : {};
  const weeklyMinutes =
    typeof saved.weeklyMinutes === "number" &&
    weeklyTimeOptions.includes(saved.weeklyMinutes as (typeof weeklyTimeOptions)[number])
      ? (saved.weeklyMinutes as (typeof weeklyTimeOptions)[number])
      : defaultProfile.weeklyMinutes;

  return {
    targetRole: selectOption(saved.targetRole, targetRoleOptions, defaultProfile.targetRole),
    experienceLevel: selectOption(
      saved.experienceLevel,
      experienceLevelOptions,
      defaultProfile.experienceLevel,
    ),
    interviewTimeline: selectOption(
      saved.interviewTimeline,
      interviewTimelineOptions,
      defaultProfile.interviewTimeline,
    ),
    weeklyMinutes,
    focusTopics: normalizeTopics(saved.focusTopics),
    comfortableTopics: normalizeTopics(saved.comfortableTopics),
  };
}

function searchableStepText(step: RoadmapStep): string {
  const challenge = step.challengeId
    ? challenges.find((item) => item.id === step.challengeId)
    : undefined;
  return `${step.title} ${step.topics.join(" ")} ${step.mockTopic ?? ""} ${challenge?.topic ?? ""}`
    .toLowerCase()
    .replaceAll("&", "and");
}

function topicMatchesStep(
  topic: PreparationProfile["focusTopics"][number],
  step: RoadmapStep,
): boolean {
  const normalizedTopic = topic.toLowerCase().replaceAll("&", "and");
  return searchableStepText(step).includes(normalizedTopic);
}

function sessionCount(step: RoadmapStep): number {
  return Number.parseInt(step.duration, 10);
}

export function getPersonalizedRoadmap(
  profile: PreparationProfile,
  solvedChallengeIds: string[],
  completedRoadmapIds: string[],
): PersonalizedRoadmapStep[] {
  const roleOrder = roleRoadmapOrder[profile.targetRole];
  const ranked = roadmap.map((step, originalIndex) => {
    const complete = completedRoadmapIds.includes(step.id);
    const challenge = step.challengeId
      ? challenges.find((item) => item.id === step.challengeId)
      : undefined;
    const solved = Boolean(
      step.challengeId && solvedChallengeIds.includes(step.challengeId),
    );
    const focusTopic = profile.focusTopics.find((topic) => topicMatchesStep(topic, step));
    const sessions = sessionCount(step);
    const roleRank = roleOrder.indexOf(step.id);
    let score = complete ? -10000 : 0;

    if (focusTopic) score += 400 - profile.focusTopics.indexOf(focusTopic) * 10;
    if (challenge) score += solved ? -20 : 80;
    score += Math.max(0, 3 - sessions) * (profile.weeklyMinutes <= 120 ? 12 : 4);
    if (profile.interviewTimeline === "Within 1 month") {
      score += Math.max(0, 4 - sessions) * 10;
    }
    if (roleRank >= 0) score += (roleOrder.length - roleRank) * 20;

    let reason = "A foundational step in your starter sequence.";
    if (complete) {
      reason = "Already explored; revisit it anytime.";
    } else if (focusTopic && solved && challenge) {
      reason = `You chose ${focusTopic} to focus on; its linked challenge is already solved.`;
    } else if (focusTopic) {
      reason = `You marked ${focusTopic} as a focus area.`;
    } else if (solved && challenge) {
      reason = `You already solved its ${challenge.topic} problem; revisit it when reviewing.`;
    } else if (roleRank === 0) {
      reason = `First in the ${profile.targetRole} starter sequence.`;
    } else if (roleRank > 0 && roleRank < 3) {
      reason = `Near the start of your ${profile.targetRole} preparation path.`;
    } else if (
      profile.interviewTimeline === "Within 1 month" &&
      sessions <= 2
    ) {
      reason = "A shorter stop fits your near-term interview timeline.";
    } else if (profile.weeklyMinutes <= 120 && sessions <= 2) {
      reason = "A shorter stop fits your weekly study budget.";
    } else if (!solved && challenge) {
      reason = `Its ${challenge.topic} practice problem is still unsolved.`;
    } else if (step.mockTopic) {
      reason = "A self-guided rehearsal to round out your preparation.";
    }

    return { step, complete, reason, score, originalIndex };
  });

  ranked.sort(
    (left, right) =>
      right.score - left.score || left.originalIndex - right.originalIndex,
  );
  const recommendedId = ranked.find((item) => !item.complete)?.step.id;

  return ranked.map(({ step, reason }) => ({
    step,
    reason,
    recommended: step.id === recommendedId,
  }));
}

function topicPrompt(topic: string, role: PreparationProfile["targetRole"]): string {
  switch (topic) {
    case "Arrays & hash maps":
      return "A feed contains repeated identifiers and needs a quick lookup. Explain how you would find duplicates without repeatedly scanning the full list.";
    case "Stacks & queues":
      return "A product needs undo and redo for a sequence of user actions. Describe a data structure approach and the edge cases you would handle.";
    case "Search & sorting":
      return "A growing catalog needs fast lookups. Explain what you would clarify first and how you would choose a search strategy.";
    case "Dynamic programming":
      return "A planner must choose non-adjacent tasks with different values. Talk through how you would define the state and avoid recalculating the same choices.";
    case "System design":
      return `Sketch a reliable service that supports a core ${role} workflow. Start with requirements, then describe the main components and one trade-off.`;
    case "Behavioral":
      return "Tell me about a time feedback changed how you worked with other people. What did you change, and what happened afterward?";
    case "Project deep dive":
      return `Walk me through a project relevant to ${role}. Explain the problem, your contribution, and one important trade-off.`;
    case "Communication":
      return "Explain a technical decision you made to a teammate outside your specialty. How did you make the trade-offs understandable?";
    default:
      return "Talk through how you would clarify an unfamiliar technical problem, choose a first approach, and check whether it works.";
  }
}

function followUpPrompt(topic: string): string {
  switch (topic) {
    case "Arrays & hash maps":
      return "What changes if the input no longer fits comfortably in memory?";
    case "Stacks & queues":
      return "How would you test the boundary between undo and redo?";
    case "Search & sorting":
      return "Which input pattern could make your approach perform poorly?";
    case "Dynamic programming":
      return "What is the smallest example you would use to verify the recurrence?";
    case "System design":
      return "Which bottleneck would you address first, and what signal would guide you?";
    case "Behavioral":
      return "What would your teammate say changed in your approach?";
    case "Project deep dive":
      return "What would you change if you were starting that project today?";
    case "Communication":
      return "How would you adapt the explanation for a non-technical partner?";
    default:
      return "What assumption would you validate first, and how?";
  }
}

function topicExperienceContext(level: PreparationProfile["experienceLevel"]): string {
  switch (level) {
    case "Early career":
      return "Narrate your assumptions, first approach, and how you would check it.";
    case "Senior / staff":
      return "Include edge cases, scaling trade-offs, and which signals would change your design.";
    default:
      return "Explain your trade-offs, edge cases, and how you would validate the approach.";
  }
}

function projectStoryContext(level: PreparationProfile["experienceLevel"]): string {
  switch (level) {
    case "Early career":
      return "A class, personal, or team example is fine; make your own contribution clear.";
    case "Senior / staff":
      return "Include your role in the decision, broader team impact, and what you would change.";
    default:
      return "Include the context, your actions, the outcome, and what you would revisit.";
  }
}

function topicContext(
  topic: string,
  level: PreparationProfile["experienceLevel"],
): string {
  return ["Behavioral", "Project deep dive", "Communication"].includes(topic)
    ? projectStoryContext(level)
    : topicExperienceContext(level);
}

function suggestedMinutes(
  profile: PreparationProfile,
  topic: string,
  round: "focus" | "role" | "comfort",
): number {
  const levelMinutes =
    profile.experienceLevel === "Early career"
      ? 7
      : profile.experienceLevel === "Senior / staff"
        ? 11
        : 9;
  const topicMinutes = topic === "System design" ? 2 : 0;
  const timelineAdjustment =
    profile.interviewTimeline === "Within 1 month" ? -1 : 0;
  const roundAdjustment = round === "comfort" ? -1 : round === "role" ? 1 : 0;
  return Math.max(
    5,
    Math.min(14, levelMinutes + topicMinutes + timelineAdjustment + roundAdjustment),
  );
}

export function getPersonalizedMockQuestions(
  profile: PreparationProfile,
  focusTopicOverride?: PreparationProfile["focusTopics"][number] | null,
): PersonalizedMockQuestion[] {
  const focusTopic =
    focusTopicOverride ?? profile.focusTopics[0] ?? "Problem solving";
  const comfortTopic = profile.comfortableTopics[0] ?? "Project deep dive";
  const storyQuestion = mockQuestions[0];
  const focusContext = topicContext(focusTopic, profile.experienceLevel);
  const comfortContext = topicContext(comfortTopic, profile.experienceLevel);
  const storyContext = projectStoryContext(profile.experienceLevel);

  return [
    {
      id: "focus-round",
      type: `Focus area · ${focusTopic}`,
      title: `Practice ${focusTopic}`,
      prompt: `${topicPrompt(focusTopic, profile.targetRole)} ${focusContext}`,
      followUp: followUpPrompt(focusTopic),
      minutes: suggestedMinutes(profile, focusTopic, "focus"),
      reason: focusTopicOverride
        ? `Opened from your ${focusTopic} roadmap step.`
        : profile.focusTopics.length
        ? `You chose ${focusTopic} as a focus area.`
        : "A general problem-solving round until you choose focus topics.",
    },
    {
      id: "role-round",
      type: `${profile.targetRole} · project story`,
      title: "Make your contribution clear",
      prompt: `${storyQuestion.prompt} ${storyContext}`,
      followUp:
        profile.experienceLevel === "Early career"
          ? "What did you learn that you would use on your next project?"
          : "Which signal would have changed the trade-off you made?",
      minutes: suggestedMinutes(profile, "Project deep dive", "role"),
      reason: `A project-story prompt framed for ${profile.targetRole} at ${profile.experienceLevel.toLowerCase()} level.`,
    },
    {
      id: "comfort-round",
      type: `Warm-up · ${comfortTopic}`,
      title: `Start with ${comfortTopic}`,
      prompt: `${topicPrompt(comfortTopic, profile.targetRole)} ${comfortContext}`,
      followUp: followUpPrompt(comfortTopic),
      minutes: suggestedMinutes(profile, comfortTopic, "comfort"),
      reason: profile.comfortableTopics.length
        ? `Starts in a topic you marked comfortable: ${comfortTopic}.`
        : "A short project-story warm-up using general defaults.",
    },
  ];
}

const jobDescriptionSignals = [
  { words: ["react", "frontend", "front-end", "accessibility", "web"], label: "frontend and web work" },
  { words: ["backend", "back-end", "api", "service", "distributed"], label: "backend and service design" },
  { words: ["scale", "reliability", "availability", "latency", "system design"], label: "scalability and reliability" },
  { words: ["data", "machine learning", "analytics", "model"], label: "data and machine-learning work" },
  { words: ["mentor", "leadership", "collaboration", "stakeholder"], label: "collaboration and leadership" },
  { words: ["testing", "quality", "observability", "monitoring"], label: "quality and operational practices" },
];

export function applyMockPreparationContext(
  questions: PersonalizedMockQuestion[],
  context: MockPreparationContext,
): PersonalizedMockQuestion[] {
  const company = context.company.trim();
  const hasResume = Boolean(context.resumeContext.trim());
  const projectCount = context.projectLinks
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .length;
  const jd = context.jobDescription.toLowerCase();
  const matchedSignals = jobDescriptionSignals
    .filter((signal) => signal.words.some((word) => jd.includes(word)))
    .map((signal) => signal.label)
    .slice(0, 3);
  const contextNotes = [
    company
      ? `This is general preparation for ${company}, not a claim about its actual interview questions.`
      : "",
    hasResume ? "Choose an example from the resume context you saved." : "",
    projectCount
      ? `Use one of your ${projectCount} saved project link${projectCount === 1 ? "" : "s"} as context; links are not opened or shared.`
      : "",
    matchedSignals.length
      ? `Your saved job description mentions ${matchedSignals.join(", ")}; connect your reasoning to those needs where relevant.`
      : "",
  ].filter(Boolean);
  if (!contextNotes.length) return questions;

  const reason = [
    company ? `Company note: ${company}` : "",
    hasResume ? "resume context" : "",
    projectCount ? `${projectCount} project link${projectCount === 1 ? "" : "s"}` : "",
    matchedSignals.length ? `job-description themes: ${matchedSignals.join(", ")}` : "",
  ].filter(Boolean).join(" · ");

  return questions.map((question) => ({
    ...question,
    prompt: `${question.prompt} ${contextNotes.join(" ")}`,
    reason: `${question.reason} Context used locally: ${reason}.`,
  }));
}
