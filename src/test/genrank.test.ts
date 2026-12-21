import { describe, expect, it, vi } from "vitest";

import {
  genrankInputSchema,
  isAllowedGenrankPath,
  mentionRate,
  parseCategories,
  parseMatrix,
  parseRankings,
  quizResult,
  rankChange,
  sourceUrl,
  surfaceWinners,
} from "@/lib/genrank";

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
const { isFresh } = await import("@/lib/genrank.server");

describe("GenRank proxy path rules", () => {
  it("allows only the three GenRank endpoints", () => {
    expect(isAllowedGenrankPath("/categories")).toBe(true);
    expect(isAllowedGenrankPath("/categories/coffee-shops/rankings")).toBe(true);
    expect(isAllowedGenrankPath("/categories/coffee-shops/matrix")).toBe(true);
    expect(isAllowedGenrankPath("/users")).toBe(false);
    expect(isAllowedGenrankPath("/categories/../admin/rankings")).toBe(false);
    expect(isAllowedGenrankPath("/categories/a/rankings?x=1")).toBe(false);
    expect(isAllowedGenrankPath("//evil.com/categories")).toBe(false);
  });

  it("rejects bad input", () => {
    expect(genrankInputSchema.safeParse({ path: "/secrets" }).success).toBe(false);
    expect(genrankInputSchema.safeParse({ path: "/categories", limit: 999 }).success).toBe(false);
    expect(genrankInputSchema.safeParse({ path: "/categories", language: "ko" }).success).toBe(
      true,
    );
  });
});

describe("rank change", () => {
  it("treats a smaller rank number as a rise", () => {
    expect(rankChange(2, 5)).toEqual({ kind: "up", by: 3 });
    expect(rankChange(5, 2)).toEqual({ kind: "down", by: 3 });
    expect(rankChange(3, 3)).toEqual({ kind: "same" });
    expect(rankChange(1, null)).toEqual({ kind: "new" });
  });
});

describe("mention rate", () => {
  it("is mentions divided by trials", () => {
    expect(mentionRate({ trials: 10, mentions: 4 })).toBe(0.4);
    expect(mentionRate({ trials: 0, mentions: 0 })).toBeNull();
    expect(mentionRate(undefined)).toBeNull();
  });
});

describe("response parsing", () => {
  it("reads the documented shapes", () => {
    expect(
      parseCategories({
        categories: [
          {
            key: "k",
            name_ko: "커피",
            level: 2,
            questions: 12,
            brands: 30,
            leaders: [{ name: "A" }],
          },
        ],
      }),
    ).toEqual([{ key: "k", name: "커피", level: "2", questions: 12, brands: 30, leaders: ["A"] }]);
    expect(
      parseRankings({
        meta: { week_start: "2026-12-14" },
        rankings: [{ rank: 1, name: "A", score: 88.5, previous_rank: null }],
      }),
    ).toEqual({
      weekStart: "2026-12-14",
      rows: [{ rank: 1, slug: "A", name: "A", score: 88.5, previousRank: null }],
    });
    const m = parseMatrix({
      surfaces: [{ model_id: "gpt", name: "ChatGPT", weight: 0.3 }],
      rows: [{ rank: 1, name: "A", cells: [{ model_id: "gpt", trials: 5, mentions: 3 }] }],
    });
    expect(m.rows[0]?.cells["gpt"]).toEqual({ trials: 5, mentions: 3 });
    expect(parseCategories(null)).toEqual([]);
  });
});

describe("cache freshness", () => {
  it("keeps an answer for 5 minutes", () => {
    const at = "2026-12-20T03:00:00.000Z";
    const t = Date.parse(at);
    expect(isFresh(at, t + 4 * 60 * 1000 + 59_000)).toBe(true);
    expect(isFresh(at, t + 5 * 60 * 1000)).toBe(false);
    expect(isFresh("nonsense", t)).toBe(false);
  });
});

describe("AI별 1위 and the quiz", () => {
  const surfaces = ["x", "y", "z"].map((id) => ({ modelId: id, name: id, weight: null }));
  const row = (rank: number, slug: string, m: [number, number, number]) => ({
    rank,
    slug,
    name: slug,
    cells: {
      x: { trials: 10, mentions: m[0] },
      y: { trials: 10, mentions: m[1] },
      z: { trials: 10, mentions: m[2] },
    },
  });
  const matrix = { surfaces, rows: [row(1, "a", [9, 4, 5]), row(2, "b", [3, 8, 5])] };

  it("picks each AI's most-mentioned brand and flags dissent from the overall #1", () => {
    const w = surfaceWinners(matrix);
    expect(w.map((x) => [x.winner?.slug, x.mentions, x.dissent])).toEqual([
      ["a", 9, false],
      ["b", 8, true],
      ["a", 5, false], // tie goes to the better overall rank
    ]);
  });

  it("reports rank, score, total mentions and first-place votes for a pick", () => {
    const rankings = {
      weekStart: null,
      rows: [{ rank: 2, slug: "b", name: "b", score: 71.25, previousRank: 2 }],
    };
    expect(quizResult("b", matrix, rankings)).toEqual({
      name: "b",
      rank: 2,
      score: 71.25,
      totalMentions: 16,
      firstPlaceVotes: 1,
      surfaceCount: 3,
    });
    expect(quizResult("nope", matrix, rankings)).toBeNull();
  });

  it("links sources to the category's GenRank page", () => {
    expect(sourceUrl("places-cafes")).toBe("https://www.genrank.com/ko-kr/c/places-cafes");
  });
});
