import type {
  ScreenerFilter,
  ScreenerItem,
  ScreenerResponse,
  SortField,
} from "./types";

function getSortableValue(item: ScreenerItem, field: SortField): number | string {
  switch (field) {
    case "symbol":
      return item.symbol;
    case "price":
      return item.price ?? 0;
    case "changePercent":
      return item.changePercent ?? 0;
    case "marketCap":
      return item.marketCap ?? -1;
    case "peRatio":
      return item.peRatio ?? Number.POSITIVE_INFINITY;
    case "dividendYield":
      return item.dividendYield ?? -1;
    case "volume":
      return item.volume ?? -1;
  }
}

export function applyScreenerFilter(
  allItems: ScreenerItem[],
  filter: ScreenerFilter = {},
  updatedAt = new Date().toISOString(),
): ScreenerResponse {
  const {
    type = "all",
    sector,
    search,
    minPrice,
    maxPrice,
    minMarketCap,
    maxMarketCap,
    minPe,
    maxPe,
    minDividendYield,
    minChangePercent,
    maxChangePercent,
    sortBy = "marketCap",
    sortDir = "desc",
    limit = 100,
    offset = 0,
  } = filter;

  const searchLower = search?.trim().toLowerCase() ?? "";
  const sectorLower = sector?.trim().toLowerCase() ?? "";

  const filtered = allItems.filter((item) => {
    if (type === "stock" && item.assetType !== "EQUITY") return false;
    if (type === "etf" && item.assetType !== "ETF") return false;

    if (sectorLower && sectorLower !== "all") {
      if (item.sector.toLowerCase() !== sectorLower) return false;
    }

    if (searchLower) {
      const matchSymbol = item.symbol.toLowerCase().includes(searchLower);
      const matchName = item.name.toLowerCase().includes(searchLower);
      const matchSector = item.sector.toLowerCase().includes(searchLower);
      if (!matchSymbol && !matchName && !matchSector) return false;
    }

    if (minPrice !== undefined && item.price < minPrice) return false;
    if (maxPrice !== undefined && item.price > maxPrice) return false;

    if (minMarketCap !== undefined && (item.marketCap ?? 0) < minMarketCap) {
      return false;
    }
    if (
      maxMarketCap !== undefined &&
      (item.marketCap === null || item.marketCap > maxMarketCap)
    ) {
      return false;
    }

    if (minPe !== undefined && (item.peRatio === null || item.peRatio < minPe)) {
      return false;
    }
    if (maxPe !== undefined && (item.peRatio === null || item.peRatio > maxPe)) {
      return false;
    }

    if (
      minDividendYield !== undefined &&
      (item.dividendYield ?? 0) < minDividendYield
    ) {
      return false;
    }

    if (
      minChangePercent !== undefined &&
      item.changePercent < minChangePercent
    ) {
      return false;
    }
    if (
      maxChangePercent !== undefined &&
      item.changePercent > maxChangePercent
    ) {
      return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const valA = getSortableValue(a, sortBy);
    const valB = getSortableValue(b, sortBy);

    if (typeof valA === "string" && typeof valB === "string") {
      return sortDir === "asc"
        ? valA.localeCompare(valB)
        : valB.localeCompare(valA);
    }

    const numA = Number(valA);
    const numB = Number(valB);
    return sortDir === "asc" ? numA - numB : numB - numA;
  });

  const paginated = sorted.slice(offset, offset + limit);

  const avgChangePercent =
    filtered.length > 0
      ? filtered.reduce((sum, item) => sum + item.changePercent, 0) /
        filtered.length
      : 0;

  let topGainer: { symbol: string; changePercent: number } | null = null;
  let topLoser: { symbol: string; changePercent: number } | null = null;

  for (const item of filtered) {
    if (!topGainer || item.changePercent > topGainer.changePercent) {
      topGainer = { symbol: item.symbol, changePercent: item.changePercent };
    }
    if (!topLoser || item.changePercent < topLoser.changePercent) {
      topLoser = { symbol: item.symbol, changePercent: item.changePercent };
    }
  }

  const sectors = Array.from(new Set(allItems.map((i) => i.sector))).sort();

  return {
    items: paginated,
    summary: {
      totalUniverse: allItems.length,
      totalMatched: filtered.length,
      avgChangePercent,
      topGainer,
      topLoser,
      sectors,
    },
    updatedAt,
    source: "yahoo-finance",
  };
}
