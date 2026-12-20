import type { GenrankInput, GenrankResponse } from "./genrank";

const BASE = "https://www.genrank.com/api/v2";
const TTL_MS = 5 * 60 * 1000;
const MAX_ENTRIES = 300;
const cache = new Map<string, { at: number; body: string }>();

export async function genrankProxy(
  input: GenrankInput,
  apiKey: string | undefined,
): Promise<GenrankResponse> {
  if (!apiKey) return { ok: false, error: "missing_key" };

  const url = new URL(BASE + input.path);
  if (input.language) url.searchParams.set("language", input.language);
  if (input.limit !== undefined) url.searchParams.set("limit", String(input.limit));
  const cacheKey = url.toString();

  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < TTL_MS) return { ok: true, body: hit.body };

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    });
  } catch (err) {
    console.error("GenRank request failed", input.path, err);
    return { ok: false, error: "upstream" };
  }
  if (!res.ok) {
    console.error("GenRank responded with", res.status, input.path);
    if (res.status === 401 || res.status === 403) return { ok: false, error: "unauthorized" };
    if (res.status === 404) return { ok: false, error: "not_found" };
    return { ok: false, error: "upstream" };
  }

  const body = await res.text();
  try {
    JSON.parse(body);
  } catch {
    console.error("GenRank returned non-JSON", input.path);
    return { ok: false, error: "upstream" };
  }

  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(cacheKey, { at: Date.now(), body });
  return { ok: true, body };
}
