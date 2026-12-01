"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, TrendingUp } from "lucide-react";
import {
  formatCompactNumber,
  formatCurrency,
  formatPercent,
  formatRatio,
} from "@/lib/format";
import type {
  ScreenerItem,
  SortDirection,
  SortField,
} from "@/lib/screener/types";

interface ScreenerTableProps {
  items: ScreenerItem[];
  loading: boolean;
  sortBy: SortField;
  sortDir: SortDirection;
  onSort: (field: SortField) => void;
  onSelectSymbol: (symbol: string) => void;
}

function RangeBar({
  low,
  high,
  current,
}: {
  low: number | null;
  high: number | null;
  current: number;
}) {
  if (low === null || high === null || high <= low) {
    return <span className="text-slate-500">—</span>;
  }
  const pct = Math.max(0, Math.min(100, ((current - low) / (high - low)) * 100));
  return (
    <div className="w-24">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-0.5 flex justify-between text-[10px] text-slate-500 tabular-nums">
        <span>{low.toFixed(0)}</span>
        <span>{high.toFixed(0)}</span>
      </div>
    </div>
  );
}

export function ScreenerTable({
  items,
  loading,
  sortBy,
  sortDir,
  onSort,
  onSelectSymbol,
}: ScreenerTableProps) {
  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="h-3 w-3 text-slate-600" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp className="h-3 w-3 text-cyan-400" />
    ) : (
      <ArrowDown className="h-3 w-3 text-cyan-400" />
    );
  };

  const thBtn = (field: SortField, label: string, alignRight = true) => (
    <button
      type="button"
      onClick={() => onSort(field)}
      className={`inline-flex items-center gap-1 font-medium text-slate-400 transition hover:text-white ${
        alignRight ? "justify-end" : "justify-start"
      }`}
    >
      <span>{label}</span>
      <SortIcon field={field} />
    </button>
  );

  if (loading && items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-12 text-center">
        <div className="mx-auto mb-3 h-7 w-7 animate-spin rounded-full border-2 border-slate-700 border-t-cyan-400" />
        <p className="text-sm text-slate-300">
          Fetching live Stock & ETF rates from Yahoo Finance...
        </p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-12 text-center">
        <TrendingUp className="mx-auto mb-2 h-8 w-8 text-slate-600" />
        <p className="text-sm font-medium text-slate-200">
          No assets match your current filters
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Try relaxing your P/E, Dividend Yield, or Market Cap filters.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-slate-900/40 shadow-xl">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/90 text-[11px] uppercase tracking-wider">
              <th className="px-4 py-3">{thBtn("symbol", "Ticker", false)}</th>
              <th className="px-3 py-3 text-slate-400">Type / Sector</th>
              <th className="px-3 py-3 text-right">{thBtn("price", "Price")}</th>
              <th className="px-3 py-3 text-right">
                {thBtn("changePercent", "Change")}
              </th>
              <th className="px-3 py-3 text-right">
                {thBtn("marketCap", "Market Cap")}
              </th>
              <th className="px-3 py-3 text-right">{thBtn("peRatio", "P/E")}</th>
              <th className="px-3 py-3 text-right">
                {thBtn("dividendYield", "Div Yield")}
              </th>
              <th className="px-3 py-3 text-right">
                {thBtn("volume", "Volume")}
              </th>
              <th className="px-4 py-3 text-right text-slate-400">52W Range</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {items.map((item) => {
              const isPos = item.changePercent >= 0;
              return (
                <tr
                  key={item.symbol}
                  onClick={() => onSelectSymbol(item.symbol)}
                  className="cursor-pointer transition hover:bg-slate-800/50"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold ${
                          item.assetType === "ETF"
                            ? "bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30"
                            : "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30"
                        }`}
                      >
                        {item.symbol.slice(0, 4)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-white">
                          {item.symbol}
                        </div>
                        <div className="max-w-[190px] truncate text-[11px] text-slate-400">
                          {item.name}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-3">
                    <div className="flex flex-col gap-0.5">
                      <span
                        className={`inline-block w-fit rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          item.assetType === "ETF"
                            ? "bg-indigo-500/15 text-indigo-300"
                            : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        {item.assetType === "ETF" ? "ETF" : "STOCK"}
                      </span>
                      <span className="max-w-[140px] truncate text-[11px] text-slate-400">
                        {item.sector}
                      </span>
                    </div>
                  </td>

                  <td className="px-3 py-3 text-right font-medium text-slate-100 tabular-nums">
                    {formatCurrency(item.price, item.currency)}
                  </td>

                  <td className="px-3 py-3 text-right tabular-nums">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        isPos
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-rose-500/15 text-rose-400"
                      }`}
                    >
                      {formatPercent(item.changePercent)}
                    </span>
                  </td>

                  <td className="px-3 py-3 text-right text-slate-300 tabular-nums">
                    {formatCompactNumber(item.marketCap, "$")}
                  </td>

                  <td className="px-3 py-3 text-right text-slate-300 tabular-nums">
                    {formatRatio(item.peRatio)}
                  </td>

                  <td className="px-3 py-3 text-right text-slate-300 tabular-nums">
                    {item.dividendYield !== null
                      ? `${item.dividendYield.toFixed(2)}%`
                      : "—"}
                  </td>

                  <td className="px-3 py-3 text-right text-slate-400 tabular-nums">
                    {formatCompactNumber(item.volume)}
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      <RangeBar
                        low={item.fiftyTwoWeekLow}
                        high={item.fiftyTwoWeekHigh}
                        current={item.price}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
