CREATE TABLE public.genrank_cache (
  cache_key text PRIMARY KEY,
  body text NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.genrank_cache TO service_role;
ALTER TABLE public.genrank_cache ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.genrank_cache IS 'Server-only cache of GenRank API answers. RLS is on with no policies: only the service role reaches it.';