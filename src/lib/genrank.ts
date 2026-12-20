import { z } from "zod";

// Only these GenRank API v2 paths may be proxied.
export const GENRANK_PATH_RE = /^\/categories(?:\/[A-Za-z0-9_.~%-]+\/(?:rankings|matrix))?$/;

export function isAllowedGenrankPath(path: string): boolean {
  return path.length <= 200 && GENRANK_PATH_RE.test(path);
}

export const genrankInputSchema = z.object({
  path: z.string().refine(isAllowedGenrankPath, "허용되지 않은 경로입니다."),
  language: z
    .string()
    .regex(/^[a-z]{2}(-[A-Za-z]{2})?$/)
    .optional(),
  limit: z.number().int().min(1).max(50).optional(),
});
export type GenrankInput = z.infer<typeof genrankInputSchema>;

export type GenrankError =
  "missing_key" | "unauthorized" | "not_found" | "rate_limited" | "upstream";
export type GenrankResponse = { ok: true; body: string } | { ok: false; error: GenrankError };

export type Category = {
  key: string;
  name: string;
  level: string;
  questions: number;
  brands: number;
  leaders: string[];
};
export type RankingRow = {
  rank: number;
  name: string;
  score: number | null;
  previousRank: number | null;
};
export type Rankings = { weekStart: string | null; rows: RankingRow[] };
export type Surface = { modelId: string; name: string; weight: number | null };
export type MatrixCell = { trials: number; mentions: number };
export type MatrixRow = { rank: number; name: string; cells: Record<string, MatrixCell> };
export type Matrix = { surfaces: Surface[]; rows: MatrixRow[] };

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const rec = (v: unknown): Rec => (isRec(v) ? v : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string =>
  typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
const num = (v: unknown): number | null => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

export function parseCategories(json: unknown): Category[] {
  return arr(rec(json)["categories"])
    .map((item) => {
      const c = rec(item);
      const key = str(c["key"]);
      return {
        key,
        name: str(c["name_ko"]) || str(c["name"]) || key,
        level: str(c["level"]),
        questions: num(c["questions"]) ?? 0,
        brands: num(c["brands"]) ?? 0,
        leaders: arr(c["leaders"])
          .map((l) => str(rec(l)["name"]))
          .filter((n) => n !== ""),
      };
    })
    .filter((c) => c.key !== "");
}

export function parseRankings(json: unknown): Rankings {
  const root = rec(json);
  const weekStart = str(rec(root["meta"])["week_start"]);
  return {
    weekStart: weekStart === "" ? null : weekStart,
    rows: arr(root["rankings"]).map((item, i) => {
      const r = rec(item);
      return {
        rank: num(r["rank"]) ?? i + 1,
        name: str(r["name"]),
        score: num(r["score"]),
        previousRank: num(r["previous_rank"]),
      };
    }),
  };
}

export function parseMatrix(json: unknown): Matrix {
  const root = rec(json);
  return {
    surfaces: arr(root["surfaces"])
      .map((item) => {
        const s = rec(item);
        const modelId = str(s["model_id"]);
        return { modelId, name: str(s["name"]) || modelId, weight: num(s["weight"]) };
      })
      .filter((s) => s.modelId !== ""),
    rows: arr(root["rows"]).map((item, i) => {
      const r = rec(item);
      const cells: Record<string, MatrixCell> = {};
      for (const cell of arr(r["cells"])) {
        const c = rec(cell);
        const id = str(c["model_id"]);
        if (id !== "")
          cells[id] = { trials: num(c["trials"]) ?? 0, mentions: num(c["mentions"]) ?? 0 };
      }
      return { rank: num(r["rank"]) ?? i + 1, name: str(r["name"]), cells };
    }),
  };
}

export type RankChange =
  { kind: "new" } | { kind: "same" } | { kind: "up"; by: number } | { kind: "down"; by: number };

// A smaller rank number is better: 5위 → 2위 is "up by 3".
export function rankChange(rank: number, previousRank: number | null): RankChange {
  if (previousRank === null) return { kind: "new" };
  const diff = previousRank - rank;
  if (diff > 0) return { kind: "up", by: diff };
  if (diff < 0) return { kind: "down", by: -diff };
  return { kind: "same" };
}

// Share of trials in which the brand was mentioned, 0–1.
export function mentionRate(cell: MatrixCell | undefined): number | null {
  if (!cell || cell.trials <= 0) return null;
  return Math.min(1, Math.max(0, cell.mentions / cell.trials));
}
