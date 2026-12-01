import { NextRequest, NextResponse } from "next/server";
import { searchYahooTickers } from "@/lib/screener/yahoo";

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q") ?? "";
    if (!q.trim()) {
      return NextResponse.json({ results: [] });
    }
    const results = await searchYahooTickers(q);
    return NextResponse.json({ results });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Search failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
