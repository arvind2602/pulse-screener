import { NextRequest, NextResponse } from "next/server";
import type { ScreenerFilter, SortDirection, SortField } from "@/lib/screener/types";
import { getScreenerData } from "@/lib/screener/yahoo";

function parseOptionalNumber(val: string | null): number | undefined {
  if (!val || val.trim() === "") return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}

const VALID_SORT_FIELDS = new Set<SortField>([
  "marketCap",
  "price",
  "changePercent",
  "volume",
  "peRatio",
  "dividendYield",
  "symbol",
]);

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const rawType = sp.get("type");
    const type: ScreenerFilter["type"] =
      rawType === "stock" || rawType === "etf" ? rawType : "all";

    const rawSortBy = sp.get("sortBy") as SortField | null;
    const sortBy: SortField =
      rawSortBy && VALID_SORT_FIELDS.has(rawSortBy) ? rawSortBy : "marketCap";

    const rawSortDir = sp.get("sortDir");
    const sortDir: SortDirection = rawSortDir === "asc" ? "asc" : "desc";

    const filter: ScreenerFilter = {
      type,
      sector: sp.get("sector") ?? undefined,
      search: sp.get("search") ?? undefined,
      minPrice: parseOptionalNumber(sp.get("minPrice")),
      maxPrice: parseOptionalNumber(sp.get("maxPrice")),
      minMarketCap: parseOptionalNumber(sp.get("minMarketCap")),
      maxMarketCap: parseOptionalNumber(sp.get("maxMarketCap")),
      minPe: parseOptionalNumber(sp.get("minPe")),
      maxPe: parseOptionalNumber(sp.get("maxPe")),
      minDividendYield: parseOptionalNumber(sp.get("minDividendYield")),
      minChangePercent: parseOptionalNumber(sp.get("minChangePercent")),
      maxChangePercent: parseOptionalNumber(sp.get("maxChangePercent")),
      sortBy,
      sortDir,
      limit: parseOptionalNumber(sp.get("limit")) ?? 120,
      offset: parseOptionalNumber(sp.get("offset")) ?? 0,
    };

    const forceRefresh = sp.get("refresh") === "1";
    const data = await getScreenerData(filter, forceRefresh);
    return NextResponse.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load screener data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
