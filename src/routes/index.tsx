import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { z } from "zod";

import { CategoryList, levelLabel } from "@/components/genrank/CategoryList";
import { AiWinnersCard, QuizCard } from "@/components/genrank/Insights";
import {
  ERROR_TEXT,
  MatrixCard,
  Notice,
  RankingsCard,
  SourceLink,
} from "@/components/genrank/Panels";
import { FEATURED_CATEGORY_KEYS } from "@/lib/genrank";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { categoriesQuery } from "@/lib/genrank.queries";

const searchSchema = z.object({
  c: z.string().optional().catch(undefined),
  q: z.string().optional().catch(undefined),
  lv: z.string().optional().catch(undefined),
  pick: z.string().optional().catch(undefined),
});

const TITLE = "AI 6인 표심 — GenRank";
const DESCRIPTION =
  "ChatGPT를 비롯한 여섯 AI가 어떤 브랜드를 먼저 추천하는지, 622개 카테고리의 순위와 AI별 언급률을 한눈에 확인하세요.";

export const Route = createFileRoute("/")({
  validateSearch: searchSchema,
  loader: ({ context }) => context.queryClient.ensureQueryData(categoriesQuery),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: IndexError,
  notFoundComponent: () => (
    <Shell>
      <Notice message="페이지를 찾을 수 없어요." />
    </Shell>
  ),
});

function IndexError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <Shell>
      <Notice
        message={ERROR_TEXT.upstream}
        onRetry={() => {
          void router.invalidate();
          reset();
        }}
      />
    </Shell>
  );
}

function Shell({
  children,
  sourceKey = null,
}: {
  children: React.ReactNode;
  sourceKey?: string | null;
}) {
  return (
    <div className="min-h-screen bg-background" style={{ backgroundImage: "var(--gradient-glow)" }}>
      <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
        <header className="mb-6 sm:mb-8">
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <span className="size-1.5 rounded-full bg-primary" />
            GenRank
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">
            AI <span className="text-primary">6인</span> 표심
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
            여섯 AI에게 같은 질문을 던졌습니다. 어떤 브랜드가 가장 많은 표를 얻었을까요?
          </p>
          <div className="mt-4">
            <SourceLink categoryKey={sourceKey} />
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xl font-bold tabular-nums sm:text-2xl">{value}</p>
    </div>
  );
}

