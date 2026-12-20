import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

import { genrankInputSchema } from "./genrank";
import { genrankProxy } from "./genrank.server";

// Server-side proxy for GenRank API v2. The API key never leaves the server.
export const genrank = createServerFn({ method: "GET" })
  .inputValidator((d) => genrankInputSchema.parse(d))
  .handler(async ({ data }) => {
    const result = await genrankProxy(data, process.env["GENRANK_API_KEY"]);
    // Cache successful answers for 5 minutes; the same public data is served to everyone.
    setResponseHeader("Cache-Control", result.ok ? "public, max-age=300" : "no-store");
    return result;
  });
