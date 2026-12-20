# Korean Ai Vote Atlas

Build a polished Korean-language data web app "AI 6인 표심 — GenRank" that visualizes GenRank.com API v2 data. Order: (1) enable Lovable Cloud, (2) create an Edge Function named `genrank` that proxies GenRank API calls server-side using a secret named GENRANK_API_KEY (never expose the key to the client or repo), (3) build the UI.

Edge function `genrank`: accepts `?path=/categories&language=ko` style params, forwards GET to `https://www.genrank.com/api/v2{path}` with header `Authorization: Bearer ${GENRANK_API_KEY}`, returns JSON, caches 5 minutes. Frontend only calls this function.

Endpoints:
- `/categories?language=ko` → {categories:[{key,name_ko,level,questions,brands,leaders:[{name}]}]} (622 items)
- `/categories/{key}/rankings?language=ko` → {meta:{week_start}, rankings:[{rank,name,score,previous_rank}]}
- `/categories/{key}/matrix?language=ko&limit=10` → {surfaces:[{model_id,name,weight}], rows:[{rank,name,cells:[{model_id,trials,mentions}]}]}

UI: dark navy #0B1120 background, mint #34E5B0 accent, coral #FF5C7A for drops, amber highlights, clean Korean typography, rounded cards, mobile-first responsive.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://korean-ai-vote-atlas.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/58ff0f45-c955-499b-a7d0-abd411d513c5).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
