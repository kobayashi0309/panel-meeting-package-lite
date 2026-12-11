// Generic web-AI panel chat driver for a dedicated Chrome profile (CDP).
//
// Usage:
//   bun panel-chat-cdp.mjs <service> --check
//   bun panel-chat-cdp.mjs <service> --message "text" [--url <conversationUrl>] [--timeout 150]
//   bun panel-chat-cdp.mjs --list
//
// Services & selectors: panel-services.json (same directory).
// Behaviour: reuses the service's existing tab if one is open, otherwise opens
// a new tab. Tabs are NEVER closed. Credentials are NEVER entered: if the
// service is not logged in, the driver stops with exit 3.
// Exit codes: 0 ok / 2 CDP unreachable / 3 not logged in / 4 unknown service
//             5 send or reply-collection failed
import { CDP_HTTP, listTargets, newTarget, Page, sleep } from "./cdp-lib.mjs";
import { readFileSync } from "node:fs";

const CONFIG = JSON.parse(
  readFileSync(new URL("./panel-services.json", import.meta.url), "utf8")
).services;

function out(obj, code) {
  console.log(JSON.stringify(obj));
  process.exit(code);
}

const args = process.argv.slice(2);
if (args.includes("--list")) {
  out({ services: Object.keys(CONFIG) }, 0);
}
const serviceName = args.find((a) => !a.startsWith("--"));
const cfg = CONFIG[serviceName];
if (!cfg) out({ ok: false, error: "unknown_service", service: serviceName }, 4);
const checkOnly = args.includes("--check");
const mi = args.indexOf("--message");
const message = mi >= 0 ? args[mi + 1] : null;
const ui = args.indexOf("--url");
const convUrl = ui >= 0 ? args[ui + 1] : null;
const ti = args.indexOf("--timeout");
const timeoutSec = ti >= 0 ? parseInt(args[ti + 1], 10) : 150;
if (!checkOnly && !message) out({ ok: false, error: "no_message" }, 5);

try {
  const r = await fetch(`${CDP_HTTP}/json/version`);
  if (!r.ok) throw new Error("bad status");
} catch {
  out({ ok: false, error: "cdp_unreachable", hint: "use panel-chat.sh (ensures Chrome + tunnel)" }, 2);
}

async function findPage() {
  const targets = await listTargets();
  const re = new RegExp(cfg.hostPattern);
  const t = targets.find((x) => {
    if (x.type !== "page") return false;
    try { return re.test(new URL(x.url).hostname); } catch { return false; }
  });
  if (t) return new Page(t.webSocketDebuggerUrl).connect();
  const nt = await newTarget(cfg.homeUrl);
  return new Page(nt.webSocketDebuggerUrl).connect();
}

const STATE_EXPR = `(() => {
  const visible = (e) => !!e && !!e.offsetParent;
  const pick = (sels) => sels.find((s) => [...document.querySelectorAll(s)].some(visible)) || null;
  const inputSel = pick(${JSON.stringify(cfg.inputSelectors)});
  const ctas = [...document.querySelectorAll('a, button')]
    .map((e) => (e.innerText || '').trim()).filter((t) => t && t.length < 40);
  const loginCta = ${cfg.loginCtaPattern ? `ctas.find((t) => new RegExp(${JSON.stringify(cfg.loginCtaPattern)}, 'i').test(t)) || null` : "null"};
  return { url: location.href, inputSel, loginCta, hasPassword: !!document.querySelector('input[type="password"]') };
})()`;

function looksLoggedOut(state) {
  if (cfg.loginUrlPattern && new RegExp(cfg.loginUrlPattern).test(state.url)) return true;
  if (state.hasPassword) return true;
  if (!state.inputSel) return true;
  // Several services (Grok / ChatGPT / Qwen / Kimi) show a usable composer to
  // anonymous visitors; a visible Log-in CTA means the session is anonymous
  // (no history, no account) and must not be treated as logged in.
  if (state.loginCta) return true;
  return false;
}

