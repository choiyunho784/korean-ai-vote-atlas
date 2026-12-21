import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ExternalLink, Minus, RefreshCw, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import {
  mentionRate,
  rankChange,
  sourceUrl,
  type GenrankError,
  type Matrix,
  type RankingRow,
} from "@/lib/genrank";
import { matrixQuery, rankingsQuery } from "@/lib/genrank.queries";
import { cn } from "@/lib/utils";

export const ERROR_TEXT: Record<GenrankError, string> = {
  missing_key:
    "GenRank API 키가 아직 등록되지 않았어요. GENRANK_API_KEY를 등록하면 데이터가 표시됩니다.",
  unauthorized: "GenRank API 키가 올바르지 않아요. 키를 다시 확인해 주세요.",
  not_found: "이 카테고리의 데이터를 찾을 수 없어요.",
  rate_limited: "지금 요청이 많아 잠시 쉬고 있어요. 1분쯤 뒤에 다시 시도해 주세요.",
  upstream: "GenRank에서 데이터를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
};

export function SourceLink({ categoryKey }: { categoryKey: string | null }) {
  return (
    <a
      href={sourceUrl(categoryKey)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary transition-colors outline-hidden hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring"
    >
      출처: GenRank.com
      <ExternalLink className="size-3.5" aria-hidden="true" />
    </a>
  );
}

export function Card({
  title,
  description,
  aside,
  sourceKey,
  children,
}: {
  title: string;
  description?: string;
  aside?: ReactNode;
  sourceKey?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-border bg-card p-4 shadow-card sm:p-6">
      <header className="mb-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight">{title}</h2>
            {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          </div>
          {aside && <div className="shrink-0">{aside}</div>}
        </div>
        {sourceKey !== undefined && (
          <div className="mt-3">
            <SourceLink categoryKey={sourceKey} />
          </div>
        )}
      </header>
      {children}
    </section>
  );
}

export function Notice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="status"
      className="flex flex-col items-start gap-3 rounded-2xl border border-amber/30 bg-amber/10 p-4 text-sm text-foreground"
    >
      <p>{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-full bg-amber px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          <RefreshCw className="size-3.5" /> 다시 시도
        </button>
      )}
    </div>
  );
}

export function Rows({ count }: { count: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="불러오는 중">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-12 rounded-xl" />
      ))}
    </div>
  );
}

export function formatWeek(weekStart: string | null): string | null {
  if (!weekStart) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(weekStart);
  if (!m) return weekStart;
  return `${m[1]}.${m[2]}.${m[3]} 주간`;
}

export function RankingsCard({ categoryKey }: { categoryKey: string }) {
  const q = useQuery(rankingsQuery(categoryKey));
  const week = formatWeek(q.data?.data?.weekStart ?? null);

  return (
    <Card
      title="브랜드 순위"
      sourceKey={categoryKey}
      description="여섯 AI의 답변을 종합한 이번 주 점수와 지난주 대비 변동"
      aside={
        week ? (
          <span className="rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground">
            {week}
          </span>
        ) : undefined
      }
    >
      {q.isPending ? (
        <Rows count={8} />
      ) : q.isError ? (
        <Notice message={ERROR_TEXT.upstream} onRetry={() => void q.refetch()} />
      ) : q.data.error ? (
        <Notice message={ERROR_TEXT[q.data.error]} onRetry={() => void q.refetch()} />
      ) : q.data.data.rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">아직 순위 데이터가 없어요.</p>
      ) : (
        <RankingList rows={q.data.data.rows} />
      )}
    </Card>
  );
}

function RankingList({ rows }: { rows: RankingRow[] }) {
  const [showAll, setShowAll] = useState(false);
  const max = Math.max(...rows.map((r) => r.score ?? 0), 0);
  const visible = showAll ? rows : rows.slice(0, TOP_N);
  return (
    <>
      <ol className="space-y-1.5">
        {visible.map((r) => {
          const pct = max > 0 && r.score !== null ? Math.max(2, (r.score / max) * 100) : 0;
          return (
            <li
              key={r.slug}
              className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-secondary/40 px-3 py-2.5"
            >
              <span
                className={cn(
                  "grid size-9 place-items-center rounded-lg text-sm font-bold tabular-nums",
                  r.rank <= 3 ? "bg-amber/15 text-amber" : "bg-secondary text-muted-foreground",
                )}
              >
                {r.rank}
              </span>
              <div className="min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-semibold">{r.name}</span>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-primary">
                    {r.score === null ? "–" : formatScore(r.score)}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-linear-to-r from-primary/60 to-primary"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
              <Change rank={r.rank} previousRank={r.previousRank} />
            </li>
          );
        })}
      </ol>
      {rows.length > TOP_N && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
          className="mt-3 w-full rounded-xl border border-border bg-secondary/40 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          {showAll ? "접기" : `전체 ${rows.length}위까지 보기`}
        </button>
      )}
    </>
  );
}

