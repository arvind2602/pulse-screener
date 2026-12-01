import yahooFinance from "yahoo-finance2";
import { applyScreenerFilter } from "./filter";
import type {
  AssetType,
  ChartPoint,
  ChartRange,
  ScreenerFilter,
  ScreenerItem,
  ScreenerResponse,
  SearchResultItem,
  TickerDetail,
} from "./types";
import { DEFAULT_UNIVERSE, UNIVERSE_MAP } from "./universe";

try {
  yahooFinance.suppressNotices(["yahooSurvey"]);
} catch {
  // Ignore if unsupported in current yahoo-finance2 version
}

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "application/json",
};

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const QUOTE_TTL_MS = 60_000;
const DETAIL_TTL_MS = 5 * 60_000;
const SEARCH_TTL_MS = 10 * 60_000;

const universeCache: {
  items: ScreenerItem[];
  updatedAt: string;
  expiresAt: number;
} = {
  items: [],
  updatedAt: "",
  expiresAt: 0,
};

let inFlightUniverse: Promise<{ items: ScreenerItem[]; updatedAt: string }> | null =
  null;

const detailCache = new Map<string, CacheEntry<TickerDetail>>();
const searchCache = new Map<string, CacheEntry<SearchResultItem[]>>();

function normalizeAssetType(quoteType?: string, symbol?: string): AssetType {
  if (quoteType === "ETF") return "ETF";
  if (symbol && UNIVERSE_MAP.get(symbol)?.assetType === "ETF") return "ETF";
  return "EQUITY";
}

function mapQuoteToScreenerItem(q: Record<string, unknown>): ScreenerItem {
  const symbol = String(q.symbol ?? "");
  const universeEntry = UNIVERSE_MAP.get(symbol);
  const assetType = normalizeAssetType(
    typeof q.quoteType === "string" ? q.quoteType : undefined,
    symbol,
  );

  const rawTrailingYield =
    typeof q.trailingAnnualDividendYield === "number"
      ? q.trailingAnnualDividendYield * 100
      : null;
  const rawDividendYield =
    typeof q.dividendYield === "number" ? q.dividendYield : null;

  const dividendYield =
    rawTrailingYield !== null
      ? Number(rawTrailingYield.toFixed(2))
      : rawDividendYield !== null
        ? Number(rawDividendYield.toFixed(2))
        : null;

  const sector =
    universeEntry?.sector ??
    (typeof q.sector === "string" && q.sector
      ? q.sector
      : assetType === "ETF"
        ? "ETF"
        : "Other");

  return {
    symbol,
    name: String(q.shortName ?? q.longName ?? symbol),
    assetType,
    sector,
    exchange: String(q.fullExchangeName ?? q.exchange ?? "US"),
    currency: String(q.currency ?? "USD"),
    price: typeof q.regularMarketPrice === "number" ? q.regularMarketPrice : 0,
    change:
      typeof q.regularMarketChange === "number" ? q.regularMarketChange : 0,
    changePercent:
      typeof q.regularMarketChangePercent === "number"
        ? q.regularMarketChangePercent
        : 0,
    marketCap: typeof q.marketCap === "number" ? q.marketCap : null,
    peRatio: typeof q.trailingPE === "number" ? q.trailingPE : null,
    dividendYield,
    volume:
      typeof q.regularMarketVolume === "number" ? q.regularMarketVolume : null,
    avgVolume:
      typeof q.averageDailyVolume3Month === "number"
        ? q.averageDailyVolume3Month
        : null,
    fiftyTwoWeekLow:
      typeof q.fiftyTwoWeekLow === "number" ? q.fiftyTwoWeekLow : null,
    fiftyTwoWeekHigh:
      typeof q.fiftyTwoWeekHigh === "number" ? q.fiftyTwoWeekHigh : null,
    marketState: typeof q.marketState === "string" ? q.marketState : undefined,
  };
}

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: Record<string, unknown>;
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
  };
}

