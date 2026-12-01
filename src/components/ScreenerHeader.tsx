"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Check,
  Copy,
  Plug,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { formatCurrency, formatPercent } from "@/lib/format";
import type { SearchResultItem } from "@/lib/screener/types";

interface ScreenerHeaderProps {
  updatedAt: string;
  isRefreshing: boolean;
  onRefresh: () => void;
  onSelectSymbol: (symbol: string) => void;
}

export function ScreenerHeader({
  updatedAt,
  isRefreshing,
  onRefresh,
  onSelectSymbol,
}: ScreenerHeaderProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mcpModalOpen, setMcpModalOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setDropdownOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
        );
        if (res.ok) {
          const data = (await res.json()) as { results: SearchResultItem[] };
          setResults(data.results ?? []);
          setDropdownOpen(true);
        }
      } finally {
        setSearching(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query]);

  const stdioConfig = JSON.stringify(
    {
      mcpServers: {
        "pulse-screener": {
          command: "node",
          args: ["C:/Users/VIGHNOTECH/Desktop/screener/dist/mcp-stdio.cjs"],
        },
      },
    },
    null,
    2,
  );

  const httpUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/mcp`
      : "http://localhost:3000/api/mcp";

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-indigo-600 shadow-lg shadow-cyan-500/20">
              <Activity className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                  PulseScreener
                </h1>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-emerald-300">
                  Yahoo Finance Free
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Stocks & ETFs Live Screener · MCP Apps Enabled
              </p>
            </div>
          </div>

          <div ref={searchBoxRef} className="relative w-full max-w-md flex-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => results.length > 0 && setDropdownOpen(true)}
                placeholder="Search any stock or ETF on Yahoo Finance (e.g. AAPL, VOO, RELIANCE.NS)..."
                className="w-full rounded-lg border border-slate-800 bg-slate-900/90 py-2 pl-9 pr-8 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/60 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setResults([]);
                    setDropdownOpen(false);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {dropdownOpen && (
              <div className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-slate-800 bg-slate-900 shadow-2xl">
                {searching ? (
                  <div className="px-4 py-3 text-xs text-slate-400">
                    Searching Yahoo Finance...
                  </div>
                ) : results.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-slate-400">
                    No matching stocks or ETFs found.
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-800/70">
                    {results.map((item) => (
                      <li key={item.symbol}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSymbol(item.symbol);
                            setDropdownOpen(false);
                          }}
                          className="flex w-full items-center justify-between px-4 py-2.5 text-left transition hover:bg-slate-800/70"
                        >
                          <div className="min-w-0 pr-3">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-white">
                                {item.symbol}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                  item.assetType === "ETF"
                                    ? "bg-indigo-500/15 text-indigo-300"
                                    : "bg-cyan-500/15 text-cyan-300"
                                }`}
                              >
                                {item.assetType === "ETF" ? "ETF" : "STOCK"}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {item.exchange}
                              </span>
                            </div>
                            <p className="truncate text-xs text-slate-400">
                              {item.name}
                            </p>
                          </div>
                          {item.price !== undefined && (
                            <div className="text-right tabular-nums">
                              <div className="text-sm font-medium text-slate-100">
                                {formatCurrency(item.price)}
                              </div>
                              {item.changePercent !== undefined && (
                                <div
                                  className={`text-xs font-medium ${
                                    item.changePercent >= 0
                                      ? "text-emerald-400"
                                      : "text-rose-400"
                                  }`}
                                >
                                  {formatPercent(item.changePercent)}
                                </div>
                              )}
                            </div>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 disabled:opacity-50"
              title={
                updatedAt
                  ? `Last updated ${new Date(updatedAt).toLocaleTimeString()}`
                  : "Refresh live quotes"
              }
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-cyan-400" : ""}`}
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => setMcpModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-cyan-500/15 transition hover:brightness-110"
            >
              <Plug className="h-3.5 w-3.5" />
              <span>Connect to Claude (MCP)</span>
            </button>
          </div>
        </div>
      </header>

      {mcpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Connect PulseScreener to Claude (MCP Apps)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Claude will render our interactive Screener Table & Charts
                    directly inside the conversation.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMcpModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Option 1: Claude Desktop (Stdio)
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("stdio", stdioConfig)}
                    className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300"
                  >
                    {copiedKey === "stdio" ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy JSON
                      </>
                    )}
                  </button>
                </div>
                <p className="mb-2 text-xs text-slate-400">
                  Add to{" "}
                  <code className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">
                    claude_desktop_config.json
                  </code>{" "}
                  (run <code className="text-slate-200">npm run build:all</code>{" "}
                  first):
                </p>
                <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#070b14] p-3 text-xs text-slate-200">
                  {stdioConfig}
                </pre>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Option 2: Remote / Streamable HTTP
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("http", httpUrl)}
                    className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300"
                  >
                    {copiedKey === "http" ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy URL
                      </>
                    )}
                  </button>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b14] px-3 py-2 font-mono text-xs text-cyan-300">
                  {httpUrl}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
