import { NextRequest, NextResponse } from "next/server";
import type { ChartRange } from "@/lib/screener/types";
import { fetchTickerDetail } from "@/lib/screener/yahoo";

const VALID_RANGES = new Set<ChartRange>(["1d", "5d", "1mo", "6mo", "1y", "5y"]);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ symbol: string }> },
) {
  try {
    const { symbol } = await context.params;
    const rawRange = request.nextUrl.searchParams.get("range") as ChartRange | null;
    const range: ChartRange =
      rawRange && VALID_RANGES.has(rawRange) ? rawRange : "1mo";

    const detail = await fetchTickerDetail(symbol, range);
    return NextResponse.json(detail);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load ticker detail";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
