"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, BarChart3, Layers } from "lucide-react";
import { formatPercent } from "@/lib/format";
import type {
  ScreenerFilter,
  ScreenerResponse,
  SortField,
} from "@/lib/screener/types";
import { FilterBar } from "./FilterBar";
import { ScreenerHeader } from "./ScreenerHeader";
import { ScreenerTable } from "./ScreenerTable";
import { TickerDetailDrawer } from "./TickerDetailDrawer";

const DEFAULT_FILTER: ScreenerFilter = {
  type: "all",
  sortBy: "marketCap",
  sortDir: "desc",
  limit: 120,
};

export function ScreenerDashboard() {
  const [filter, setFilter] = useState<ScreenerFilter>(DEFAULT_FILTER);
  const [data, setData] = useState<ScreenerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sym = params.get("symbol");
    const type = params.get("type");
    if (sym) {
      setSelectedSymbol(sym.toUpperCase());
    }
    if (type === "stock" || type === "etf") {
      setFilter((prev) => ({ ...prev, type }));
    }
  }, []);

  const loadScreener = useCallback(
    async (activeFilter: ScreenerFilter, forceRefresh = false) => {
      if (forceRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams();
        if (activeFilter.type) params.set("type", activeFilter.type);
        if (activeFilter.sector) params.set("sector", activeFilter.sector);
        if (activeFilter.search) params.set("search", activeFilter.search);
        if (activeFilter.minMarketCap !== undefined) {
          params.set("minMarketCap", String(activeFilter.minMarketCap));
        }
        if (activeFilter.maxMarketCap !== undefined) {
          params.set("maxMarketCap", String(activeFilter.maxMarketCap));
        }
        if (activeFilter.maxPe !== undefined) {
          params.set("maxPe", String(activeFilter.maxPe));
        }
        if (activeFilter.minDividendYield !== undefined) {
          params.set(
            "minDividendYield",
            String(activeFilter.minDividendYield),
          );
        }
        if (activeFilter.sortBy) params.set("sortBy", activeFilter.sortBy);
        if (activeFilter.sortDir) params.set("sortDir", activeFilter.sortDir);
        if (activeFilter.limit) params.set("limit", String(activeFilter.limit));
        if (forceRefresh) params.set("refresh", "1");

        const res = await fetch(`/api/screener?${params.toString()}`);
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(body.error ?? "Failed to fetch screener data");
        }
        const json = (await res.json()) as ScreenerResponse;
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadScreener(filter);
    }, 150);
    return () => clearTimeout(timer);
  }, [filter, loadScreener]);

  const handleSort = (field: SortField) => {
    setFilter((prev) => ({
      ...prev,
      sortBy: field,
      sortDir:
        prev.sortBy === field && prev.sortDir === "desc" ? "asc" : "desc",
    }));
  };

  const summary = data?.summary;

  return (
    <div className="min-h-screen bg-[#070b14]">
      <ScreenerHeader
        updatedAt={data?.updatedAt ?? ""}
        isRefreshing={refreshing}
        onRefresh={() => loadScreener(filter, true)}
        onSelectSymbol={(sym) => setSelectedSymbol(sym)}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Matched Assets</span>
              <Layers className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-white tabular-nums">
              {summary ? summary.totalMatched : "—"}
              {summary && (
                <span className="ml-1.5 text-xs font-normal text-slate-500">
                  / {summary.totalUniverse}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Avg Daily Move</span>
              <BarChart3 className="h-4 w-4 text-indigo-400" />
            </div>
            <div
              className={`mt-1.5 text-2xl font-bold tabular-nums ${
                (summary?.avgChangePercent ?? 0) >= 0
                  ? "text-emerald-400"
                  : "text-rose-400"
              }`}
            >
              {summary ? formatPercent(summary.avgChangePercent) : "—"}
            </div>
          </div>

          <button
            type="button"
            disabled={!summary?.topGainer}
            onClick={() =>
              summary?.topGainer && setSelectedSymbol(summary.topGainer.symbol)
            }
            className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-4 text-left transition hover:border-emerald-500/40 disabled:opacity-60"
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Top Gainer</span>
              <ArrowUpRight className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
              <span className="text-xl font-bold text-white">
                {summary?.topGainer?.symbol ?? "—"}
              </span>
              {summary?.topGainer && (
                <span className="text-sm font-semibold text-emerald-400">
                  {formatPercent(summary.topGainer.changePercent)}
                </span>
              )}
            </div>
          </button>

          <button
            type="button"
            disabled={!summary?.topLoser}
            onClick={() =>
              summary?.topLoser && setSelectedSymbol(summary.topLoser.symbol)
            }
            className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-4 text-left transition hover:border-rose-500/40 disabled:opacity-60"
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Top Loser</span>
              <ArrowDownRight className="h-4 w-4 text-rose-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
              <span className="text-xl font-bold text-white">
                {summary?.topLoser?.symbol ?? "—"}
              </span>
              {summary?.topLoser && (
                <span className="text-sm font-semibold text-rose-400">
                  {formatPercent(summary.topLoser.changePercent)}
                </span>
              )}
            </div>
          </button>
        </div>

        <FilterBar
          filter={filter}
          sectors={summary?.sectors ?? []}
          onChange={setFilter}
          onReset={() => setFilter(DEFAULT_FILTER)}
        />

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        <ScreenerTable
          items={data?.items ?? []}
          loading={loading}
          sortBy={filter.sortBy ?? "marketCap"}
          sortDir={filter.sortDir ?? "desc"}
          onSort={handleSort}
          onSelectSymbol={(sym) => setSelectedSymbol(sym)}
        />
      </main>

      <TickerDetailDrawer
        symbol={selectedSymbol}
        onClose={() => setSelectedSymbol(null)}
      />
    </div>
  );
}
