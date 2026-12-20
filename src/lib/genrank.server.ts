import { supabaseAdmin } from "@/integrations/supabase/client.server";

import type { GenrankInput, GenrankResponse } from "./genrank";

const BASE = "https://www.genrank.com/api/v2";
export const GENRANK_TTL_MS = 5 * 60 * 1000;

export function isFresh(fetchedAt: string, now: number): boolean {
  const at = Date.parse(fetchedAt);
  return Number.isFinite(at) && now - at < GENRANK_TTL_MS;
}

// GenRank allows only a few requests per minute, so answers are kept for 5 minutes in the
// database and shared by every visitor. An older answer is served when GenRank refuses.
export async function genrankProxy(
  input: GenrankInput,
  apiKey: string | undefined,
): Promise<GenrankResponse> {
  if (!apiKey) return { ok: false, error: "missing_key" };

  const url = new URL(BASE + input.path);
  if (input.language) url.searchParams.set("language", input.language);
  if (input.limit !== undefined) url.searchParams.set("limit", String(input.limit));
  const cacheKey = url.pathname + url.search;

  let stale: string | null = null;
  const cached = await supabaseAdmin
    .from("genrank_cache")
    .select("body, fetched_at")
    .eq("cache_key", cacheKey)
    .maybeSingle();
  if (cached.error) {
    console.error("GenRank cache read failed", cached.error.message);
  } else if (cached.data) {
    if (isFresh(cached.data.fetched_at, Date.now())) return { ok: true, body: cached.data.body };
    stale = cached.data.body;
  }

  const fallback = (error: Exclude<GenrankResponse, { ok: true }>["error"]): GenrankResponse =>
    stale !== null ? { ok: true, body: stale } : { ok: false, error };

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    });
  } catch (err) {
    console.error("GenRank request failed", input.path, err);
    return fallback("upstream");
  }
  if (!res.ok) {
    console.error("GenRank responded with", res.status, input.path);
    if (res.status === 401 || res.status === 403) return { ok: false, error: "unauthorized" };
    if (res.status === 404) return { ok: false, error: "not_found" };
    if (res.status === 429) return fallback("rate_limited");
    return fallback("upstream");
  }

  const body = await res.text();
  try {
    JSON.parse(body);
  } catch {
    console.error("GenRank returned non-JSON", input.path);
    return fallback("upstream");
  }

  const saved = await supabaseAdmin
    .from("genrank_cache")
    .upsert({ cache_key: cacheKey, body, fetched_at: new Date().toISOString() });
  if (saved.error) console.error("GenRank cache write failed", saved.error.message);
  return { ok: true, body };
}