const page = await findPage();
try {
  if (convUrl) {
    await page.navigate(convUrl);
  } else {
    const cur = await page.evaluate(`location.href`).catch(() => "");
    let onHost = false;
    try { onHost = new RegExp(cfg.hostPattern).test(new URL(cur).hostname); } catch {}
    if (!onHost) await page.navigate(cfg.homeUrl);
  }
  await page.waitFor(`document.readyState === 'complete'`, 25000);
  await sleep(3500);

  let state = await page.evaluate(STATE_EXPR);
  // Some apps render the composer a little after load.
  if (!state.inputSel) {
    await sleep(3000);
    state = await page.evaluate(STATE_EXPR);
  }
  if (looksLoggedOut(state)) {
    page.close();
    out({ ok: false, error: "not_logged_in", service: serviceName, state }, 3);
  }
  if (checkOnly) {
    page.close();
    out({ ok: true, mode: "check", service: serviceName, loggedIn: true, state }, 0);
  }

  // Snapshot page text so the fallback extractor can diff out the new reply.
  const beforeText = await page.evaluate(
    `document.querySelector('main') ? document.querySelector('main').innerText : document.body.innerText`
  );

  // Focus the composer and insert the message.
  await page.evaluate(`(() => {
    const sels = ${JSON.stringify(cfg.inputSelectors)};
    for (const s of sels) {
      const e = [...document.querySelectorAll(s)].find((x) => !!x.offsetParent);
      if (e) { e.focus(); e.click(); return true; }
    }
    return false;
  })()`);
  await sleep(400);
  await page.send("Input.insertText", { text: message });
  await sleep(600);

  // Send: prefer a visible send button, fall back to the Enter key.
  const clicked = await page.evaluate(`(() => {
    const sels = ${JSON.stringify(cfg.sendButtonSelectors)};
    for (const s of sels) {
      const b = [...document.querySelectorAll(s)].find((x) => !!x.offsetParent && !x.disabled && x.getAttribute('aria-disabled') !== 'true');
      if (b) { b.click(); return s; }
    }
    return null;
  })()`);
  if (!clicked) {
    await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    await page.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  }

  const EXTRACT = `(() => {
    const sels = ${JSON.stringify(cfg.replySelectors)};
    for (const s of sels) {
      const els = [...document.querySelectorAll(s)];
      if (els.length) {
        const t = (els[els.length - 1].innerText || '').trim();
        if (t) return t;
      }
    }
    return '';
  })()`;

  // Wait until the reply text is non-empty and stable for cfg.stableMs
  // (default 6000ms ≈ the old "stable across 3 polls" rule). When the
  // service config lists generatingPatterns (Sakana: routing / thinking
  // indicators), a visible generating indicator blocks completion even
  // if the text is momentarily stable — Sakana pauses mid-generation
  // (Fugu Max routing, Namazu "Bubbling" thinking) and the plain
  // stability rule used to return half-finished replies.
  const GEN_EXPR = cfg.generatingPatterns && cfg.generatingPatterns.length ? `(() => {
    const pats = ${JSON.stringify(cfg.generatingPatterns)}.map((p) => new RegExp(p));
    const body = document.body ? document.body.innerText : '';
    return pats.some((re) => re.test(body));
  })()` : null;
  const stableMs = cfg.stableMs || 6000;
  const deadline = Date.now() + timeoutSec * 1000;
  let last = "", lastChangeAt = 0, reply = "";
  while (Date.now() < deadline) {
    await sleep(2000);
    let txt = "";
    try { txt = await page.evaluate(EXTRACT); } catch { continue; }
    let generating = false;
    if (GEN_EXPR) {
      try { generating = await page.evaluate(GEN_EXPR); } catch {}
    }
    if (txt !== last) {
      last = txt;
      lastChangeAt = Date.now();
      if (txt) reply = txt;
    }
    if (txt && !generating && Date.now() - lastChangeAt >= stableMs) break;
  }
  const url = await page.evaluate(`location.href`).catch(() => null);
  page.close(); // WS only; the tab stays open.
  if (!reply) out({ ok: false, error: "no_reply_collected", service: serviceName, url, sentVia: clicked || "Enter" }, 5);
  out({ ok: true, service: serviceName, url, sentVia: clicked || "Enter", reply }, 0);
} catch (e) {
  try { page.close(); } catch {}
  out({ ok: false, error: "exception", service: serviceName, message: String(e).slice(0, 300) }, 5);
}