async function fetchSingleChartJson(
  symbol: string,
  range: ChartRange = "1d",
  interval = "1d",
): Promise<{
  item: ScreenerItem;
  meta: Record<string, unknown>;
  points: ChartPoint[];
} | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol,
  )}?range=${range}&interval=${interval}`;

  const res = await fetch(url, {
    headers: BROWSER_HEADERS,
    cache: "no-store",
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok) return null;

  const json = (await res.json()) as YahooChartResponse;
  const result = json.chart?.result?.[0];
  const meta = result?.meta;
  if (!meta) return null;

  const sym = String(meta.symbol ?? symbol);
  const universeEntry = UNIVERSE_MAP.get(sym);
  const assetType = normalizeAssetType(
    typeof meta.instrumentType === "string" ? meta.instrumentType : undefined,
    sym,
  );

  const price =
    typeof meta.regularMarketPrice === "number" ? meta.regularMarketPrice : 0;
  const prevClose =
    typeof meta.chartPreviousClose === "number"
      ? meta.chartPreviousClose
      : typeof meta.previousClose === "number"
        ? meta.previousClose
        : price;
  const change = Number((price - prevClose).toFixed(2));
  const changePercent =
    typeof meta.regularMarketChangePercent === "number"
      ? Number(meta.regularMarketChangePercent.toFixed(2))
      : prevClose > 0
        ? Number((((price - prevClose) / prevClose) * 100).toFixed(2))
        : 0;

  const item: ScreenerItem = {
    symbol: sym,
    name: String(meta.shortName ?? meta.longName ?? sym),
    assetType,
    sector:
      universeEntry?.sector ?? (assetType === "ETF" ? "ETF" : "US Equity"),
    exchange: String(meta.fullExchangeName ?? meta.exchangeName ?? "US"),
    currency: String(meta.currency ?? "USD"),
    price,
    change,
    changePercent,
    marketCap: null,
    peRatio: null,
    dividendYield: null,
    volume:
      typeof meta.regularMarketVolume === "number"
        ? meta.regularMarketVolume
        : null,
    avgVolume: null,
    fiftyTwoWeekLow:
      typeof meta.fiftyTwoWeekLow === "number" ? meta.fiftyTwoWeekLow : null,
    fiftyTwoWeekHigh:
      typeof meta.fiftyTwoWeekHigh === "number" ? meta.fiftyTwoWeekHigh : null,
  };

  const timestamps = result.timestamp ?? [];
  const quoteSeries = result.indicators?.quote?.[0];
  const points: ChartPoint[] = [];

  for (let i = 0; i < timestamps.length; i++) {
    const close = quoteSeries?.close?.[i];
    if (typeof close === "number" && Number.isFinite(close)) {
      const dt = new Date(timestamps[i] * 1000);
      points.push({
        time:
          range === "1d" || range === "5d"
            ? dt.toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
            : dt.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: range === "5y" ? "2-digit" : undefined,
              }),
        timestamp: dt.getTime(),
        open: quoteSeries?.open?.[i] ?? null,
        high: quoteSeries?.high?.[i] ?? null,
        low: quoteSeries?.low?.[i] ?? null,
        close: Number(close.toFixed(2)),
        volume: quoteSeries?.volume?.[i] ?? null,
      });
    }
  }

  return { item, meta, points };
}

async function fetchQuotesViaChartApi(
  symbols: string[],
  concurrency = 15,
): Promise<ScreenerItem[]> {
  const items: ScreenerItem[] = [];
  for (let i = 0; i < symbols.length; i += concurrency) {
    const batch = symbols.slice(i, i + concurrency);
    const settled = await Promise.allSettled(
      batch.map((sym) => fetchSingleChartJson(sym, "1d", "1d")),
    );
    for (const res of settled) {
      if (res.status === "fulfilled" && res.value) {
        items.push(res.value.item);
      }
    }
  }
  return items;
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

export async function fetchUniverseQuotes(
  forceRefresh = false,
): Promise<{ items: ScreenerItem[]; updatedAt: string }> {
  const now = Date.now();
  if (
    !forceRefresh &&
    universeCache.items.length > 0 &&
    now < universeCache.expiresAt
  ) {
    return { items: universeCache.items, updatedAt: universeCache.updatedAt };
  }

  if (inFlightUniverse) {
    return inFlightUniverse;
  }

  inFlightUniverse = (async () => {
    try {
      const symbols = DEFAULT_UNIVERSE.map((u) => u.symbol);

      // Fast, crumb-free primary via Yahoo v8 chart endpoint (<1.5s, resilient on Vercel)
      const chartItems = await fetchQuotesViaChartApi(symbols, 25);

      // Best-effort enrichment for marketCap, P/E, and dividendYield (capped at 2s)
      let items = chartItems;
      try {
        const chunks = chunkArray(symbols, 35);
        const quotePromise = Promise.allSettled(
          chunks.map((batch) => yahooFinance.quote(batch)),
        );
        const timeoutPromise = new Promise<null>((resolve) =>
          setTimeout(() => resolve(null), 2000),
        );
        const results = await Promise.race([quotePromise, timeoutPromise]);
        if (Array.isArray(results)) {
          const enriched = new Map<string, ScreenerItem>();
          for (const res of results) {
            if (res.status === "fulfilled" && Array.isArray(res.value)) {
              for (const quote of res.value) {
                if (quote && typeof quote === "object" && "symbol" in quote) {
                  const mapped = mapQuoteToScreenerItem(
                    quote as unknown as Record<string, unknown>,
                  );
                  enriched.set(mapped.symbol, mapped);
                }
              }
            }
          }
          if (enriched.size > 0) {
            items = chartItems.map((ci) => enriched.get(ci.symbol) ?? ci);
          }
        }
      } catch {
        // Keep chartItems if yahoo-finance2 quote endpoint rate-limits (429)
      }

      if (items.length > 0) {
        const updatedAt = new Date().toISOString();
        universeCache.items = items;
        universeCache.updatedAt = updatedAt;
        universeCache.expiresAt = Date.now() + QUOTE_TTL_MS;
        return { items, updatedAt };
      }

      if (universeCache.items.length > 0) {
        return { items: universeCache.items, updatedAt: universeCache.updatedAt };
      }

      throw new Error("Unable to fetch quotes from Yahoo Finance");
    } finally {
      inFlightUniverse = null;
    }
  })();

  return inFlightUniverse;
}

export async function getScreenerData(
  filter: ScreenerFilter = {},
  forceRefresh = false,
): Promise<ScreenerResponse> {
  const { items, updatedAt } = await fetchUniverseQuotes(forceRefresh);
  return applyScreenerFilter(items, filter, updatedAt);
}

function getRangeConfig(range: ChartRange): {
  period1: Date;
  interval: "5m" | "15m" | "1h" | "1d" | "1wk";
} {
  const now = new Date();
  const period1 = new Date(now);

  switch (range) {
    case "1d":
      period1.setDate(now.getDate() - 1);
      return { period1, interval: "5m" };
    case "5d":
      period1.setDate(now.getDate() - 5);
      return { period1, interval: "15m" };
    case "1mo":
      period1.setMonth(now.getMonth() - 1);
      return { period1, interval: "1d" };
    case "6mo":
      period1.setMonth(now.getMonth() - 6);
      return { period1, interval: "1d" };
    case "1y":
      period1.setFullYear(now.getFullYear() - 1);
      return { period1, interval: "1d" };
    case "5y":
      period1.setFullYear(now.getFullYear() - 5);
      return { period1, interval: "1wk" };
  }
}

export async function fetchTickerDetail(
  rawSymbol: string,
  range: ChartRange = "1mo",
): Promise<TickerDetail> {
  const symbol = rawSymbol.trim().toUpperCase();
  const cacheKey = `${symbol}:${range}`;
  const cached = detailCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  const { period1, interval } = getRangeConfig(range);

  const [quoteResult, summaryResult, chartResult] = await Promise.allSettled([
    yahooFinance.quote(symbol),
    yahooFinance.quoteSummary(symbol, {
      modules: [
        "summaryProfile",
        "summaryDetail",
        "defaultKeyStatistics",
        "fundProfile",
      ],
    }),
    yahooFinance.chart(symbol, {
      period1,
      interval,
    }),
  ]);

  if (quoteResult.status === "fulfilled" && quoteResult.value) {
    const base = mapQuoteToScreenerItem(
      quoteResult.value as unknown as Record<string, unknown>,
    );

    const qRaw = quoteResult.value as unknown as Record<string, unknown>;
    const summaryData =
      summaryResult.status === "fulfilled" ? summaryResult.value : null;

    const summaryProfile = summaryData?.summaryProfile as
      | Record<string, unknown>
      | undefined;
    const summaryDetail = summaryData?.summaryDetail as
      | Record<string, unknown>
      | undefined;
    const keyStats = summaryData?.defaultKeyStatistics as
      | Record<string, unknown>
      | undefined;
    const fundProfile = summaryData?.fundProfile as
      | Record<string, unknown>
      | undefined;

    const chartPoints: ChartPoint[] = [];
    if (chartResult.status === "fulfilled" && chartResult.value?.quotes) {
      for (const pt of chartResult.value.quotes) {
        if (typeof pt.close === "number" && pt.date) {
          const dt = new Date(pt.date);
          chartPoints.push({
            time:
              range === "1d" || range === "5d"
                ? dt.toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : dt.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: range === "5y" ? "2-digit" : undefined,
                  }),
            timestamp: dt.getTime(),
            open: typeof pt.open === "number" ? pt.open : null,
            high: typeof pt.high === "number" ? pt.high : null,
            low: typeof pt.low === "number" ? pt.low : null,
            close: Number(pt.close.toFixed(2)),
            volume: typeof pt.volume === "number" ? pt.volume : null,
          });
        }
      }
    }

    const feesExpenses = fundProfile?.feesExpensesInvestment as
      | Record<string, unknown>
      | undefined;

    const detail: TickerDetail = {
      ...base,
      sector:
        typeof summaryProfile?.sector === "string" && summaryProfile.sector
          ? summaryProfile.sector
          : base.sector,
      summary:
        typeof summaryProfile?.longBusinessSummary === "string"
          ? summaryProfile.longBusinessSummary
          : typeof keyStats?.fundInceptionDate === "string"
            ? `${base.name} (${base.symbol}) — Exchange Traded Fund.`
            : null,
      beta:
        typeof summaryDetail?.beta === "number"
          ? summaryDetail.beta
          : typeof keyStats?.beta3Year === "number"
            ? keyStats.beta3Year
            : null,
      eps:
        typeof qRaw.epsTrailingTwelveMonths === "number"
          ? qRaw.epsTrailingTwelveMonths
          : null,
      forwardPe: typeof qRaw.forwardPE === "number" ? qRaw.forwardPE : null,
      dayLow:
        typeof qRaw.regularMarketDayLow === "number"
          ? qRaw.regularMarketDayLow
          : null,
      dayHigh:
        typeof qRaw.regularMarketDayHigh === "number"
          ? qRaw.regularMarketDayHigh
          : null,
      open:
        typeof qRaw.regularMarketOpen === "number"
          ? qRaw.regularMarketOpen
          : null,
      previousClose:
        typeof qRaw.regularMarketPreviousClose === "number"
          ? qRaw.regularMarketPreviousClose
          : null,
      expenseRatio:
        typeof feesExpenses?.annualReportExpenseRatio === "number"
          ? Number((feesExpenses.annualReportExpenseRatio * 100).toFixed(2))
          : null,
      totalAssets:
        typeof summaryDetail?.totalAssets === "number"
          ? summaryDetail.totalAssets
          : typeof keyStats?.totalAssets === "number"
            ? keyStats.totalAssets
            : null,
      website:
        typeof summaryProfile?.website === "string"
          ? summaryProfile.website
          : null,
      range,
      chart: chartPoints,
      updatedAt: new Date().toISOString(),
    };

    detailCache.set(cacheKey, {
      data: detail,
      expiresAt: Date.now() + DETAIL_TTL_MS,
    });
    return detail;
  }

  // Fallback: direct Yahoo v8 chart endpoint
  const chartFallback = await fetchSingleChartJson(symbol, range, interval);
  if (!chartFallback) {
    throw new Error(`Ticker "${symbol}" not found on Yahoo Finance`);
  }

  const { item, meta, points } = chartFallback;
  const detail: TickerDetail = {
    ...item,
    summary: null,
    beta: null,
    eps: null,
    forwardPe: null,
    dayLow:
      typeof meta.regularMarketDayLow === "number"
        ? meta.regularMarketDayLow
        : null,
    dayHigh:
      typeof meta.regularMarketDayHigh === "number"
        ? meta.regularMarketDayHigh
        : null,
    open: null,
    previousClose:
      typeof meta.chartPreviousClose === "number"
        ? meta.chartPreviousClose
        : null,
    expenseRatio: null,
    totalAssets: null,
    website: null,
    range,
    chart: points,
    updatedAt: new Date().toISOString(),
  };

  detailCache.set(cacheKey, {
    data: detail,
    expiresAt: Date.now() + DETAIL_TTL_MS,
  });

  return detail;
}

export async function searchYahooTickers(
  query: string,
): Promise<SearchResultItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const cacheKey = trimmed.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  const searchRes = await fetch(
    `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
      trimmed,
    )}&quotesCount=12&newsCount=0`,
    { headers: BROWSER_HEADERS, cache: "no-store" },
  );

  if (!searchRes.ok) {
    throw new Error(`Yahoo Finance search failed (${searchRes.status})`);
  }

  const resJson = (await searchRes.json()) as {
    quotes?: Array<Record<string, unknown>>;
  };

  const candidates = (resJson.quotes ?? [])
    .filter(
      (q) =>
        Boolean(q && typeof q === "object" && "symbol" in q) &&
        (q.quoteType === "EQUITY" || q.quoteType === "ETF"),
    )
    .slice(0, 10);

  const symbols = candidates.map((c) => String(c.symbol));
  const quoteMap = new Map<string, ScreenerItem>();

  if (symbols.length > 0) {
    try {
      const liveQuotes = await yahooFinance.quote(symbols);
      if (Array.isArray(liveQuotes)) {
        for (const lq of liveQuotes) {
          const item = mapQuoteToScreenerItem(
            lq as unknown as Record<string, unknown>,
          );
          quoteMap.set(item.symbol, item);
        }
      }
    } catch {
      const fallbackItems = await fetchQuotesViaChartApi(symbols.slice(0, 6), 6);
      for (const item of fallbackItems) {
        quoteMap.set(item.symbol, item);
      }
    }
  }

  const items: SearchResultItem[] = candidates.map((c) => {
    const symbol = String(c.symbol);
    const live = quoteMap.get(symbol);
    return {
      symbol,
      name: live?.name ?? String(c.shortname ?? c.longname ?? symbol),
      assetType: c.quoteType === "ETF" ? "ETF" : "EQUITY",
      exchange: live?.exchange ?? String(c.exchDisp ?? c.exchange ?? "US"),
      sector:
        live?.sector ??
        (typeof c.sector === "string" ? c.sector : undefined),
      price: live?.price,
      changePercent: live?.changePercent,
    };
  });

  searchCache.set(cacheKey, {
    data: items,
    expiresAt: Date.now() + SEARCH_TTL_MS,
  });

  return items;
}
