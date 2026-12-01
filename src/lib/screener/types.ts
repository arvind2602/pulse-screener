export type AssetType = "EQUITY" | "ETF";

export type ChartRange = "1d" | "5d" | "1mo" | "6mo" | "1y" | "5y";

export type SortField =
  | "marketCap"
  | "price"
  | "changePercent"
  | "volume"
  | "peRatio"
  | "dividendYield"
  | "symbol";

export type SortDirection = "asc" | "desc";

export interface ScreenerItem {
  symbol: string;
  name: string;
  assetType: AssetType;
  sector: string;
  exchange: string;
  currency: string;
  price: number;
  change: number;
  changePercent: number;
  marketCap: number | null;
  peRatio: number | null;
  dividendYield: number | null;
  volume: number | null;
  avgVolume: number | null;
  fiftyTwoWeekLow: number | null;
  fiftyTwoWeekHigh: number | null;
  marketState?: string;
}

export interface ScreenerFilter {
  type?: "all" | "stock" | "etf";
  sector?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  minMarketCap?: number;
  maxMarketCap?: number;
  minPe?: number;
  maxPe?: number;
  minDividendYield?: number;
  minChangePercent?: number;
  maxChangePercent?: number;
  sortBy?: SortField;
  sortDir?: SortDirection;
  limit?: number;
  offset?: number;
}

export interface ScreenerSummary {
  totalUniverse: number;
  totalMatched: number;
  avgChangePercent: number;
  topGainer: { symbol: string; changePercent: number } | null;
  topLoser: { symbol: string; changePercent: number } | null;
  sectors: string[];
}

export interface ScreenerResponse {
  items: ScreenerItem[];
  summary: ScreenerSummary;
  updatedAt: string;
  source: "yahoo-finance";
}

export interface ChartPoint {
  time: string;
  timestamp: number;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number;
  volume: number | null;
}

export interface TickerDetail extends ScreenerItem {
  summary: string | null;
  beta: number | null;
  eps: number | null;
  forwardPe: number | null;
  dayLow: number | null;
  dayHigh: number | null;
  open: number | null;
  previousClose: number | null;
  expenseRatio: number | null;
  totalAssets: number | null;
  website: string | null;
  range: ChartRange;
  chart: ChartPoint[];
  updatedAt: string;
}

export interface SearchResultItem {
  symbol: string;
  name: string;
  assetType: AssetType;
  exchange: string;
  sector?: string;
  price?: number;
  changePercent?: number;
}
