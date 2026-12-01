import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  RESOURCE_MIME_TYPE,
  registerAppResource,
  registerAppTool,
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { formatCompactNumber, formatCurrency, formatPercent } from "../lib/format";
import type { ChartRange, ScreenerFilter } from "../lib/screener/types";
import {
  fetchTickerDetail,
  getScreenerData,
  searchYahooTickers,
} from "../lib/screener/yahoo";

const APP_RESOURCE_URI = "ui://screener/app.html";
const DEFAULT_WEB_BASE_URL =
  process.env.NEXT_PUBLIC_APP_URL ??
  (process.env.VERCEL
    ? "https://screener-one-delta.vercel.app"
    : "http://localhost:3000");

function loadMcpAppHtml(): string {
  const candidates = [
    path.resolve(process.cwd(), "dist/index.html"),
    path.resolve(process.cwd(), "dist/mcp-app.html"),
    path.resolve(__dirname, "../../dist/index.html"),
    path.resolve(__dirname, "../dist/index.html"),
  ];

  for (const filePath of candidates) {
    if (existsSync(filePath)) {
      return readFileSync(filePath, "utf8");
    }
  }

  return `<!doctype html>
<html>
  <body style="font-family:system-ui,sans-serif;padding:20px;background:#0b101b;color:#f1f5f9">
    <h3>PulseScreener MCP App not built yet</h3>
    <p>Run <code>npm run build:mcp-app</code> to generate <code>dist/mcp-app.html</code>.</p>
  </body>
</html>`;
}

