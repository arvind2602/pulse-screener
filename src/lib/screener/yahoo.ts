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
  if (!forceRefresh && universeCache.items.length > 0 && now < universeCache.expiresAt) {
    return { items: universeCache.items, updatedAt: universeCache.updatedAt };
  }

  if (inFlightUniverse) {
    return inFlightUniverse;
  }

  inFlightUniverse = (async () => {
    try {
      const symbols = DEFAULT_UNIVERSE.map((u) => u.symbol);
      const chunks = chunkArray(symbols, 35);
      const results = await Promise.allSettled(
        chunks.map((batch) => yahooFinance.quote(batch)),
      );

      const items: ScreenerItem[] = [];
      for (const res of results) {
        if (res.status === "fulfilled" && Array.isArray(res.value)) {
          for (const quote of res.value) {
            if (quote && typeof quote === "object" && "symbol" in quote) {
              items.push(
                mapQuoteToScreenerItem(quote as unknown as Record<string, unknown>),
              );
            }
          }
        }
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

  if (quoteResult.status !== "fulfilled" || !quoteResult.value) {
    throw new Error(`Ticker "${symbol}" not found on Yahoo Finance`);
  }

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
    forwardPe:
      typeof qRaw.forwardPE === "number" ? qRaw.forwardPE : null,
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

  const res = await yahooFinance.search(trimmed, {
    quotesCount: 12,
    newsCount: 0,
  });

  const candidates = (res.quotes ?? [])
    .filter(
      (q) =>
        Boolean(q && typeof q === "object" && "symbol" in q) &&
        "quoteType" in q &&
        (q.quoteType === "EQUITY" || q.quoteType === "ETF"),
    )
    .map((q) => q as unknown as Record<string, unknown>);

  const symbols = candidates
    .map((c) => String(c.symbol))
    .slice(0, 10);

  let quoteMap = new Map<string, ScreenerItem>();
  if (symbols.length > 0) {
    try {
      const liveQuotes = await yahooFinance.quote(symbols);
      if (Array.isArray(liveQuotes)) {
        quoteMap = new Map(
          liveQuotes.map((lq) => {
            const item = mapQuoteToScreenerItem(
              lq as unknown as Record<string, unknown>,
            );
            return [item.symbol, item];
          }),
        );
      }
    } catch {
      // Fallback to search metadata if batch quote fails
    }
  }

  const items: SearchResultItem[] = candidates.slice(0, 10).map((c) => {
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
