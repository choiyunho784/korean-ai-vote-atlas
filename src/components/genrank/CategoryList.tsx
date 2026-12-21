import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import type { Category } from "@/lib/genrank";
import { cn } from "@/lib/utils";

type Props = {
  categories: Category[];
  total: number;
  levels: string[];
  selectedKey: string | null;
  query: string;
  level: string | null;
  onQueryChange: (q: string) => void;
  onLevelChange: (level: string | null) => void;
  onSelect?: () => void;
};

export function CategoryList({
  categories,
  total,
  levels,
  selectedKey,
  query,
  level,
  onQueryChange,
  onLevelChange,
  onSelect,
}: Props) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="카테고리·브랜드 검색"
          aria-label="카테고리 검색"
          className="h-11 rounded-xl border-border bg-secondary/60 pl-10"
        />
      </div>

      {levels.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="단계 필터">
          <Chip active={level === null} onClick={() => onLevelChange(null)}>
            전체
          </Chip>
          {levels.map((lv) => (
            <Chip key={lv} active={level === lv} onClick={() => onLevelChange(lv)}>
              {levelLabel(lv)}
            </Chip>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        <span className="font-semibold text-foreground tabular-nums">
          {categories.length.toLocaleString("ko-KR")}
        </span>{" "}
        / {total.toLocaleString("ko-KR")}개 카테고리
      </p>

      <ul className="-mr-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-2">
        {categories.length === 0 && (
          <li className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            검색 결과가 없어요.
          </li>
        )}
        {categories.map((c) => {
          const active = c.key === selectedKey;
          return (
            <li key={c.key}>
              <Link
                to="/"
                search={(prev) => ({ ...prev, c: c.key, pick: undefined })}
                {...(onSelect ? { onClick: onSelect } : {})}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "block rounded-xl border px-3.5 py-3 transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-primary/50 bg-primary/10"
                    : "border-transparent bg-secondary/40 hover:border-border hover:bg-secondary",
                )}
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <span
                    className={cn(
                      "truncate text-sm font-semibold",
                      active ? "text-primary" : "text-foreground",
                    )}
                  >
                    {c.name}
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                    브랜드 {c.brands.toLocaleString("ko-KR")}
                  </span>
                </div>
                {c.leaders.length > 0 && (
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    <span className="text-amber">1위</span> {c.leaders[0]}
                    {c.leaders.length > 1 && ` · ${c.leaders.slice(1, 3).join(" · ")}`}
                  </p>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function levelLabel(level: string): string {
  return /^\d+$/.test(level) ? `${level}단계` : level;
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-secondary/50 text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