const TOP_N = 10;

function formatScore(score: number): string {
  return score.toLocaleString("ko-KR", { maximumFractionDigits: 1 });
}

function Change({ rank, previousRank }: { rank: number; previousRank: number | null }) {
  const change = rankChange(rank, previousRank);
  const base =
    "inline-flex w-14 shrink-0 items-center justify-center gap-0.5 rounded-full px-2 py-1 text-xs font-bold tabular-nums";
  if (change.kind === "up")
    return (
      <span className={cn(base, "bg-primary/15 text-primary")} aria-label={`${change.by}계단 상승`}>
        <ArrowUp className="size-3" />
        {change.by}
      </span>
    );
  if (change.kind === "down")
    return (
      <span className={cn(base, "bg-coral/15 text-coral")} aria-label={`${change.by}계단 하락`}>
        <ArrowDown className="size-3" />
        {change.by}
      </span>
    );
  if (change.kind === "new")
    return (
      <span className={cn(base, "bg-amber/15 text-amber")} aria-label="신규 진입">
        <Sparkles className="size-3" />
        NEW
      </span>
    );
  return (
    <span className={cn(base, "text-muted-foreground")} aria-label="변동 없음">
      <Minus className="size-3" />
    </span>
  );
}

export function MatrixCard({ categoryKey }: { categoryKey: string }) {
  const q = useQuery(matrixQuery(categoryKey));
  return (
    <Card
      title="AI별 표심"
      sourceKey={categoryKey}
      description="각 AI에게 물었을 때 브랜드가 언급된 비율 (언급 수 / 질문 수) · 상위 10개"
    >
      {q.isPending ? (
        <Rows count={6} />
      ) : q.isError ? (
        <Notice message={ERROR_TEXT.upstream} onRetry={() => void q.refetch()} />
      ) : q.data.error ? (
        <Notice message={ERROR_TEXT[q.data.error]} onRetry={() => void q.refetch()} />
      ) : q.data.data.rows.length === 0 || q.data.data.surfaces.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">아직 표심 데이터가 없어요.</p>
      ) : (
        <MatrixTable matrix={q.data.data} />
      )}
    </Card>
  );
}

function formatWeight(weight: number | null): string | null {
  if (weight === null) return null;
  const pct = weight <= 1 ? weight * 100 : weight;
  return `가중치 ${pct.toLocaleString("ko-KR", { maximumFractionDigits: 0 })}%`;
}

function MatrixTable({ matrix }: { matrix: Matrix }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
      <table className="w-full min-w-[40rem] border-separate border-spacing-1 text-sm">
        <thead>
          <tr>
            <th
              scope="col"
              className="sticky left-0 z-10 bg-card pr-2 text-left text-xs font-medium text-muted-foreground"
            >
              브랜드
            </th>
            {matrix.surfaces.map((s) => (
              <th key={s.modelId} scope="col" className="px-1 pb-1 text-center align-bottom">
                <span className="block text-xs font-semibold text-foreground">{s.name}</span>
                {formatWeight(s.weight) && (
                  <span className="block text-[10px] font-normal text-muted-foreground">
                    {formatWeight(s.weight)}
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.rows.map((row) => (
            <tr key={row.slug}>
              <th
                scope="row"
                className="sticky left-0 z-10 max-w-36 bg-card pr-2 text-left font-semibold"
              >
                <span className="flex items-center gap-2">
                  <span className="w-5 shrink-0 text-xs tabular-nums text-amber">{row.rank}</span>
                  <span className="truncate">{row.name}</span>
                </span>
              </th>
              {matrix.surfaces.map((s) => {
                const cell = row.cells[s.modelId];
                const rate = mentionRate(cell);
                return (
                  <td
                    key={s.modelId}
                    className="rounded-lg px-1 py-2 text-center tabular-nums"
                    style={{
                      backgroundColor:
                        rate === null
                          ? "var(--secondary)"
                          : `color-mix(in oklab, var(--primary) ${Math.round(8 + rate * 62)}%, var(--secondary))`,
                    }}
                  >
                    {rate === null || !cell ? (
                      <span className="text-muted-foreground">–</span>
                    ) : (
                      <>
                        <span
                          className={cn(
                            "block text-sm font-bold",
                            rate > 0.55 ? "text-primary-foreground" : "text-foreground",
                          )}
                        >
                          {Math.round(rate * 100)}%
                        </span>
                        <span
                          className={cn(
                            "block text-[10px]",
                            rate > 0.55 ? "text-primary-foreground/80" : "text-muted-foreground",
                          )}
                        >
                          {cell.mentions}/{cell.trials}
                        </span>
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
