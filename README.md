# ai-front-desk-checkup

Zero-dependency Node.js CLI to check any public website in seconds for **AI search & agent readiness** (ChatGPT, Gemini, Claude, Perplexity & Siri).

MIT-licensed by **Brandon Covington (`@brandocovi`)** · **[Cowboy Logic](https://cowboylogic.app/front-desk)**

## What It Checks (0–100 Score)
1. **Homepage Reachable** (HTTP 200 OK)
2. **Smart `robots.txt` AI Access** (verifies live search bots like `OAI-SearchBot`, `ChatGPT-User`, `Claude-Web`, `PerplexityBot`, `Google-Extended`, `Google-Agent`, and `Applebot` aren't accidentally blocked)
3. **`/llms.txt`** discovery file
4. **`/.well-known/mcp.json`** (plus optional live JSON-RPC 2.0 `tools/list` probe via `--probe-mcp`)
5. **`LocalBusiness` Schema.org JSON-LD** (`telephone`, `areaServed`, `sameAs`)

## Usage (Node.js 20+)

```bash
node bin/checkup.mjs https://cowboylogic.app
node bin/checkup.mjs https://example.com --probe-mcp --json
```

## Starter Templates Included
- `templates/llms.txt.example`
- `templates/robots.txt.example`

## Run Tests

```bash
npm test
```

## Want It Done For You?
Serving Lubbock to Amarillo & West Texas (and remote nationwide):
- Live AI Front Desk & MCP Showroom: https://cowboylogic.app/front-desk
- More ready-to-install AI skills: https://www.agensi.io/r/BRANDONCOVINGTON

## License
MIT License — Copyright (c) 2026 Brandon Covington (`@brandocovi`) · Cowboy Logic.
