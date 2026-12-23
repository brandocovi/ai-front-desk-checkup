import test from "node:test";
import assert from "node:assert/strict";
import { normalizePublicUrl, findBlockedSearchBots, inspectJsonLd, runCheckup } from "../src/checkup.mjs";

test("blocks localhost and private IPs (SSRF guard)", () => {
  assert.equal(normalizePublicUrl("http://127.0.0.1:8080"), null);
  assert.equal(normalizePublicUrl("http://localhost"), null);
  assert.equal(normalizePublicUrl("http://192.168.1.1"), null);
  assert.equal(normalizePublicUrl("https://cowboylogic.app")?.hostname, "cowboylogic.app");
});

test("detects blocked live AI search bots while ignoring allowed bots", () => {
  const txt = `
User-agent: OAI-SearchBot
Allow: /

User-agent: GPTBot
Disallow: /

User-agent: Claude-Web
Disallow: /
`;
  assert.deepEqual(findBlockedSearchBots(txt), ["claude-web"]);
});

test("detects LocalBusiness JSON-LD schema", () => {
  const html = `<script type="application/ld+json">{"@type":"LocalBusiness","telephone":"+14058396446","areaServed":["Amarillo, TX"],"sameAs":["https://example.com"]}</script>`;
  const s = inspectJsonLd(html);
  assert.equal(s.found, true);
  assert.equal(s.hasPhone, true);
  assert.equal(s.hasAreaServed, true);
  assert.equal(s.hasSameAs, true);
});

test("scores a full 100/100 AI-ready site", async () => {
  const fakeFetch = async (url) => {
    if (url.endsWith("/robots.txt")) return new Response("User-agent: OAI-SearchBot\nAllow: /", { status: 200, headers: { "content-type": "text/plain" } });
    if (url.endsWith("/llms.txt")) return new Response("# Demo Biz\n> Official AI Front Desk with hours, phone, services, and pricing.", { status: 200, headers: { "content-type": "text/plain" } });
    if (url.endsWith("/.well-known/mcp.json")) return new Response(JSON.stringify({ schema_version: "1.0", transport: { endpoint: "https://demo.example/mcp" } }), { status: 200, headers: { "content-type": "application/json" } });
    return new Response(`<script type="application/ld+json">{"@type":"LocalBusiness","telephone":"+15555550100"}</script>`, { status: 200, headers: { "content-type": "text/html" } });
  };
  const out = await runCheckup("https://demo.example", { fetchImpl: fakeFetch });
  assert.equal(out.ok, true);
  assert.equal(out.score, 100);
  assert.equal(out.grade, "AI-Ready");
});