const ScreenInputSchema = {
  type: z
    .enum(["all", "stock", "etf"])
    .optional()
    .describe("Filter by asset type: all, stock, or etf"),
  sector: z
    .string()
    .optional()
    .describe("Filter by sector or ETF category (e.g. Technology, Broad Market ETF)"),
  search: z
    .string()
    .optional()
    .describe("Filter by symbol or company/fund name"),
  minMarketCap: z
    .number()
    .optional()
    .describe("Minimum market capitalization in USD (e.g. 10000000000 for $10B)"),
  maxPe: z.number().optional().describe("Maximum trailing P/E ratio"),
  minDividendYield: z
    .number()
    .optional()
    .describe("Minimum dividend yield percentage (e.g. 2.5 for 2.5%)"),
  sortBy: z
    .enum([
      "marketCap",
      "price",
      "changePercent",
      "volume",
      "peRatio",
      "dividendYield",
      "symbol",
    ])
    .optional()
    .describe("Column to sort by"),
  sortDir: z.enum(["asc", "desc"]).optional().describe("Sort direction"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Max rows to return (default 20)"),
};

export function createScreenerMcpServer(): McpServer {
  const server = new McpServer({
    name: "pulse-screener",
    version: "1.0.0",
  });

  registerAppResource(
    server,
    "PulseScreener Interactive UI",
    APP_RESOURCE_URI,
    {
      description:
        "Interactive Stock & ETF Screener table and price chart UI powered by Yahoo Finance",
      mimeType: RESOURCE_MIME_TYPE,
    },
    async () => ({
      contents: [
        {
          uri: APP_RESOURCE_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: loadMcpAppHtml(),
          _meta: {
            ui: {
              prefersBorder: true,
            },
          },
        },
      ],
    }),
  );

  // 1. Model + App tool: Screen Stocks & ETFs
  registerAppTool(
    server,
    "screen_market",
    {
      title: "Screen Stocks & ETFs",
      description:
        "Screen live stocks and ETFs from Yahoo Finance with filters for asset type, sector, market cap, P/E ratio, and dividend yield. Renders an interactive screener UI inside Claude.",
      inputSchema: ScreenInputSchema,
      _meta: {
        ui: {
          resourceUri: APP_RESOURCE_URI,
        },
      },
    },
    async (args) => {
      const filter: ScreenerFilter = {
        type: args.type ?? "all",
        sector: args.sector,
        search: args.search,
        minMarketCap: args.minMarketCap,
        maxPe: args.maxPe,
        minDividendYield: args.minDividendYield,
        sortBy: args.sortBy ?? "marketCap",
        sortDir: args.sortDir ?? "desc",
        limit: args.limit ?? 20,
      };

      const screener = await getScreenerData(filter);
      const webUrl =
        filter.type && filter.type !== "all"
          ? `${DEFAULT_WEB_BASE_URL}/?type=${filter.type}`
          : DEFAULT_WEB_BASE_URL;

      const lines = screener.items
        .slice(0, 12)
        .map(
          (i) =>
            `- **${i.symbol}** (${i.name}): ${formatCurrency(i.price, i.currency)} (${formatPercent(i.changePercent)}), MktCap ${formatCompactNumber(i.marketCap, "$")}, P/E ${i.peRatio?.toFixed(1) ?? "—"}, Div ${i.dividendYield !== null ? `${i.dividendYield.toFixed(2)}%` : "—"}`,
        );

      return {
        content: [
          {
            type: "text",
            text: `Matched **${screener.summary.totalMatched}** assets from Yahoo Finance (avg move ${formatPercent(screener.summary.avgChangePercent)}).\n\n${lines.join("\n")}\n\nOpen full web screener: ${webUrl}`,
          },
        ],
        structuredContent: {
          view: "screener",
          screener,
          filter,
          webUrl,
        },
      };
    },
  );

  // 2. Model + App tool: Ticker Detail & Chart
  registerAppTool(
    server,
    "get_quote_detail",
    {
      title: "Get Stock or ETF Quote & Chart",
      description:
        "Fetch live Yahoo Finance quote, fundamentals, and historical price chart for any stock or ETF symbol (e.g. AAPL, NVDA, SPY, VOO, RELIANCE.NS). Renders an interactive chart card inside Claude.",
      inputSchema: {
        symbol: z
          .string()
          .min(1)
          .describe("Stock or ETF ticker symbol (e.g. AAPL, SPY, QQQ)"),
        range: z
          .enum(["1d", "5d", "1mo", "6mo", "1y", "5y"])
          .optional()
          .describe("Chart timeframe (default 1mo)"),
      },
      _meta: {
        ui: {
          resourceUri: APP_RESOURCE_URI,
        },
      },
    },
    async ({ symbol, range }) => {
      const detail = await fetchTickerDetail(
        symbol,
        (range ?? "1mo") as ChartRange,
      );
      const webUrl = `${DEFAULT_WEB_BASE_URL}/?symbol=${encodeURIComponent(detail.symbol)}`;

      return {
        content: [
          {
            type: "text",
            text: `**${detail.symbol}** (${detail.name}) — ${formatCurrency(detail.price, detail.currency)} (${formatPercent(detail.changePercent)})\nSector: ${detail.sector} | P/E: ${detail.peRatio?.toFixed(2) ?? "—"} | Div Yield: ${detail.dividendYield !== null ? `${detail.dividendYield.toFixed(2)}%` : "—"} | 52W: ${detail.fiftyTwoWeekLow ?? "—"}–${detail.fiftyTwoWeekHigh ?? "—"}\nWeb Screener: ${webUrl}`,
          },
        ],
        structuredContent: {
          view: "detail",
          detail,
          webUrl,
        },
      };
    },
  );

  // 3. Model + App tool: Global Yahoo Finance Search
  registerAppTool(
    server,
    "search_tickers",
    {
      title: "Search Yahoo Finance Tickers",
      description:
        "Search Yahoo Finance for any global stock or ETF by company name or ticker symbol and display live quotes in the interactive UI.",
      inputSchema: {
        query: z
          .string()
          .min(1)
          .describe("Company name, ETF name, or ticker query"),
      },
      _meta: {
        ui: {
          resourceUri: APP_RESOURCE_URI,
        },
      },
    },
    async ({ query }) => {
      const results = await searchYahooTickers(query);
      const items = results.map((r) => ({
        symbol: r.symbol,
        name: r.name,
        assetType: r.assetType,
        sector: r.sector ?? (r.assetType === "ETF" ? "ETF" : "Equity"),
        exchange: r.exchange,
        currency: "USD",
        price: r.price ?? 0,
        change: 0,
        changePercent: r.changePercent ?? 0,
        marketCap: null,
        peRatio: null,
        dividendYield: null,
        volume: null,
        avgVolume: null,
        fiftyTwoWeekLow: null,
        fiftyTwoWeekHigh: null,
      }));

      return {
        content: [
          {
            type: "text",
            text:
              items.length > 0
                ? `Found ${items.length} Yahoo Finance matches for "${query}":\n` +
                  items
                    .map(
                      (i) =>
                        `- **${i.symbol}** (${i.name}) [${i.assetType}] — ${i.price ? formatCurrency(i.price) : "Quote on click"}`,
                    )
                    .join("\n")
                : `No stocks or ETFs found for "${query}".`,
          },
        ],
        structuredContent: {
          view: "search",
          query,
          items,
          webUrl: DEFAULT_WEB_BASE_URL,
        },
      };
    },
  );

  // 4. App-only tool: Interactive filtering/sorting inside the iframe
  registerAppTool(
    server,
    "app_screen_query",
    {
      title: "App Screen Query",
      description: "Internal app-only tool for interactive table filtering/sorting",
      inputSchema: ScreenInputSchema,
      _meta: {
        ui: {
          resourceUri: APP_RESOURCE_URI,
          visibility: ["app"],
        },
      },
    },
    async (args) => {
      const filter: ScreenerFilter = {
        type: args.type ?? "all",
        sector: args.sector,
        search: args.search,
        minMarketCap: args.minMarketCap,
        maxPe: args.maxPe,
        minDividendYield: args.minDividendYield,
        sortBy: args.sortBy ?? "marketCap",
        sortDir: args.sortDir ?? "desc",
        limit: args.limit ?? 20,
      };
      const screener = await getScreenerData(filter);
      return {
        content: [{ type: "text", text: "Updated screener view" }],
        structuredContent: {
          view: "screener",
          screener,
          filter,
          webUrl: DEFAULT_WEB_BASE_URL,
        },
      };
    },
  );

  // 5. App-only tool: Interactive chart/detail lookup inside the iframe
  registerAppTool(
    server,
    "app_get_chart",
    {
      title: "App Get Ticker Chart",
      description: "Internal app-only tool for fetching ticker detail & chart",
      inputSchema: {
        symbol: z.string().min(1),
        range: z.enum(["1d", "5d", "1mo", "6mo", "1y", "5y"]).optional(),
      },
      _meta: {
        ui: {
          resourceUri: APP_RESOURCE_URI,
          visibility: ["app"],
        },
      },
    },
    async ({ symbol, range }) => {
      const detail = await fetchTickerDetail(
        symbol,
        (range ?? "1mo") as ChartRange,
      );
      return {
        content: [{ type: "text", text: `Loaded ${detail.symbol}` }],
        structuredContent: {
          view: "detail",
          detail,
          webUrl: `${DEFAULT_WEB_BASE_URL}/?symbol=${encodeURIComponent(detail.symbol)}`,
        },
      };
    },
  );

  return server;
}
