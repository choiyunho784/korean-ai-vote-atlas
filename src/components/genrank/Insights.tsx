import { useQuery } from "@tanstack/react-query";

import { quizResult, surfaceWinners, type Matrix, type Rankings } from "@/lib/genrank";
import { matrixQuery, rankingsQuery } from "@/lib/genrank.queries";
import { cn } from "@/lib/utils";

import { Card, ERROR_TEXT, Notice, Rows } from "./Panels";

function Empty({ children }: { children: string }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>;
}

export function AiWinnersCard({ categoryKey }: { categoryKey: string }) {
  const q = useQuery(matrixQuery(categoryKey));
  return (
    <Card
      title="AI별 1위"
      description="각 AI가 가장 많이 언급한 브랜드. 종합 1위와 다르면 ‘이견’으로 표시합니다."
      sourceKey={categoryKey}
    >
      {q.isPending ? (
        <Rows count={3} />
      ) : q.isError ? (
        <Notice message={ERROR_TEXT.upstream} onRetry={() => void q.refetch()} />
      ) : q.data.error ? (
        <Notice message={ERROR_TEXT[q.data.error]} onRetry={() => void q.refetch()} />
      ) : q.data.data.rows.length === 0 || q.data.data.surfaces.length === 0 ? (
        <Empty>아직 AI별 데이터가 없어요.</Empty>
      ) : (
        <WinnerGrid matrix={q.data.data} />
      )}
    </Card>
  );
}

function WinnerGrid({ matrix }: { matrix: Matrix }) {
  return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {surfaceWinners(matrix).map((w) => (
        <li
          key={w.surface.modelId}
          data-testid="ai-winner"
          className={cn(
            "rounded-2xl border p-4",
            w.dissent ? "border-coral/40 bg-coral/10" : "border-border bg-secondary/40",
          )}
        >
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <p className="truncate text-xs font-medium text-muted-foreground">{w.surface.name}</p>
            {w.dissent && (
              <span className="shrink-0 rounded-full bg-coral px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                이견
              </span>
            )}
          </div>
          {w.winner ? (
            <>
              <p className="mt-2 truncate text-lg font-bold">{w.winner.name}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                <span className="font-bold tabular-nums text-amber">{w.mentions}회</span> 언급 ·
                종합 {w.winner.rank}위
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">언급 없음</p>
          )}
        </li>
      ))}
    </ul>
  );
}

export function QuizCard({
  categoryKey,
  pick,
  onPick,
}: {
  categoryKey: string;
  pick: string | null;
  onPick: (slug: string | null) => void;
}) {
  const q = useQuery(matrixQuery(categoryKey));
  const rankings = useQuery(rankingsQuery(categoryKey));
  return (
    <Card
      title="내 1등은 몇 위?"
      description="마음속 1등을 골라 보세요. 여섯 AI의 종합 결과를 바로 알려드려요."
      sourceKey={categoryKey}
    >
      {q.isPending ? (
        <Rows count={2} />
      ) : q.isError ? (
        <Notice message={ERROR_TEXT.upstream} onRetry={() => void q.refetch()} />
      ) : q.data.error ? (
        <Notice message={ERROR_TEXT[q.data.error]} onRetry={() => void q.refetch()} />
      ) : q.data.data.rows.length === 0 ? (
        <Empty>이 카테고리는 아직 퀴즈를 낼 데이터가 없어요.</Empty>
      ) : (
        <Quiz
          matrix={q.data.data}
          rankings={rankings.data?.data ?? null}
          pick={pick}
          onPick={onPick}
        />
      )}
    </Card>
  );
}

function Quiz({
  matrix,
  rankings,
  pick,
  onPick,
}: {
  matrix: Matrix;
  rankings: Rankings | null;
  pick: string | null;
  onPick: (slug: string | null) => void;
}) {
  const result = pick === null ? null : quizResult(pick, matrix, rankings);
  // Alphabetical, so the button order doesn't give the ranking away.
  const options = [...matrix.rows].sort((a, b) => a.name.localeCompare(b.name, "ko"));
  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="브랜드 선택">
        {options.map((row) => {
          const active = row.slug === pick;
          return (
            <button
              key={row.slug}
              type="button"
              aria-pressed={active}
              onClick={() => onPick(active ? null : row.slug)}
              className={cn(
                "rounded-full border px-4 py-2 text-sm font-semibold transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-amber bg-amber text-primary-foreground"
                  : "border-border bg-secondary/50 text-foreground hover:border-amber/60",
              )}
            >
              {row.name}
            </button>
          );
        })}
      </div>

      {result && (
        <div
          role="status"
          data-testid="quiz-result"
          className="mt-4 rounded-2xl border border-amber/30 bg-amber/10 p-4"
        >
          <p className="text-sm text-muted-foreground">
            <span className="font-bold text-foreground">{result.name}</span>의 종합 순위는
          </p>
          <p className="mt-1 text-4xl font-extrabold tracking-tight text-amber tabular-nums">
            {result.rank}위
          </p>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            <QuizStat
              label="점수"
              value={
                result.score === null
                  ? "–"
                  : result.score.toLocaleString("ko-KR", { maximumFractionDigits: 1 })
              }
            />
            <QuizStat label="총 언급" value={`${result.totalMentions.toLocaleString("ko-KR")}회`} />
            <QuizStat
              label="1위로 꼽은 AI"
              value={`${result.firstPlaceVotes} / ${result.surfaceCount}`}
            />
          </dl>
        </div>
      )}
    </div>
  );
}

function QuizStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-card px-2 py-2.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-base font-bold tabular-nums">{value}</dd>
    </div>
  );
}
