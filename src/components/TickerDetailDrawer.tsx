"use client";

import { useEffect, useState } from "react";
import { ExternalLink, X } from "lucide-react";
import {
  formatCompactNumber,
  formatCurrency,
  formatPercent,
  formatRatio,
} from "@/lib/format";
import type { ChartPoint, ChartRange, TickerDetail } from "@/lib/screener/types";

interface TickerDetailDrawerProps {
  symbol: string | null;
  onClose: () => void;
}

const RANGES: { key: ChartRange; label: string }[] = [
  { key: "1d", label: "1D" },
  { key: "5d", label: "5D" },
  { key: "1mo", label: "1M" },
  { key: "6mo", label: "6M" },
  { key: "1y", label: "1Y" },
  { key: "5y", label: "5Y" },
];

function PriceChart({
  points,
  isPositive,
}: {
  points: ChartPoint[];
  isPositive: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (points.length < 2) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-slate-800 bg-[#070b14] text-xs text-slate-500">
        No chart data available for this range.
      </div>
    );
  }

  const width = 560;
  const height = 200;
  const padX = 8;
  const padY = 16;

  const closes = points.map((p) => p.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || 1;

  const coords = points.map((p, idx) => {
    const x = padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((p.close - min) / span) * (height - padY * 2);
    return { x, y, point: p };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

  const stroke = isPositive ? "#10b981" : "#f43f5e";
  const fillId = isPositive ? "gradPos" : "gradNeg";
  const active = hoverIdx !== null ? coords[hoverIdx] : null;

  return (
    <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
      <div className="mb-2 flex h-5 items-center justify-between text-xs tabular-nums">
        {active ? (
          <>
            <span className="font-medium text-white">
              {formatCurrency(active.point.close)}
            </span>
            <span className="text-slate-400">{active.point.time}</span>
          </>
        ) : (
          <>
            <span className="text-slate-400">
              High: <strong className="text-slate-200">{formatCurrency(max)}</strong>
            </span>
            <span className="text-slate-400">
              Low: <strong className="text-slate-200">{formatCurrency(min)}</strong>
            </span>
          </>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-44 w-full overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = (e.clientX - rect.left) / rect.width;
          const idx = Math.max(
            0,
            Math.min(points.length - 1, Math.round(relX * (points.length - 1))),
          );
          setHoverIdx(idx);
        }}
      >
        <defs>
          <linearGradient id="gradPos" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gradNeg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path d={areaPath} fill={`url(#${fillId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={stroke}
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {active && (
          <>
            <line
              x1={active.x}
              x2={active.x}
              y1={0}
              y2={height}
              stroke="#475569"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <circle
              cx={active.x}
              cy={active.y}
              r="4.5"
              fill={stroke}
              stroke="#070b14"
              strokeWidth="2"
            />
          </>
        )}
      </svg>
    </div>
  );
}

export function TickerDetailDrawer({
  symbol,
  onClose,
}: TickerDetailDrawerProps) {
  const [range, setRange] = useState<ChartRange>("1mo");
  const [detail, setDetail] = useState<TickerDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!symbol) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [symbol, onClose]);

  useEffect(() => {
    if (!symbol) {
      setDetail(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/api/ticker/${encodeURIComponent(symbol)}?range=${range}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(body.error ?? "Failed to load ticker");
        }
        return (await res.json()) as TickerDetail;
      })
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error loading ticker");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [symbol, range]);

  if (!symbol) return null;

  const isPositive = (detail?.changePercent ?? 0) >= 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-white">{symbol}</h2>
              {detail && (
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                    detail.assetType === "ETF"
                      ? "bg-indigo-500/15 text-indigo-300"
                      : "bg-cyan-500/15 text-cyan-300"
                  }`}
                >
                  {detail.assetType === "ETF" ? "ETF" : "STOCK"}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {detail?.name ?? "Loading Yahoo Finance data..."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
              {error}
            </div>
          ) : loading && !detail ? (
            <div className="flex h-64 items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-700 border-t-cyan-400" />
            </div>
          ) : detail ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-3 tabular-nums">
                  <span className="text-3xl font-bold text-white">
                    {formatCurrency(detail.price, detail.currency)}
                  </span>
                  <span
                    className={`text-sm font-semibold ${
                      isPositive ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {detail.change >= 0 ? "+" : ""}
                    {detail.change.toFixed(2)} ({formatPercent(detail.changePercent)})
                  </span>
                </div>
                <span className="text-xs text-slate-400">
                  {detail.exchange} · {detail.sector}
                </span>
              </div>

              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="flex gap-1">
                    {RANGES.map((r) => (
                      <button
                        key={r.key}
                        type="button"
                        onClick={() => setRange(r.key)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                          range === r.key
                            ? "bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/40"
                            : "bg-slate-800/70 text-slate-400 hover:text-white"
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                  {loading && (
                    <span className="text-[11px] text-slate-400">Updating...</span>
                  )}
                </div>

                <PriceChart points={detail.chart} isPositive={isPositive} />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  {
                    label:
                      detail.assetType === "ETF" ? "Net Assets / Cap" : "Market Cap",
                    value: formatCompactNumber(
                      detail.totalAssets ?? detail.marketCap,
                      "$",
                    ),
                  },
                  { label: "P/E (TTM)", value: formatRatio(detail.peRatio) },
                  {
                    label: "Dividend Yield",
                    value:
                      detail.dividendYield !== null
                        ? `${detail.dividendYield.toFixed(2)}%`
                        : "—",
                  },
                  {
                    label: "Volume",
                    value: formatCompactNumber(detail.volume),
                  },
                  {
                    label: "52W Range",
                    value:
                      detail.fiftyTwoWeekLow !== null &&
                      detail.fiftyTwoWeekHigh !== null
                        ? `${detail.fiftyTwoWeekLow.toFixed(2)} – ${detail.fiftyTwoWeekHigh.toFixed(2)}`
                        : "—",
                  },
                  {
                    label:
                      detail.assetType === "ETF" ? "Expense Ratio" : "Beta",
                    value:
                      detail.assetType === "ETF"
                        ? detail.expenseRatio !== null
                          ? `${detail.expenseRatio.toFixed(2)}%`
                          : "—"
                        : formatRatio(detail.beta),
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-slate-800 bg-[#070b14] p-3"
                  >
                    <div className="text-[11px] text-slate-400">{stat.label}</div>
                    <div className="mt-1 text-sm font-semibold text-white tabular-nums">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>

              {detail.summary && (
                <div className="rounded-xl border border-slate-800 bg-[#070b14] p-4">
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Overview
                  </h3>
                  <p className="line-clamp-6 text-xs leading-relaxed text-slate-400">
                    {detail.summary}
                  </p>
                  {detail.website && (
                    <a
                      href={detail.website}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
                    >
                      <span>Official Website</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
