export type Difficulty = "Easy" | "Medium" | "Hard";

export type TestCase = {
  input: Record<string, unknown>;
  expected: unknown;
};

export type Challenge = {
  id: string;
  title: string;
  difficulty: Difficulty;
  topic: string;
  minutes: number;
  description: string;
  prompt: string;
  examples: { input: string; output: string }[];
  constraints: string[];
  hints: string[];
  starterCode: string;
  solution: string;
  tests: TestCase[];
  source?: "curated" | "codeforces";
  officialUrl?: string;
  rating?: number;
  tags?: string[];
};

export type MockRehearsalTopic =
  | "System design"
  | "Behavioral"
  | "Project deep dive"
  | "Communication";

export type RoadmapStep = {
  id: string;
  title: string;
  subtitle: string;
  duration: string;
  topics: string[];
  challengeId?: string;
  mockTopic?: MockRehearsalTopic;
  resource: string;
  resourceLabel: string;
};

export const challenges: Challenge[] = [
  {
    id: "two-sum",
    title: "Two Sum",
    difficulty: "Easy",
    topic: "Arrays",
    minutes: 20,
    description: "Find the pair before you reach the end.",
    prompt:
      "Given an array of integers and a target, return the indices of two different numbers that add up to the target. You may assume exactly one answer exists.",
    examples: [
      { input: "nums = [2, 7, 11, 15], target = 9", output: "[0, 1]" },
      { input: "nums = [3, 2, 4], target = 6", output: "[1, 2]" },
    ],
    constraints: ["2 ≤ nums.length ≤ 10⁴", "Each input has exactly one solution."],
    hints: [
      "A brute-force pair check is a useful first baseline.",
      "Can you remember the number you need while scanning once?",
    ],
    starterCode:
      "function solve(input) {\n  const { nums, target } = input;\n\n  // Return the two indices that add up to target.\n}\n",
    solution:
      "function solve(input) {\n  const { nums, target } = input;\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i += 1) {\n    const complement = target - nums[i];\n    if (seen.has(complement)) return [seen.get(complement), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}",
    tests: [
      { input: { nums: [2, 7, 11, 15], target: 9 }, expected: [0, 1] },
      { input: { nums: [3, 2, 4], target: 6 }, expected: [1, 2] },
      { input: { nums: [3, 3], target: 6 }, expected: [0, 1] },
    ],
  },
  {
    id: "valid-parentheses",
    title: "Valid Parentheses",
    difficulty: "Easy",
    topic: "Stacks",
    minutes: 25,
    description: "Keep every bracket in balance.",
    prompt:
      "Given a string containing only brackets, decide whether every opening bracket is closed by the correct type in the correct order. Return a boolean.",
    examples: [
      { input: 's = "([])"', output: "true" },
      { input: 's = "([)]"', output: "false" },
    ],
    constraints: ["0 ≤ s.length ≤ 10⁴", "s contains only ()[]{}."],
    hints: [
      "The most recent opening bracket is the first one that must close.",
      "A stack can hold openings until their matching close arrives.",
    ],
    starterCode:
      "function solve(input) {\n  const { s } = input;\n\n  // Return true when every bracket is correctly paired.\n}\n",
    solution:
      "function solve(input) {\n  const pairs = { ')': '(', ']': '[', '}': '{' };\n  const stack = [];\n  for (const char of input.s) {\n    if (!pairs[char]) stack.push(char);\n    else if (stack.pop() !== pairs[char]) return false;\n  }\n  return stack.length === 0;\n}",
    tests: [
      { input: { s: "()" }, expected: true },
      { input: { s: "()[]{}" }, expected: true },
      { input: { s: "(]" }, expected: false },
      { input: { s: "([])" }, expected: true },
    ],
  },
  {
    id: "binary-search",
    title: "Binary Search",
    difficulty: "Easy",
    topic: "Searching",
    minutes: 25,
    description: "Make each comparison cut the search in half.",
    prompt:
      "Given a sorted array of distinct integers and a target, return the target's index or -1 when it is absent.",
    examples: [
      { input: "nums = [-1, 0, 3, 5, 9, 12], target = 9", output: "4" },
      { input: "nums = [-1, 0, 3, 5, 9, 12], target = 2", output: "-1" },
    ],
    constraints: ["1 ≤ nums.length ≤ 10⁴", "nums is sorted in ascending order."],
    hints: [
      "Track the inclusive range that could still contain the target.",
      "Move one boundary after comparing with the middle value.",
    ],
    starterCode:
      "function solve(input) {\n  const { nums, target } = input;\n\n  // Return the target index, or -1 when it is absent.\n}\n",
    solution:
      "function solve(input) {\n  const { nums, target } = input;\n  let left = 0;\n  let right = nums.length - 1;\n  while (left <= right) {\n    const mid = Math.floor((left + right) / 2);\n    if (nums[mid] === target) return mid;\n    if (nums[mid] < target) left = mid + 1;\n    else right = mid - 1;\n  }\n  return -1;\n}",
    tests: [
      { input: { nums: [-1, 0, 3, 5, 9, 12], target: 9 }, expected: 4 },
      { input: { nums: [-1, 0, 3, 5, 9, 12], target: 2 }, expected: -1 },
      { input: { nums: [5], target: 5 }, expected: 0 },
    ],
  },
  {
    id: "max-subarray",
    title: "Maximum Subarray",
    difficulty: "Medium",
    topic: "Dynamic programming",
    minutes: 35,
    description: "Choose the strongest contiguous run.",
    prompt:
      "Find the largest possible sum of a non-empty contiguous subarray. Return that sum.",
    examples: [
      { input: "nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4]", output: "6" },
      { input: "nums = [5, 4, -1, 7, 8]", output: "23" },
    ],
    constraints: ["1 ≤ nums.length ≤ 10⁵", "-10⁴ ≤ nums[i] ≤ 10⁴"],
    hints: [
      "At each value, decide whether to extend the current run or start a new one.",
      "Keep a running best so far as you scan.",
    ],
    starterCode:
      "function solve(input) {\n  const { nums } = input;\n\n  // Return the maximum sum of a contiguous subarray.\n}\n",
    solution:
      "function solve(input) {\n  let current = input.nums[0];\n  let best = current;\n  for (let i = 1; i < input.nums.length; i += 1) {\n    current = Math.max(input.nums[i], current + input.nums[i]);\n    best = Math.max(best, current);\n  }\n  return best;\n}",
    tests: [
      { input: { nums: [-2, 1, -3, 4, -1, 2, 1, -5, 4] }, expected: 6 },
      { input: { nums: [5, 4, -1, 7, 8] }, expected: 23 },
      { input: { nums: [-3, -2, -5] }, expected: -2 },
    ],
  },
];

