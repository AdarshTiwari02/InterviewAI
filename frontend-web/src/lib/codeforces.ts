import {
  challenges as curatedChallenges,
  type Challenge,
  type Difficulty,
} from "../data/learning";

const apiUrl = "https://codeforces.com/api/problemset.problems";
const cacheKey = "interviewai-codeforces-catalog-v1";
const catalogSize = 100;
const requestTimeoutMs = 8000;

function normalizeTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, " ");
}

export type CatalogSource = "live" | "cached" | "curated";

export type CatalogResult = {
  challenges: Challenge[];
  source: CatalogSource;
  message: string;
};

type CodeforcesMetadata = {
  id: string;
  contestId: number;
  index: string;
  title: string;
  rating: number | null;
  tags: string[];
  url: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeProblem(value: unknown): CodeforcesMetadata | null {
  if (!isRecord(value)) return null;
  const { contestId, index, rating, tags } = value;
  const name = typeof value.name === "string" ? value.name : value.title;
  if (
    typeof contestId !== "number" ||
    !Number.isInteger(contestId) ||
    contestId < 1 ||
    typeof index !== "string" ||
    !/^[A-Z]\d{0,2}$/.test(index) ||
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 180 ||
    !Array.isArray(tags) ||
    tags.length === 0 ||
    !tags.every((tag) => typeof tag === "string" && tag.length > 0 && tag.length < 80) ||
    (rating !== undefined &&
      rating !== null &&
      (!Number.isInteger(rating) || (rating as number) < 0))
  ) {
    return null;
  }
  const id = `cf-${contestId}-${index.toLowerCase()}`;
  return {
    id,
    contestId,
    index,
    title: name.trim(),
    rating: typeof rating === "number" ? rating : null,
    tags: [...new Set(tags as string[])],
    url: `https://codeforces.com/problemset/problem/${contestId}/${index}`,
  };
}

function readCache(): CodeforcesMetadata[] {
  try {
    const raw = localStorage.getItem(cacheKey);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const records = parsed.map(normalizeProblem).filter(
      (item): item is CodeforcesMetadata => item !== null,
    );
    const unique = [...new Map(records.map((item) => [item.id, item])).values()];
    const curatedTitles = new Set(curatedChallenges.map((item) => normalizeTitle(item.title)));
    return unique.length === catalogSize &&
      unique.every((item) => !curatedTitles.has(normalizeTitle(item.title)))
      ? unique
      : [];
  } catch {
    return [];
  }
}

function writeCache(problems: CodeforcesMetadata[]): boolean {
  try {
    localStorage.setItem(cacheKey, JSON.stringify(problems));
    return true;
  } catch {
    return false;
  }
}

function chooseCatalog(value: unknown): CodeforcesMetadata[] {
  if (!isRecord(value) || value.status !== "OK" || !isRecord(value.result)) {
    throw new Error("Codeforces returned an unexpected catalog response.");
  }
  const rawProblems = value.result.problems;
  if (!Array.isArray(rawProblems)) {
    throw new Error("Codeforces did not include a problem list.");
  }
  const unique = new Map<string, CodeforcesMetadata>();
  const uniqueTitles = new Set<string>();
  const curatedTitles = new Set(curatedChallenges.map((item) => normalizeTitle(item.title)));
  for (const rawProblem of rawProblems) {
    const problem = normalizeProblem(rawProblem);
    const normalizedTitle = problem ? normalizeTitle(problem.title) : "";
    if (
      problem &&
      normalizedTitle &&
      !unique.has(problem.id) &&
      !uniqueTitles.has(normalizedTitle) &&
      !curatedTitles.has(normalizedTitle)
    ) {
      unique.set(problem.id, problem);
      uniqueTitles.add(normalizedTitle);
    }
  }
  const ranked = [...unique.values()].sort((a, b) => {
    const ratingA = a.rating ?? 10_000;
    const ratingB = b.rating ?? 10_000;
    return ratingA - ratingB || a.contestId - b.contestId || a.index.localeCompare(b.index);
  });
  const selected: CodeforcesMetadata[] = [];
  const addFrom = (items: CodeforcesMetadata[], limit: number) => {
    for (const item of items) {
      if (selected.length >= limit) break;
      selected.push(item);
    }
  };
  addFrom(ranked.filter((problem) => problem.rating !== null && problem.rating < 1200), 34);
  addFrom(
    ranked.filter((problem) => problem.rating !== null && problem.rating >= 1200 && problem.rating < 1800),
    67,
  );
  addFrom(ranked.filter((problem) => problem.rating !== null && problem.rating >= 1800), 100);
  addFrom(ranked, catalogSize);
  if (selected.length < catalogSize) {
    throw new Error("Codeforces returned fewer than 100 usable problems.");
  }
  return selected.slice(0, catalogSize);
}

function problemDifficulty(rating: number | null): Difficulty {
  if (rating === null || rating < 1200) return "Easy";
  if (rating < 1800) return "Medium";
  return "Hard";
}

function readableTag(tag: string): string {
  const labels: Record<string, string> = {
    dp: "Dynamic programming",
    "two pointers": "Two pointers",
    "binary search": "Binary search",
    implementation: "Implementation",
    greedy: "Greedy",
    graphs: "Graphs",
    trees: "Trees",
    math: "Math",
    strings: "Strings",
    "data structures": "Data structures",
    sortings: "Sorting",
    "brute force": "Brute force",
  };
  return labels[tag] ?? tag.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function toChallenge(problem: CodeforcesMetadata): Challenge {
  const tags = problem.tags.slice(0, 5);
  const topic = tags.length ? readableTag(tags[0]) : "Codeforces";
  const ratingText = problem.rating === null ? "" : ` · rating ${problem.rating}`;
  return {
    id: problem.id,
    title: problem.title,
    difficulty: problemDifficulty(problem.rating),
    topic,
    minutes: problem.rating && problem.rating >= 1800 ? 45 : 30,
    description: `Codeforces metadata${ratingText}. The problem statement stays on Codeforces.`,
    prompt: "Open the official statement to read the full problem. This workspace keeps only the problem title, rating, tags, and link.",
    examples: [],
    constraints: [],
    hints: [],
    starterCode: "",
    solution: "",
    tests: [],
    source: "codeforces",
    officialUrl: problem.url,
    rating: problem.rating ?? undefined,
    tags,
  };
}

export async function loadCodeforcesCatalog(
  signal?: AbortSignal,
): Promise<CatalogResult> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  const timeout = window.setTimeout(() => controller.abort(), requestTimeoutMs);

  try {
    const response = await fetch(apiUrl, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
      credentials: "omit",
    });
    if (!response.ok) {
      throw new Error(`Codeforces returned HTTP ${response.status}.`);
    }
    const problems = chooseCatalog(await response.json());
    const saved = writeCache(problems);
    return {
      challenges: problems.map(toChallenge),
      source: "live",
      message: saved
        ? ""
        : "Loaded 100 Codeforces problems, but browser storage is unavailable for offline caching.",
    };
  } catch (error) {
    if (signal?.aborted) throw error;
    const cached = readCache();
    if (cached.length === catalogSize) {
      return {
        challenges: cached.map(toChallenge),
        source: "cached",
        message:
          error instanceof DOMException && error.name === "AbortError"
            ? "Codeforces took too long to respond. Showing your saved 100-problem catalog."
            : "Codeforces is unavailable. Showing your saved 100-problem catalog.",
      };
    }
    return {
      challenges: [],
      source: "curated",
      message:
        error instanceof DOMException && error.name === "AbortError"
          ? "Codeforces took too long to respond. Your curated starter problems are still available."
          : "Codeforces is unavailable. Your curated starter problems are still available.",
    };
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener("abort", onAbort);
  }
}
