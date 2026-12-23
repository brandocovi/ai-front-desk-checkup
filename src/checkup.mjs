// MIT License — Copyright (c) 2026 Brandon Covington (@brandocovi) · Cowboy Logic
// Zero-dependency AI search & agent readiness checker.

export const LIVE_AI_SEARCH_BOTS = [
  "oai-searchbot",
  "chatgpt-user",
  "claudebot",
  "claude-web",
  "perplexitybot",
  "perplexity-user",
  "google-extended",
  "google-agent",
  "applebot",
];

export function normalizePublicUrl(raw) {
  let s = String(raw || "").trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  let u;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(u.protocol)) return null;
  const h = u.hostname.toLowerCase();
  if (
    h === "localhost" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    /^(127\.|10\.|192\.168\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) ||
    h.includes(":")
  ) {
    return null;
  }
  return u;
}

export function findBlockedSearchBots(robotsTxt) {
  const blocked = new Set();
  let curAgent = "";
  for (const rawLine of String(robotsTxt || "").split(/\r?\n/)) {
    const line = rawLine.split("#")[0].trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = line.slice(idx + 1).trim().toLowerCase();
    if (key === "user-agent") {
      curAgent = val;
    } else if (key === "disallow" && (val === "/" || val === "/*")) {
      if (curAgent === "*" || LIVE_AI_SEARCH_BOTS.includes(curAgent)) {
        blocked.add(curAgent);
      }
    }
  }
  return [...blocked];
}

export function inspectJsonLd(html) {
  const text = String(html || "");
  const hasLd = /<script[^>]+type=["']application\/ld\+json["'][^>]*>/i.test(text);
  const hasEntity = /(LocalBusiness|Organization|Plumber|HVACBusiness|RoofingContractor|GeneralContractor|Store|Restaurant|AutoRepair)/i.test(text);
  const hasSameAs = /"sameAs"\s*:/i.test(text);
  const hasAreaServed = /"areaServed"\s*:/i.test(text);
  const hasPhone = /"telephone"\s*:/i.test(text);
  return {
    found: hasLd && hasEntity,
    hasSameAs,
    hasAreaServed,
    hasPhone,
  };
}

export async function runCheckup(rawUrl, { fetchImpl = globalThis.fetch, probeMcp = false, timeoutMs = 6000 } = {}) {
  const u = normalizePublicUrl(rawUrl);
  if (!u) {
    return { ok: false, error: "Enter a valid public website URL (e.g. https://example.com)." };
  }
  const origin = u.origin;

  const get = async (target, ms = timeoutMs) => {
    try {
      const res = await fetchImpl(target, {
        redirect: "follow",
        signal: AbortSignal.timeout(ms),
        headers: { "User-Agent": "ai-front-desk-checkup/1.0 (+https://cowboylogic.app/front-desk)" },
      });
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      const text = (await res.text()).slice(0, 180_000);
      return { ok: res.ok, status: res.status, ct, text };
    } catch (err) {
      return { ok: false, status: 0, ct: "", text: "", error: String(err?.message || "fetch failed") };
    }
  };

  const [home, robots, llms, mcp] = await Promise.all([
    get(u.href, timeoutMs),
    get(`${origin}/robots.txt`, Math.min(timeoutMs, 4500)),
    get(`${origin}/llms.txt`, Math.min(timeoutMs, 4500)),
    get(`${origin}/.well-known/mcp.json`, Math.min(timeoutMs, 4500)),
  ]);

  if (!home.ok && home.status === 0) {
    return { ok: false, error: `Could not reach ${u.hostname} (${home.error || "unreachable"}).` };
  }

  const blockedBots = robots.ok ? findBlockedSearchBots(robots.text) : [];
  const hasLlms = llms.ok && !llms.ct.includes("text/html") && llms.text.trim().length > 30;
  const hasMcp = mcp.ok && mcp.ct.includes("json") && mcp.text.trim().startsWith("{");
  const schema = inspectJsonLd(home.text);

  let mcpToolCount = null;
  if (probeMcp && hasMcp) {
    try {
      const manifest = JSON.parse(mcp.text);
      const endpoint = manifest?.transport?.endpoint || `${origin}/mcp`;
      if (normalizePublicUrl(endpoint)) {
        const rpc = await fetchImpl(endpoint, {
          method: "POST",
          signal: AbortSignal.timeout(4500),
          headers: { "Content-Type": "application/json", "X-CowboyLogic-Test": "1" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
        });
        if (rpc.ok) {
          const data = await rpc.json();
          mcpToolCount = Array.isArray(data?.result?.tools) ? data.result.tools.length : null;
        }
      }
    } catch {
      mcpToolCount = null;
    }
  }

  let score = 0;
  if (home.ok) score += 20;
  if (blockedBots.length === 0) score += 20;
  if (hasLlms) score += 20;
  if (hasMcp) score += 20;
  if (schema.found) score += 20;

  const fixes = [];
  if (!home.ok) fixes.push(`Homepage returned HTTP ${home.status}. Ensure it loads cleanly with 200 OK.`);
  if (blockedBots.length) fixes.push(`Unblock live AI search bots in robots.txt: ${blockedBots.join(", ")}.`);
  if (!hasLlms) fixes.push("Publish /llms.txt with plain-English services, hours, towns served, and pricing.");
  if (!hasMcp) fixes.push("Publish /.well-known/mcp.json + a live /mcp JSON-RPC 2.0 endpoint.");
  if (!schema.found) fixes.push("Add LocalBusiness Schema.org JSON-LD (phone, areaServed, openingHours, sameAs).");

  return {
    ok: true,
    url: u.href,
    hostname: u.hostname,
    score,
    grade: score >= 80 ? "AI-Ready" : score >= 50 ? "Partially Visible" : "Nearly Invisible to AI",
    checks: {
      home_status: home.status,
      ai_search_bots_open: blockedBots.length === 0,
      blocked_bots: blockedBots,
      has_llms_txt: hasLlms,
      has_mcp_manifest: hasMcp,
      mcp_tool_count: mcpToolCount,
      has_local_business_schema: schema.found,
      schema_details: schema,
    },
    recommended_fixes: fixes.length
      ? fixes
      : ["Strong baseline! Next step: verify Google Business Profile & Bing Webmaster Tools."],
  };
}
