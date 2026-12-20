import { queryOptions } from "@tanstack/react-query";

import {
  parseCategories,
  parseMatrix,
  parseRankings,
  type GenrankError,
  type GenrankInput,
} from "./genrank";
import { genrank } from "./genrank.functions";

const STALE = 5 * 60 * 1000;
export type Result<T> = { data: T; error: null } | { data: null; error: GenrankError };

async function load<T>(input: GenrankInput, parse: (json: unknown) => T): Promise<Result<T>> {
  const res = await genrank({ data: input });
  if (!res.ok) return { data: null, error: res.error };
  return { data: parse(JSON.parse(res.body)), error: null };
}

export const categoriesQuery = queryOptions({
  queryKey: ["genrank", "categories", "ko"],
  queryFn: () => load({ path: "/categories", language: "ko" }, parseCategories),
  staleTime: STALE,
});

export const rankingsQuery = (key: string) =>
  queryOptions({
    queryKey: ["genrank", "rankings", key, "ko"],
    queryFn: () =>
      load(
        { path: `/categories/${encodeURIComponent(key)}/rankings`, language: "ko" },
        parseRankings,
      ),
    staleTime: STALE,
  });

export const matrixQuery = (key: string) =>
  queryOptions({
    queryKey: ["genrank", "matrix", key, "ko", 10],
    queryFn: () =>
      load(
        { path: `/categories/${encodeURIComponent(key)}/matrix`, language: "ko", limit: 10 },
        parseMatrix,
      ),
    staleTime: STALE,
  });
