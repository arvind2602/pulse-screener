import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyScreenerFilter } from "../filter";
import type { ScreenerItem } from "../types";

const MOCK_ITEMS: ScreenerItem[] = [
  {
    symbol: "AAPL",
    name: "Apple Inc.",
    assetType: "EQUITY",
    sector: "Technology",
    exchange: "NMS",
    currency: "USD",
    price: 220,
    change: 3.2,
    changePercent: 1.48,
    marketCap: 3_400_000_000_000,
    peRatio: 34,
    dividendYield: 0.45,
    volume: 52_000_000,
    avgVolume: 50_000_000,
    fiftyTwoWeekLow: 164,
    fiftyTwoWeekHigh: 237,
  },
  {
    symbol: "SCHD",
    name: "Schwab U.S. Dividend Equity ETF",
    assetType: "ETF",
    sector: "Dividend & Income ETF",
    exchange: "PCX",
    currency: "USD",
    price: 28,
    change: -0.15,
    changePercent: -0.53,
    marketCap: null,
    peRatio: 16,
    dividendYield: 3.48,
    volume: 12_000_000,
    avgVolume: 10_000_000,
    fiftyTwoWeekLow: 24,
    fiftyTwoWeekHigh: 30,
  },
  {
    symbol: "NVDA",
    name: "NVIDIA Corporation",
    assetType: "EQUITY",
    sector: "Technology",
    exchange: "NMS",
    currency: "USD",
    price: 135,
    change: 5.5,
    changePercent: 4.25,
    marketCap: 3_300_000_000_000,
    peRatio: 55,
    dividendYield: 0.03,
    volume: 240_000_000,
    avgVolume: 210_000_000,
    fiftyTwoWeekLow: 60,
    fiftyTwoWeekHigh: 152,
  },
];

describe("applyScreenerFilter", () => {
  it("filters by asset type (stock vs etf)", () => {
    const stocks = applyScreenerFilter(MOCK_ITEMS, { type: "stock" });
    assert.equal(stocks.items.length, 2);
    assert.ok(stocks.items.every((i) => i.assetType === "EQUITY"));

    const etfs = applyScreenerFilter(MOCK_ITEMS, { type: "etf" });
    assert.equal(etfs.items.length, 1);
    assert.equal(etfs.items[0].symbol, "SCHD");
  });

  it("filters by maxPe and minDividendYield", () => {
    const valueIncome = applyScreenerFilter(MOCK_ITEMS, {
      maxPe: 20,
      minDividendYield: 2,
    });
    assert.equal(valueIncome.items.length, 1);
    assert.equal(valueIncome.items[0].symbol, "SCHD");
  });

  it("sorts by changePercent descending and computes summary", () => {
    const res = applyScreenerFilter(MOCK_ITEMS, {
      sortBy: "changePercent",
      sortDir: "desc",
    });
    assert.equal(res.items[0].symbol, "NVDA");
    assert.equal(res.summary.topGainer?.symbol, "NVDA");
    assert.equal(res.summary.topLoser?.symbol, "SCHD");
    assert.equal(res.summary.totalMatched, 3);
  });
});
