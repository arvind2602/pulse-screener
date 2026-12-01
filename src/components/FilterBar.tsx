"use client";

import { RotateCcw, SlidersHorizontal } from "lucide-react";
import type { ScreenerFilter } from "@/lib/screener/types";

export interface AvailableMetrics {
  hasMarketCap: boolean;
  hasPe: boolean;
  hasDividend: boolean;
}

interface FilterBarProps {
  filter: ScreenerFilter;
  sectors: string[];
  availableMetrics: AvailableMetrics;
  onChange: (next: ScreenerFilter) => void;
  onReset: () => void;
}

type PresetKey =
  | "all"
  | "stocks"
  | "etfs"
  | "gainers"
  | "losers"
  | "dividend";

export function FilterBar({
  filter,
  sectors,
  availableMetrics,
  onChange,
  onReset,
}: FilterBarProps) {
  const activePreset: PresetKey =
    filter.minDividendYield && filter.minDividendYield >= 2
      ? "dividend"
      : filter.sortBy === "changePercent" && filter.sortDir === "desc"
        ? "gainers"
        : filter.sortBy === "changePercent" && filter.sortDir === "asc"
          ? "losers"
          : filter.type === "stock"
            ? "stocks"
            : filter.type === "etf"
              ? "etfs"
              : "all";

  const applyPreset = (preset: PresetKey) => {
    const defaultSort = availableMetrics.hasMarketCap ? "marketCap" : "volume";
    switch (preset) {
      case "all":
        onChange({
          ...filter,
          type: "all",
          minDividendYield: undefined,
          sortBy: defaultSort,
          sortDir: "desc",
        });
        break;
      case "stocks":
        onChange({
          ...filter,
          type: "stock",
          minDividendYield: undefined,
          sortBy: defaultSort,
          sortDir: "desc",
        });
        break;
      case "etfs":
        onChange({
          ...filter,
          type: "etf",
          minDividendYield: undefined,
          sortBy: "volume",
          sortDir: "desc",
        });
        break;
      case "gainers":
        onChange({
          ...filter,
          type: "all",
          minDividendYield: undefined,
          sortBy: "changePercent",
          sortDir: "desc",
        });
        break;
      case "losers":
        onChange({
          ...filter,
          type: "all",
          minDividendYield: undefined,
          sortBy: "changePercent",
          sortDir: "asc",
        });
        break;
      case "dividend":
        onChange({
          ...filter,
          type: "all",
          minDividendYield: 2,
          sortBy: "dividendYield",
          sortDir: "desc",
        });
        break;
    }
  };

  const marketCapPreset =
    filter.minMarketCap === 200e9
      ? "mega"
      : filter.minMarketCap === 10e9
        ? "large"
        : filter.minMarketCap === 2e9 && filter.maxMarketCap === 10e9
          ? "mid"
          : "any";

  const handleMarketCapChange = (val: string) => {
    if (val === "mega") {
      onChange({ ...filter, minMarketCap: 200e9, maxMarketCap: undefined });
    } else if (val === "large") {
      onChange({ ...filter, minMarketCap: 10e9, maxMarketCap: undefined });
    } else if (val === "mid") {
      onChange({ ...filter, minMarketCap: 2e9, maxMarketCap: 10e9 });
    } else {
      onChange({
        ...filter,
        minMarketCap: undefined,
        maxMarketCap: undefined,
      });
    }
  };

  const presets: { key: PresetKey; label: string; disabled?: boolean }[] = [
    { key: "all", label: "All Assets" },
    { key: "stocks", label: "Stocks" },
    { key: "etfs", label: "ETFs" },
    { key: "gainers", label: "Top Gainers" },
    { key: "losers", label: "Top Losers" },
    {
      key: "dividend",
      label: "High Dividend (2%+)",
      disabled: !availableMetrics.hasDividend,
    },
  ];

  const hasValuationData =
    availableMetrics.hasMarketCap ||
    availableMetrics.hasPe ||
    availableMetrics.hasDividend;

  return (
    <section className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((p) => {
            const active = activePreset === p.key;
            return (
              <button
                key={p.key}
                type="button"
                disabled={p.disabled}
                title={
                  p.disabled
                    ? "Dividend yield unavailable while Yahoo valuation feed is rate-limited"
                    : undefined
                }
                onClick={() => applyPreset(p.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40 ${
                  active
                    ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/40"
                    : "bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:bg-slate-800 hover:text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Clear filters</span>
        </button>
      </div>

      <div
        className={`mt-3.5 grid grid-cols-1 gap-3 border-t border-slate-800/80 pt-3.5 sm:grid-cols-2 ${
          hasValuationData ? "lg:grid-cols-5" : "lg:grid-cols-2"
        }`}
      >
        <div>
          <label className="mb-1 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            <SlidersHorizontal className="h-3 w-3" /> Filter by Ticker or Name
          </label>
          <input
            type="text"
            value={filter.search ?? ""}
            onChange={(e) =>
              onChange({ ...filter, search: e.target.value || undefined })
            }
            placeholder="e.g. AAPL, Nvidia, ETF..."
            className="w-full rounded-lg border border-slate-800 bg-[#070b14] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/50 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Sector / Category
          </label>
          <select
            value={filter.sector ?? "all"}
            onChange={(e) =>
              onChange({
                ...filter,
                sector: e.target.value === "all" ? undefined : e.target.value,
              })
            }
            className="w-full rounded-lg border border-slate-800 bg-[#070b14] px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-500/50 focus:outline-none"
          >
            <option value="all">All Sectors & ETFs</option>
            {sectors.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {availableMetrics.hasMarketCap && (
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Market Cap
            </label>
            <select
              value={marketCapPreset}
              onChange={(e) => handleMarketCapChange(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-[#070b14] px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-500/50 focus:outline-none"
            >
              <option value="any">Any Market Cap</option>
              <option value="mega">Mega Cap (&gt; $200B)</option>
              <option value="large">Large Cap (&gt; $10B)</option>
              <option value="mid">Mid Cap ($2B – $10B)</option>
            </select>
          </div>
        )}

        {availableMetrics.hasPe && (
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Max P/E Ratio
            </label>
            <input
              type="number"
              min={0}
              step={1}
              value={filter.maxPe ?? ""}
              onChange={(e) =>
                onChange({
                  ...filter,
                  maxPe: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              placeholder="e.g. 25"
              className="w-full rounded-lg border border-slate-800 bg-[#070b14] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/50 focus:outline-none"
            />
          </div>
        )}

        {availableMetrics.hasDividend && (
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Min Dividend Yield %
            </label>
            <input
              type="number"
              min={0}
              step={0.25}
              value={filter.minDividendYield ?? ""}
              onChange={(e) =>
                onChange({
                  ...filter,
                  minDividendYield: e.target.value
                    ? Number(e.target.value)
                    : undefined,
                })
              }
              placeholder="e.g. 2.0"
              className="w-full rounded-lg border border-slate-800 bg-[#070b14] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/50 focus:outline-none"
            />
          </div>
        )}
      </div>

      {!hasValuationData && sectors.length > 0 && (
        <p className="mt-2.5 text-[11px] text-slate-500">
          Showing live prices, daily change, volume, and 52W range. Valuation
          filters (Market Cap, P/E, Dividend Yield) appear automatically when
          Yahoo&apos;s extended quote feed is available.
        </p>
      )}
    </section>
  );
}
