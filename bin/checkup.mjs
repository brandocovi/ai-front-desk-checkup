#!/usr/bin/env node
// MIT License — Copyright (c) 2026 Brandon Covington (@brandocovi) · Cowboy Logic

import { runCheckup } from "../src/checkup.mjs";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const probeMcp = args.includes("--probe-mcp");
const target = args.find((a) => !a.startsWith("--"));

if (!target || args.includes("--help") || args.includes("-h")) {
  console.log(`Usage: node bin/checkup.mjs <url> [--json] [--probe-mcp]

Examples:
  node bin/checkup.mjs https://cowboylogic.app
  node bin/checkup.mjs https://example.com --probe-mcp --json
`);
  process.exit(target ? 0 : 1);
}

const res = await runCheckup(target, { probeMcp });
if (asJson) {
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.ok ? 0 : 1);
}

if (!res.ok) {
  console.error(`Error: ${res.error}`);
  process.exit(1);
}

const mark = (v) => (v ? "PASS" : "MISS");
console.log(`\n=== AI Front Desk Checkup: ${res.hostname} ===`);
console.log(`Score: ${res.score}/100  (${res.grade})\n`);
console.log(`  [${mark(res.checks.home_status >= 200 && res.checks.home_status < 400)}] Homepage reachable (HTTP ${res.checks.home_status})`);
console.log(`  [${mark(res.checks.ai_search_bots_open)}] Live AI search bots open in robots.txt${res.checks.blocked_bots.length ? ` (blocked: ${res.checks.blocked_bots.join(", ")})` : ""}`);
console.log(`  [${mark(res.checks.has_llms_txt)}] /llms.txt published`);
console.log(`  [${mark(res.checks.has_mcp_manifest)}] /.well-known/mcp.json published${res.checks.mcp_tool_count != null ? ` (${res.checks.mcp_tool_count} live MCP tools)` : ""}`);
console.log(`  [${mark(res.checks.has_local_business_schema)}] LocalBusiness JSON-LD schema`);

console.log("\nRecommended next steps:");
for (const fix of res.recommended_fixes) {
  console.log(`  - ${fix}`);
}
console.log("\nWant a hosted AI Front Desk + live MCP setup? https://cowboylogic.app/front-desk\n");