export const roadmap: RoadmapStep[] = [
  {
    id: "arrays",
    title: "Arrays & hash maps",
    subtitle: "Build a reliable first-pass pattern",
    duration: "3 sessions",
    topics: ["Frequency maps", "Two pointers", "Prefix sums"],
    challengeId: "two-sum",
    resource:
      "https://www.freecodecamp.org/news/learn-to-code-book/",
    resourceLabel: "FreeCodeCamp · free guide",
  },
  {
    id: "stacks",
    title: "Stacks & queues",
    subtitle: "Recognize order and matching problems",
    duration: "2 sessions",
    topics: ["Bracket matching", "Monotonic stacks", "Queue basics"],
    challengeId: "valid-parentheses",
    resource: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array",
    resourceLabel: "MDN · JavaScript arrays",
  },
  {
    id: "search",
    title: "Search & sorting",
    subtitle: "Make each comparison do more work",
    duration: "3 sessions",
    topics: ["Binary search", "Sort trade-offs", "Boundary cases"],
    challengeId: "binary-search",
    resource: "https://visualgo.net/en",
    resourceLabel: "VisuAlgo · visual reference",
  },
  {
    id: "dynamic-programming",
    title: "Dynamic programming",
    subtitle: "Turn repeated choices into a recurrence",
    duration: "4 sessions",
    topics: ["State definition", "Transitions", "Space reduction"],
    challengeId: "max-subarray",
    resource: "https://cp-algorithms.com/",
    resourceLabel: "CP-Algorithms · reference",
  },
  {
    id: "system-design",
    title: "System design",
    subtitle: "Move from requirements to a clear technical shape",
    duration: "3 sessions",
    topics: ["Requirements and constraints", "Core components", "Scale and trade-offs"],
    mockTopic: "System design",
    resource: "https://github.com/donnemartin/system-design-primer",
    resourceLabel: "System Design Primer · free guide",
  },
  {
    id: "behavioral",
    title: "Behavioral stories",
    subtitle: "Make your decisions and learning easy to follow",
    duration: "2 sessions",
    topics: ["Situation and stakes", "Your actions", "Outcome and reflection"],
    mockTopic: "Behavioral",
    resource: "https://www.themuse.com/advice/behavioral-interview-questions-answers-examples",
    resourceLabel: "The Muse · interview guide",
  },
  {
    id: "project-deep-dive",
    title: "Project deep dive",
    subtitle: "Show your contribution, not just the finished feature",
    duration: "3 sessions",
    topics: ["Problem and scope", "Your contribution", "Trade-offs and impact"],
    mockTopic: "Project deep dive",
    resource: "https://www.atlassian.com/agile/project-management/project-management-intro",
    resourceLabel: "Atlassian · project guide",
  },
  {
    id: "communication",
    title: "Technical communication",
    subtitle: "Explain a decision so others can act on it",
    duration: "2 sessions",
    topics: ["Audience and context", "Clear trade-offs", "Check understanding"],
    mockTopic: "Communication",
    resource: "https://developers.google.com/tech-writing",
    resourceLabel: "Google · technical writing",
  },
];

export const mockQuestions = [
  {
    id: "project-deep-dive",
    type: "Project deep dive",
    title: "Make the trade-off visible",
    prompt:
      "Tell me about a project decision where you had to balance speed, reliability, and scope. What did you choose, and what changed because of it?",
    followUp:
      "What signal would have made you choose the other option?",
    minutes: 8,
  },
  {
    id: "problem-solving",
    type: "Problem solving",
    title: "Explain your first move",
    prompt:
      "A product search has become noticeably slower as the catalog grows. Talk me through the questions you would ask before changing the implementation.",
    followUp:
      "How would you tell whether the bottleneck is the query, the index, or the client?",
    minutes: 8,
  },
  {
    id: "behavioral",
    type: "Behavioral",
    title: "Turn a setback into a signal",
    prompt:
      "Tell me about a piece of feedback that changed how you work with a team. What did you do differently afterward?",
    followUp:
      "How did you know the new approach was working?",
    minutes: 8,
  },
];

export const curatedResources = [
  {
    title: "How to prepare for a technical interview",
    description:
      "A practical, community-written guide to structuring your preparation.",
    url: "https://dev.to/t/technicalinterview",
    readingTime: "Community collection",
    tag: "Interview prep",
  },
  {
    title: "JavaScript data structures",
    description:
      "Review the built-in tools behind arrays, maps, and sets.",
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Data_structures",
    readingTime: "MDN reference",
    tag: "Reference",
  },
  {
    title: "A visual introduction to algorithms",
    description:
      "Explore common structures and algorithms through interactive diagrams.",
    url: "https://visualgo.net/en",
    readingTime: "Interactive guide",
    tag: "Visual learning",
  },
];
