# PulseScreener — Free Yahoo Finance Stock & ETF Screener + MCP Apps

A **Next.js (App Router)** Stock & ETF Screener powered by **Yahoo Finance** (`yahoo-finance2`) with a dual-transport **Model Context Protocol (MCP)** server (`stdio` + Streamable HTTP) and **MCP Apps (`ui://`)** so Claude renders our interactive screener table and price charts directly inside the chat.

## Quick Start

```bash
npm install
npm run build:all
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to use the web screener.

## Connect to Claude (MCP + Interactive UI)

### Option 1: Claude Desktop (`stdio`)
Build the MCP App bundle and stdio server (`npm run build:mcp-app && npm run build:mcp`), then add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "pulse-screener": {
      "command": "node",
      "args": ["C:/Users/VIGHNOTECH/Desktop/screener/dist/mcp-stdio.cjs"]
    }
  }
}
```

### Option 2: Remote / Streamable HTTP
While the Next.js server is running, connect any Streamable HTTP MCP client to:

```text
http://localhost:3000/api/mcp
```

## Available MCP Tools
- `screen_market`: Filter & sort Stocks and ETFs (asset type, sector, market cap, P/E, dividend yield) and render the interactive screener table in Claude.
- `get_quote_detail`: Fetch live quote, fundamentals, and historical chart (`1d`, `5d`, `1mo`, `6mo`, `1y`, `5y`) for any Yahoo Finance ticker and render an interactive chart card.
- `search_tickers`: Search Yahoo Finance for any global stock or ETF by name or symbol.
