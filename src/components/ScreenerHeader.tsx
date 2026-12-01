"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Check,
  Copy,
  Plug,
  RefreshCw,
  Search,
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
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDropdownOpen(false);
        setMcpModalOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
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
          args: ["<path-to-repo>/dist/mcp-stdio.cjs"],
        },
      },
    },
    null,
    2,
  );

  const httpUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/mcp`
      : "https://screener-one-delta.vercel.app/api/mcp";

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b14]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-white">
                  PulseScreener
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Live
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Free Yahoo Finance Stocks & ETFs
              </p>
            </div>
          </div>

          <div ref={searchBoxRef} className="relative w-full max-w-md flex-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => results.length > 0 && setDropdownOpen(true)}
                placeholder="Search any stock or ETF (e.g. AAPL, VOO, RELIANCE.NS)..."
                aria-label="Search Yahoo Finance stocks and ETFs"
                className="w-full rounded-lg border border-slate-800 bg-slate-900/80 py-2 pl-9 pr-8 text-sm text-slate-100 placeholder:text-slate-500 transition focus:border-cyan-500/60 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setResults([]);
                    setDropdownOpen(false);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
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
                    No matching stocks or ETFs found for &ldquo;{query}&rdquo;.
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
                          className="flex w-full items-center justify-between px-4 py-2.5 text-left transition hover:bg-slate-800/70 focus:bg-slate-800/70 focus:outline-none"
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 disabled:opacity-50"
              title={
                updatedAt
                  ? `Last updated ${new Date(updatedAt).toLocaleTimeString()}`
                  : "Refresh live quotes"
              }
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-cyan-400" : ""}`}
              />
              <span className="hidden sm:inline">
                {isRefreshing ? "Refreshing..." : "Refresh"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMcpModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
            >
              <Plug className="h-3.5 w-3.5" />
              <span>Connect Claude</span>
            </button>
          </div>
        </div>
      </header>

      {mcpModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMcpModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mcp-modal-title"
            className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="mcp-modal-title"
                  className="text-base font-semibold text-white"
                >
                  Use PulseScreener inside Claude
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Connect via MCP to view interactive stock tables and price
                  charts directly inside your Claude chats.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMcpModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-cyan-500/25 bg-[#070b14] p-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-300">
                    Remote MCP URL (Recommended)
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("http", httpUrl)}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    {copiedKey === "http" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />{" "}
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy URL
                      </>
                    )}
                  </button>
                </div>
                <p className="mb-2 text-xs text-slate-400">
                  Paste this Streamable HTTP endpoint into Claude or any
                  MCP-compatible client:
                </p>
                <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2 font-mono text-xs text-slate-200">
                  {httpUrl}
                </div>
              </div>

              <details className="rounded-xl border border-slate-800 bg-[#070b14] p-4">
                <summary className="cursor-pointer text-xs font-medium text-slate-300 hover:text-white">
                  Local Claude Desktop (Stdio Config)
                </summary>
                <div className="mt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">
                      Add to{" "}
                      <code className="text-slate-200">
                        claude_desktop_config.json
                      </code>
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
                  <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900 p-3 text-xs text-slate-300">
                    {stdioConfig}
                  </pre>
                </div>
              </details>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