function Index() {
  const { data: result } = useSuspenseQuery(categoriesQuery);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);

  const categories = useMemo(() => result.data ?? [], [result.data]);
  const query = search.q ?? "";
  const level = search.lv ?? null;

  const levels = useMemo(
    () =>
      [...new Set(categories.map((c) => c.level).filter((l) => l !== ""))].sort((a, b) =>
        a.localeCompare(b, "ko", { numeric: true }),
      ),
    [categories],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return categories.filter(
      (c) =>
        (level === null || c.level === level) &&
        (needle === "" ||
          c.name.toLowerCase().includes(needle) ||
          c.key.toLowerCase().includes(needle) ||
          c.leaders.some((l) => l.toLowerCase().includes(needle))),
    );
  }, [categories, query, level]);

  const selected = categories.find((c) => c.key === search.c) ?? categories[0] ?? null;

  const levelCounts = useMemo(
    () =>
      levels.map((lv) => ({ level: lv, count: categories.filter((c) => c.level === lv).length })),
    [levels, categories],
  );

  const featured = useMemo(
    () =>
      FEATURED_CATEGORY_KEYS.flatMap((key) => {
        const found = categories.find((c) => c.key === key);
        return found ? [found] : [];
      }),
    [categories],
  );

  if (result.error) {
    return (
      <Shell>
        <Notice message={ERROR_TEXT[result.error]} onRetry={() => void router.invalidate()} />
      </Shell>
    );
  }

  const listProps = {
    categories: filtered,
    total: categories.length,
    levels,
    selectedKey: selected?.key ?? null,
    query,
    level,
    onQueryChange: (q: string) =>
      void navigate({
        to: ".",
        search: (prev) => ({ ...prev, q: q === "" ? undefined : q }),
        replace: true,
      }),
    onLevelChange: (lv: string | null) =>
      void navigate({
        to: ".",
        search: (prev) => ({ ...prev, lv: lv ?? undefined }),
        replace: true,
      }),
  };

  return (
    <Shell sourceKey={selected?.key ?? null}>
      {featured.length > 0 && (
        <nav aria-label="추천 카테고리" className="mb-6">
          <p className="mb-2 text-xs font-semibold text-amber">추천 카테고리</p>
          <ul className="flex flex-wrap gap-2">
            {featured.map((c) => {
              const active = c.key === selected?.key;
              return (
                <li key={c.key}>
                  <Link
                    to="/"
                    search={(prev) => ({ ...prev, c: c.key, pick: undefined })}
                    resetScroll={false}
                    aria-current={active ? "true" : undefined}
                    className={
                      active
                        ? "inline-block rounded-full border border-primary bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                        : "inline-block rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition-colors outline-hidden hover:border-primary/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                    }
                  >
                    {c.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <Stat label="전체 카테고리" value={categories.length.toLocaleString("ko-KR")} />
        {levelCounts.slice(0, 3).map((l) => (
          <Stat key={l.level} label={levelLabel(l.level)} value={l.count.toLocaleString("ko-KR")} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-6">
        <aside className="hidden lg:block">
          <div className="sticky top-6 flex max-h-[calc(100vh-3rem)] flex-col rounded-3xl border border-border bg-card p-4 shadow-card">
            <h2 className="mb-3 text-sm font-bold">카테고리</h2>
            <CategoryList {...listProps} />
          </div>
        </aside>

        <main className="min-w-0 space-y-4 lg:space-y-6">
          {selected ? (
            <>
              <div className="rounded-3xl border border-border bg-card p-4 shadow-card sm:p-6">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">
                      선택한 카테고리{selected.level !== "" && ` · ${levelLabel(selected.level)}`}
                    </p>
                    <p className="mt-1 truncate text-2xl font-extrabold tracking-tight sm:text-3xl">
                      {selected.name}
                    </p>
                  </div>
                  <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                    <SheetTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 lg:hidden"
                      >
                        변경 <ChevronDown className="size-4" />
                      </button>
                    </SheetTrigger>
                    <SheetContent
                      side="bottom"
                      className="flex h-[85dvh] flex-col rounded-t-3xl border-border bg-card p-4"
                    >
                      <SheetHeader className="p-0 text-left">
                        <SheetTitle>카테고리 선택</SheetTitle>
                      </SheetHeader>
                      <CategoryList {...listProps} onSelect={() => setSheetOpen(false)} />
                    </SheetContent>
                  </Sheet>
                </div>
                <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  <div className="flex gap-2">
                    <dt className="text-muted-foreground">질문</dt>
                    <dd className="font-semibold tabular-nums">
                      {selected.questions.toLocaleString("ko-KR")}개
                    </dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="text-muted-foreground">브랜드</dt>
                    <dd className="font-semibold tabular-nums">
                      {selected.brands.toLocaleString("ko-KR")}개
                    </dd>
                  </div>
                  {selected.leaders[0] && (
                    <div className="flex min-w-0 gap-2">
                      <dt className="text-muted-foreground">선두</dt>
                      <dd className="truncate font-semibold text-amber">{selected.leaders[0]}</dd>
                    </div>
                  )}
                </dl>
              </div>

              <QuizCard
                categoryKey={selected.key}
                pick={search.pick ?? null}
                onPick={(slug) =>
                  void navigate({
                    to: ".",
                    search: (prev) => ({ ...prev, pick: slug ?? undefined }),
                    replace: true,
                    resetScroll: false,
                  })
                }
              />
              <AiWinnersCard categoryKey={selected.key} />
              <RankingsCard categoryKey={selected.key} />
              <MatrixCard categoryKey={selected.key} />
            </>
          ) : (
            <Notice message="표시할 카테고리가 없어요." />
          )}
        </main>
      </div>
    </Shell>
  );
}
