import { curatedResources } from "../data/learning";

export type LearningResource = {
  title: string;
  description: string;
  url: string;
  readingTime: string;
  tag: string;
};

type DevToArticle = {
  title?: unknown;
  description?: unknown;
  url?: unknown;
  reading_time_minutes?: unknown;
  tag_list?: unknown;
};

export async function fetchCommunityResources(
  signal: AbortSignal,
): Promise<LearningResource[]> {
  const response = await fetch(
    "https://dev.to/api/articles?tag=interview&per_page=4",
    {
      headers: { Accept: "application/json" },
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(`The public reading list returned ${response.status}.`);
  }

  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error("The public reading list returned an unexpected response.");
  }

  const resources = payload
    .map((article): LearningResource | null => {
      if (typeof article !== "object" || article === null) return null;
      const item = article as DevToArticle;
      if (
        typeof item.title !== "string" ||
        typeof item.url !== "string" ||
        typeof item.description !== "string"
      ) {
        return null;
      }

      let url: URL;
      try {
        url = new URL(item.url);
      } catch {
        return null;
      }

      if (url.protocol !== "https:" || url.hostname !== "dev.to") return null;

      const minutes =
        typeof item.reading_time_minutes === "number"
          ? `${item.reading_time_minutes} min read`
          : "Community article";
      const tags = Array.isArray(item.tag_list)
        ? item.tag_list.filter((tag): tag is string => typeof tag === "string")
        : [];

      return {
        title: item.title,
        description: item.description,
        url: url.toString(),
        readingTime: minutes,
        tag: tags[0] ?? "Interview prep",
      };
    })
    .filter((resource): resource is LearningResource => resource !== null);

  if (resources.length === 0) {
    throw new Error("The public reading list did not contain usable articles.");
  }

  return resources;
}

export function getCuratedResources(): LearningResource[] {
  return curatedResources;
}
