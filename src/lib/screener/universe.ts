import type { AssetType } from "./types";

export interface UniverseEntry {
  symbol: string;
  assetType: AssetType;
  sector: string;
}

/**
 * Curated liquid universe of major US Stocks (S&P 500 / NASDAQ 100 leaders)
 * and top ETFs across Equity, Sector, Bond, Commodity, and Income categories.
 * Users can also dynamically search and inspect any ticker via Yahoo Finance.
 */
export const DEFAULT_UNIVERSE: UniverseEntry[] = [
  // Technology
  { symbol: "AAPL", assetType: "EQUITY", sector: "Technology" },
  { symbol: "MSFT", assetType: "EQUITY", sector: "Technology" },
  { symbol: "NVDA", assetType: "EQUITY", sector: "Technology" },
  { symbol: "AVGO", assetType: "EQUITY", sector: "Technology" },
  { symbol: "ORCL", assetType: "EQUITY", sector: "Technology" },
  { symbol: "CRM", assetType: "EQUITY", sector: "Technology" },
  { symbol: "AMD", assetType: "EQUITY", sector: "Technology" },
  { symbol: "ADBE", assetType: "EQUITY", sector: "Technology" },
  { symbol: "CSCO", assetType: "EQUITY", sector: "Technology" },
  { symbol: "INTC", assetType: "EQUITY", sector: "Technology" },
  { symbol: "QCOM", assetType: "EQUITY", sector: "Technology" },
  { symbol: "PLTR", assetType: "EQUITY", sector: "Technology" },
  { symbol: "NOW", assetType: "EQUITY", sector: "Technology" },
  { symbol: "MU", assetType: "EQUITY", sector: "Technology" },

  // Communication Services
  { symbol: "GOOGL", assetType: "EQUITY", sector: "Communication Services" },
  { symbol: "META", assetType: "EQUITY", sector: "Communication Services" },
  { symbol: "NFLX", assetType: "EQUITY", sector: "Communication Services" },
  { symbol: "DIS", assetType: "EQUITY", sector: "Communication Services" },
  { symbol: "TMUS", assetType: "EQUITY", sector: "Communication Services" },
  { symbol: "VZ", assetType: "EQUITY", sector: "Communication Services" },
  { symbol: "T", assetType: "EQUITY", sector: "Communication Services" },

  // Consumer Cyclical
  { symbol: "AMZN", assetType: "EQUITY", sector: "Consumer Cyclical" },
  { symbol: "TSLA", assetType: "EQUITY", sector: "Consumer Cyclical" },
  { symbol: "HD", assetType: "EQUITY", sector: "Consumer Cyclical" },
  { symbol: "MCD", assetType: "EQUITY", sector: "Consumer Cyclical" },
  { symbol: "NKE", assetType: "EQUITY", sector: "Consumer Cyclical" },
  { symbol: "SBUX", assetType: "EQUITY", sector: "Consumer Cyclical" },
  { symbol: "LOW", assetType: "EQUITY", sector: "Consumer Cyclical" },
  { symbol: "BKNG", assetType: "EQUITY", sector: "Consumer Cyclical" },

  // Consumer Defensive
  { symbol: "WMT", assetType: "EQUITY", sector: "Consumer Defensive" },
  { symbol: "COST", assetType: "EQUITY", sector: "Consumer Defensive" },
  { symbol: "PG", assetType: "EQUITY", sector: "Consumer Defensive" },
  { symbol: "KO", assetType: "EQUITY", sector: "Consumer Defensive" },
  { symbol: "PEP", assetType: "EQUITY", sector: "Consumer Defensive" },
  { symbol: "PM", assetType: "EQUITY", sector: "Consumer Defensive" },

  // Financial Services
  { symbol: "BRK-B", assetType: "EQUITY", sector: "Financial Services" },
  { symbol: "JPM", assetType: "EQUITY", sector: "Financial Services" },
  { symbol: "V", assetType: "EQUITY", sector: "Financial Services" },
  { symbol: "MA", assetType: "EQUITY", sector: "Financial Services" },
  { symbol: "BAC", assetType: "EQUITY", sector: "Financial Services" },
  { symbol: "GS", assetType: "EQUITY", sector: "Financial Services" },
  { symbol: "MS", assetType: "EQUITY", sector: "Financial Services" },
  { symbol: "BLK", assetType: "EQUITY", sector: "Financial Services" },
  { symbol: "AXP", assetType: "EQUITY", sector: "Financial Services" },
  { symbol: "SCHW", assetType: "EQUITY", sector: "Financial Services" },

  // Healthcare
  { symbol: "LLY", assetType: "EQUITY", sector: "Healthcare" },
  { symbol: "UNH", assetType: "EQUITY", sector: "Healthcare" },
  { symbol: "JNJ", assetType: "EQUITY", sector: "Healthcare" },
  { symbol: "ABBV", assetType: "EQUITY", sector: "Healthcare" },
  { symbol: "MRK", assetType: "EQUITY", sector: "Healthcare" },
  { symbol: "TMO", assetType: "EQUITY", sector: "Healthcare" },
  { symbol: "PFE", assetType: "EQUITY", sector: "Healthcare" },
  { symbol: "AMGN", assetType: "EQUITY", sector: "Healthcare" },

  // Energy
  { symbol: "XOM", assetType: "EQUITY", sector: "Energy" },
  { symbol: "CVX", assetType: "EQUITY", sector: "Energy" },
  { symbol: "COP", assetType: "EQUITY", sector: "Energy" },
  { symbol: "SLB", assetType: "EQUITY", sector: "Energy" },

  // Industrials
  { symbol: "GE", assetType: "EQUITY", sector: "Industrials" },
  { symbol: "CAT", assetType: "EQUITY", sector: "Industrials" },
  { symbol: "BA", assetType: "EQUITY", sector: "Industrials" },
  { symbol: "HON", assetType: "EQUITY", sector: "Industrials" },
  { symbol: "RTX", assetType: "EQUITY", sector: "Industrials" },
  { symbol: "UPS", assetType: "EQUITY", sector: "Industrials" },
  { symbol: "DE", assetType: "EQUITY", sector: "Industrials" },

  // Broad Market ETFs
  { symbol: "SPY", assetType: "ETF", sector: "Broad Market ETF" },
  { symbol: "VOO", assetType: "ETF", sector: "Broad Market ETF" },
  { symbol: "IVV", assetType: "ETF", sector: "Broad Market ETF" },
  { symbol: "VTI", assetType: "ETF", sector: "Broad Market ETF" },
  { symbol: "QQQ", assetType: "ETF", sector: "Broad Market ETF" },
  { symbol: "QQQM", assetType: "ETF", sector: "Broad Market ETF" },
  { symbol: "DIA", assetType: "ETF", sector: "Broad Market ETF" },
  { symbol: "IWM", assetType: "ETF", sector: "Broad Market ETF" },
  { symbol: "RSP", assetType: "ETF", sector: "Broad Market ETF" },

  // Dividend & Income ETFs
  { symbol: "SCHD", assetType: "ETF", sector: "Dividend & Income ETF" },
  { symbol: "VYM", assetType: "ETF", sector: "Dividend & Income ETF" },
  { symbol: "JEPI", assetType: "ETF", sector: "Dividend & Income ETF" },
  { symbol: "JEPQ", assetType: "ETF", sector: "Dividend & Income ETF" },

  // Sector & Thematic ETFs
  { symbol: "XLK", assetType: "ETF", sector: "Sector ETF" },
  { symbol: "XLF", assetType: "ETF", sector: "Sector ETF" },
  { symbol: "XLV", assetType: "ETF", sector: "Sector ETF" },
  { symbol: "XLE", assetType: "ETF", sector: "Sector ETF" },
  { symbol: "SMH", assetType: "ETF", sector: "Sector ETF" },
  { symbol: "SOXX", assetType: "ETF", sector: "Sector ETF" },
  { symbol: "ARKK", assetType: "ETF", sector: "Thematic ETF" },

  // International, Bond & Commodity ETFs
  { symbol: "VXUS", assetType: "ETF", sector: "International ETF" },
  { symbol: "EFA", assetType: "ETF", sector: "International ETF" },
  { symbol: "EEM", assetType: "ETF", sector: "International ETF" },
  { symbol: "TLT", assetType: "ETF", sector: "Bond ETF" },
  { symbol: "BND", assetType: "ETF", sector: "Bond ETF" },
  { symbol: "AGG", assetType: "ETF", sector: "Bond ETF" },
  { symbol: "GLD", assetType: "ETF", sector: "Commodity ETF" },
  { symbol: "SLV", assetType: "ETF", sector: "Commodity ETF" },
  { symbol: "IBIT", assetType: "ETF", sector: "Crypto ETF" },
];

export const UNIVERSE_MAP = new Map<string, UniverseEntry>(
  DEFAULT_UNIVERSE.map((entry) => [entry.symbol, entry]),
);
