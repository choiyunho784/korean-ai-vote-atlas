import { createServerFn } from "@tanstack/react-start";

import { genrankInputSchema } from "./genrank";
import { genrankProxy } from "./genrank.server";

// Server-side proxy for GenRank API v2. The API key never leaves the server.
export const genrank = createServerFn({ method: "GET" })
  .inputValidator((d) => genrankInputSchema.parse(d))
  .handler(async ({ data }) => genrankProxy(data, process.env["GENRANK_API_KEY"]));
