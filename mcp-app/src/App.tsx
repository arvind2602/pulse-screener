import { useCallback, useState } from "react";
import { useApp, useHostStyles } from "@modelcontextprotocol/ext-apps/react";
import type {
  ChartPoint,
  ChartRange,
  ScreenerFilter,
  ScreenerItem,
  ScreenerResponse,
  SortField,
  TickerDetail,
} from "../../src/lib/screener/types";

type AppPayload =
  | {
      view: "screener";
      screener: ScreenerResponse;
      filter: ScreenerFilter;
      webUrl: string;
    }
  | {
      view: "detail";
      detail: TickerDetail;
      webUrl: string;
    }
  | {
      view: "search";
      query: string;
      items: ScreenerItem[];
      webUrl: string;
    };

function fmtCurrency(val: number | null | undefined, currency = "USD") {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

function fmtCompact(val: number | null | undefined, prefix = "") {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  const abs = Math.abs(val);
  if (abs >= 1e12) return `${prefix}${(val / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${prefix}${(val / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${prefix}${(val / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${prefix}${(val / 1e3).toFixed(1)}K`;
  return `${prefix}${val.toLocaleString("en-US")}`;
}

function fmtPct(val: number | null | undefined) {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return `${val > 0 ? "+" : ""}${val.toFixed(2)}%`;
}

function MiniChart({
  points,
  positive,
}: {
  points: ChartPoint[];
  positive: boolean;
}) {
  if (points.length < 2) {
    return (
      <div style={{ padding: "24px", textAlign: "center", opacity: 0.6 }}>
        No chart points available.
      </div>
    );
  }
  const w = 540;
  const h = 150;
  const pad = 10;
  const closes = points.map((p) => p.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || 1;

  const coords = points.map((p, i) => {
    const x = pad + (i / (points.length - 1)) * (w - pad * 2);
    const y = h - pad - ((p.close - min) / span) * (h - pad * 2);
    return { x, y };
  });

  const line = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L ${coords[coords.length - 1].x.toFixed(1)} ${h} L ${coords[0].x.toFixed(1)} ${h} Z`;
  const stroke = positive ? "#10b981" : "#f43f5e";

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: "100%", height: "150px", display: "block" }}
    >
      <defs>
        <linearGradient id="mcpChartGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#mcpChartGrad)" />
      <path
        d={line}
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function App() {
  const [payload, setPayload] = useState<AppPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [previousScreener, setPreviousScreener] = useState<{
    screener: ScreenerResponse;
    filter: ScreenerFilter;
    webUrl: string;
  } | null>(null);

  const { app, error } = useApp({
    appInfo: { name: "PulseScreener", version: "1.0.0" },
    capabilities: {},
    onAppCreated: (createdApp) => {
      createdApp.ontoolinput = () => {
        setLoading(true);
      };
      createdApp.ontoolresult = (result) => {
        setLoading(false);
        const sc = result.structuredContent as unknown as AppPayload | undefined;
        if (sc && sc.view) {
          setPayload(sc);
          if (sc.view === "screener") {
            setPreviousScreener({
              screener: sc.screener,
              filter: sc.filter,
              webUrl: sc.webUrl,
            });
          }
        }
      };
    },
  });

  useHostStyles(app, app?.getHostContext());

  const runScreenQuery = useCallback(
    async (nextFilter: ScreenerFilter) => {
      if (!app) return;
      setLoading(true);
      try {
        const res = await app.callServerTool({
          name: "app_screen_query",
          arguments: nextFilter as Record<string, unknown>,
        });
        const sc = res.structuredContent as unknown as AppPayload | undefined;
        if (sc && sc.view === "screener") {
          setPayload(sc);
          setPreviousScreener({
            screener: sc.screener,
            filter: sc.filter,
            webUrl: sc.webUrl,
          });
        }
      } finally {
        setLoading(false);
      }
    },
    [app],
  );

  const openDetail = useCallback(
    async (symbol: string, range: ChartRange = "1mo") => {
      if (!app) return;
      setLoading(true);
      try {
        const res = await app.callServerTool({
          name: "app_get_chart",
          arguments: { symbol, range },
        });
        const sc = res.structuredContent as unknown as AppPayload | undefined;
        if (sc && sc.view === "detail") {
          setPayload(sc);
        }
      } finally {
        setLoading(false);
      }
    },
    [app],
  );

  const openWebUrl = (url: string) => {
    if (!app) return;
    app.openLink({ url }).catch(() => {
      window.open(url, "_blank", "noopener,noreferrer");
    });
  };

  const containerStyle: React.CSSProperties = {
    fontFamily: "var(--font-sans, system-ui, -apple-system, sans-serif)",
    background: "var(--color-background-primary, #0b101b)",
    color: "var(--color-text-primary, #f1f5f9)",
    padding: "14px",
    borderRadius: "12px",
    fontSize: "13px",
    lineHeight: 1.4,
  };

  const cardStyle: React.CSSProperties = {
    background: "var(--color-background-secondary, #111827)",
    border: "1px solid var(--color-border-primary, #1f2937)",
    borderRadius: "10px",
  };

  if (error) {
    return (
      <div style={containerStyle}>
        Failed to connect MCP App: {error.message}
      </div>
    );
  }

  if (!payload) {
    return (
      <div style={containerStyle}>
        <div style={{ padding: "20px", textAlign: "center", opacity: 0.75 }}>
          {loading
            ? "Loading live Yahoo Finance data..."
            : "Waiting for PulseScreener tool result..."}
        </div>
      </div>
    );
  }

  if (payload.view === "detail") {
    const d = payload.detail;
    const pos = d.changePercent >= 0;
    const ranges: ChartRange[] = ["1d", "5d", "1mo", "6mo", "1y"];

    return (
      <div style={containerStyle}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "8px",
            marginBottom: "12px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {previousScreener && (
              <button
                type="button"
                onClick={() =>
                  setPayload({
                    view: "screener",
                    screener: previousScreener.screener,
                    filter: previousScreener.filter,
                    webUrl: previousScreener.webUrl,
                  })
                }
                style={{
                  ...cardStyle,
                  padding: "4px 10px",
                  cursor: "pointer",
                  color: "inherit",
                  fontSize: "12px",
                }}
              >
                ← Back
              </button>
            )}
            <div>
              <div style={{ fontWeight: 700, fontSize: "16px" }}>
                {d.symbol}{" "}
                <span
                  style={{
                    fontSize: "10px",
                    padding: "2px 6px",
                    borderRadius: "4px",
                    background:
                      d.assetType === "ETF"
                        ? "rgba(99,102,241,0.2)"
                        : "rgba(6,182,212,0.2)",
                    color: d.assetType === "ETF" ? "#a5b4fc" : "#67e8f9",
                  }}
                >
                  {d.assetType === "ETF" ? "ETF" : "STOCK"}
                </span>
              </div>
              <div style={{ fontSize: "11px", opacity: 0.7 }}>
                {d.name} · {d.sector}
              </div>
            </div>
          </div>

          <div style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
            <div style={{ fontSize: "18px", fontWeight: 700 }}>
              {fmtCurrency(d.price, d.currency)}
            </div>
            <div
              style={{
                fontSize: "12px",
                fontWeight: 600,
                color: pos ? "#10b981" : "#f43f5e",
              }}
            >
              {d.change >= 0 ? "+" : ""}
              {d.change.toFixed(2)} ({fmtPct(d.changePercent)})
            </div>
          </div>
        </div>

        <div style={{ ...cardStyle, padding: "10px", marginBottom: "12px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "6px",
            }}
          >
            <div style={{ display: "flex", gap: "4px" }}>
              {ranges.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => openDetail(d.symbol, r)}
                  style={{
                    padding: "3px 8px",
                    borderRadius: "6px",
                    border: "1px solid var(--color-border-primary, #334155)",
                    background:
                      d.range === r
                        ? "rgba(6,182,212,0.2)"
                        : "transparent",
                    color: d.range === r ? "#67e8f9" : "inherit",
                    fontSize: "11px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {r.toUpperCase()}
                </button>
              ))}
            </div>
            {loading && (
              <span style={{ fontSize: "11px", opacity: 0.6 }}>Updating...</span>
            )}
          </div>
          <MiniChart points={d.chart} positive={pos} />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: "8px",
            marginBottom: "12px",
          }}
        >
          {[
            {
              label: d.assetType === "ETF" ? "Net Assets" : "Market Cap",
              value: fmtCompact(d.totalAssets ?? d.marketCap, "$"),
            },
            {
              label: "P/E (TTM)",
              value: d.peRatio !== null ? d.peRatio.toFixed(2) : "—",
            },
            {
              label: "Div Yield",
              value:
                d.dividendYield !== null
                  ? `${d.dividendYield.toFixed(2)}%`
                  : "—",
            },
            { label: "Volume", value: fmtCompact(d.volume) },
            {
              label: "52W Range",
              value:
                d.fiftyTwoWeekLow !== null && d.fiftyTwoWeekHigh !== null
                  ? `${d.fiftyTwoWeekLow.toFixed(0)}–${d.fiftyTwoWeekHigh.toFixed(0)}`
                  : "—",
            },
            {
              label: d.assetType === "ETF" ? "Expense Ratio" : "Beta",
              value:
                d.assetType === "ETF"
                  ? d.expenseRatio !== null
                    ? `${d.expenseRatio.toFixed(2)}%`
                    : "—"
                  : d.beta !== null
                    ? d.beta.toFixed(2)
                    : "—",
            },
          ].map((m) => (
            <div key={m.label} style={{ ...cardStyle, padding: "8px 10px" }}>
              <div style={{ fontSize: "10px", opacity: 0.65 }}>{m.label}</div>
              <div
                style={{
                  fontWeight: 600,
                  marginTop: "2px",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {m.value}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
          {app?.getHostCapabilities()?.message && (
            <button
              type="button"
              onClick={() =>
                app.sendMessage({
                  role: "user",
                  content: [
                    {
                      type: "text",
                      text: `Analyze ${d.symbol} (${d.name}) at ${fmtCurrency(d.price)} (${fmtPct(d.changePercent)}).`,
                    },
                  ],
                })
              }
              style={{
                ...cardStyle,
                padding: "6px 12px",
                cursor: "pointer",
                color: "inherit",
                fontSize: "12px",
                fontWeight: 500,
              }}
            >
              Ask Claude to Analyze
            </button>
          )}
          <button
            type="button"
            onClick={() => openWebUrl(payload.webUrl)}
            style={{
              padding: "6px 12px",
              borderRadius: "8px",
              border: "none",
              background: "linear-gradient(90deg, #06b6d4, #4f46e5)",
              color: "#fff",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Open in Web Screener ↗
          </button>
        </div>
      </div>
    );
  }

  const isSearch = payload.view === "search";
  const items = isSearch ? payload.items : payload.screener.items;
  const activeFilter: ScreenerFilter = isSearch ? {} : payload.filter;
  const hasMarketCap = items.some((i) => i.marketCap !== null);
  const hasPe = items.some((i) => i.peRatio !== null);
  const hasDividend = items.some((i) => i.dividendYield !== null);

  const toggleSort = (field: SortField) => {
    if (isSearch) return;
    runScreenQuery({
      ...activeFilter,
      sortBy: field,
      sortDir:
        activeFilter.sortBy === field && activeFilter.sortDir === "desc"
          ? "asc"
          : "desc",
    });
  };

  return (
    <div style={containerStyle}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "8px",
          marginBottom: "10px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: "15px" }}>
            {isSearch
              ? `Yahoo Finance Search: "${payload.query}"`
              : "PulseScreener · Live Yahoo Finance"}
          </div>
          {!isSearch && (
            <div style={{ fontSize: "11px", opacity: 0.7 }}>
              {payload.screener.summary.totalMatched} matched · Avg{" "}
              {fmtPct(payload.screener.summary.avgChangePercent)}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => openWebUrl(payload.webUrl)}
          style={{
            padding: "5px 10px",
            borderRadius: "8px",
            border: "none",
            background: "linear-gradient(90deg, #06b6d4, #4f46e5)",
            color: "#fff",
            fontSize: "11px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Open Full Web UI ↗
        </button>
      </div>

      {!isSearch && (
        <div
          style={{
            display: "flex",
            gap: "6px",
            alignItems: "center",
            marginBottom: "10px",
            flexWrap: "wrap",
          }}
        >
          {(["all", "stock", "etf"] as const).map((t) => {
            const active = (activeFilter.type ?? "all") === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => runScreenQuery({ ...activeFilter, type: t })}
                style={{
                  padding: "4px 10px",
                  borderRadius: "7px",
                  border: "1px solid var(--color-border-primary, #334155)",
                  background: active ? "rgba(6,182,212,0.2)" : "transparent",
                  color: active ? "#67e8f9" : "inherit",
                  fontSize: "11px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {t === "all" ? "All" : t === "stock" ? "Stocks" : "ETFs"}
              </button>
            );
          })}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runScreenQuery({
                ...activeFilter,
                search: searchInput.trim() || undefined,
              });
            }}
            style={{ marginLeft: "auto", display: "flex", gap: "4px" }}
          >
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Filter ticker..."
              style={{
                padding: "4px 8px",
                borderRadius: "6px",
                border: "1px solid var(--color-border-primary, #334155)",
                background: "var(--color-background-secondary, #111827)",
                color: "inherit",
                fontSize: "11px",
                width: "120px",
              }}
            />
          </form>
        </div>
      )}

      <div style={{ ...cardStyle, overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "12px",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <thead>
            <tr
              style={{
                borderBottom: "1px solid var(--color-border-primary, #1f2937)",
                textAlign: "left",
                fontSize: "11px",
                opacity: 0.7,
              }}
            >
              <th
                style={{ padding: "8px 10px", cursor: "pointer" }}
                onClick={() => toggleSort("symbol")}
              >
                Ticker
              </th>
              <th
                style={{ padding: "8px 8px", textAlign: "right", cursor: "pointer" }}
                onClick={() => toggleSort("price")}
              >
                Price
              </th>
              <th
                style={{ padding: "8px 8px", textAlign: "right", cursor: "pointer" }}
                onClick={() => toggleSort("changePercent")}
              >
                Change
              </th>
              {hasMarketCap && (
                <th
                  style={{ padding: "8px 8px", textAlign: "right", cursor: "pointer" }}
                  onClick={() => toggleSort("marketCap")}
                >
                  Mkt Cap
                </th>
              )}
              {hasPe && (
                <th
                  style={{ padding: "8px 8px", textAlign: "right", cursor: "pointer" }}
                  onClick={() => toggleSort("peRatio")}
                >
                  P/E
                </th>
              )}
              {hasDividend && (
                <th
                  style={{ padding: "8px 10px", textAlign: "right", cursor: "pointer" }}
                  onClick={() => toggleSort("dividendYield")}
                >
                  Div %
                </th>
              )}
              <th
                style={{ padding: "8px 10px", textAlign: "right", cursor: "pointer" }}
                onClick={() => toggleSort("volume")}
              >
                Volume
              </th>
            </tr>
          </thead>
          <tbody>
            {items.slice(0, 20).map((item) => {
              const pos = item.changePercent >= 0;
              return (
                <tr
                  key={item.symbol}
                  onClick={() => openDetail(item.symbol)}
                  style={{
                    borderBottom:
                      "1px solid var(--color-border-primary, #1f2937)",
                    cursor: "pointer",
                  }}
                >
                  <td style={{ padding: "7px 10px" }}>
                    <div style={{ fontWeight: 600 }}>
                      {item.symbol}{" "}
                      <span style={{ fontSize: "10px", opacity: 0.6 }}>
                        {item.assetType === "ETF" ? "ETF" : ""}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: "10px",
                        opacity: 0.65,
                        maxWidth: "150px",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.name}
                    </div>
                  </td>
                  <td style={{ padding: "7px 8px", textAlign: "right" }}>
                    {fmtCurrency(item.price, item.currency)}
                  </td>
                  <td
                    style={{
                      padding: "7px 8px",
                      textAlign: "right",
                      fontWeight: 600,
                      color: pos ? "#10b981" : "#f43f5e",
                    }}
                  >
                    {fmtPct(item.changePercent)}
                  </td>
                  {hasMarketCap && (
                    <td style={{ padding: "7px 8px", textAlign: "right" }}>
                      {fmtCompact(item.marketCap, "$")}
                    </td>
                  )}
                  {hasPe && (
                    <td style={{ padding: "7px 8px", textAlign: "right" }}>
                      {item.peRatio !== null ? item.peRatio.toFixed(1) : "—"}
                    </td>
                  )}
                  {hasDividend && (
                    <td style={{ padding: "7px 10px", textAlign: "right" }}>
                      {item.dividendYield !== null
                        ? `${item.dividendYield.toFixed(2)}%`
                        : "—"}
                    </td>
                  )}
                  <td style={{ padding: "7px 10px", textAlign: "right", opacity: 0.8 }}>
                    {fmtCompact(item.volume)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {loading && (
        <div style={{ marginTop: "8px", fontSize: "11px", opacity: 0.7 }}>
          Refreshing live quotes...
        </div>
      )}
    </div>
  );
}
