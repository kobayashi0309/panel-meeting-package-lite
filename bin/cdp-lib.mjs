// Minimal CDP client for the SSH-tunneled PC Chrome (http://127.0.0.1:9223)
// Panel-AI profile override: set CDP_HTTP=http://127.0.0.1:9224 to drive the
// Web-AI-panel-dedicated Chrome (chrome-panel-ai). See panel-ai-profile.md.
export const CDP_HTTP = process.env.CDP_HTTP || "http://127.0.0.1:9223";

export async function listTargets() {
  const r = await fetch(`${CDP_HTTP}/json/list`);
  return r.json();
}

export async function newTarget(url) {
  const r = await fetch(`${CDP_HTTP}/json/new?${encodeURIComponent(url)}`, { method: "PUT" });
  if (!r.ok) throw new Error(`newTarget failed: ${r.status}`);
  return r.json();
}

export async function activateTarget(id) {
  await fetch(`${CDP_HTTP}/json/activate/${id}`);
}

export const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

export class Page {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.eventHandlers = new Map();
    this.dialogsHandled = 0;
  }
  on(method, fn) {
    if (!this.eventHandlers.has(method)) this.eventHandlers.set(method, []);
    this.eventHandlers.get(method).push(fn);
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((res, rej) => {
      this.ws.addEventListener("open", res, { once: true });
      this.ws.addEventListener("error", rej, { once: true });
    });
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(JSON.stringify(msg.error)));
        else res(msg.result);
      } else if (msg.method && this.eventHandlers.has(msg.method)) {
        for (const fn of this.eventHandlers.get(msg.method)) {
          Promise.resolve(fn(msg.params || {})).catch(() => {});
        }
      }
    });
    // Auto-answer native JS dialogs (alert / confirm / prompt / beforeunload
    // "Leave site?") so an unattended CDP session never freezes waiting for a
    // human click. Accept = OK / Leave, which is what our flows want when a
    // navigation triggers the prompt.
    this.on("Page.javascriptDialogOpening", async () => {
      this.dialogsHandled++;
      try { await this.send("Page.handleJavaScriptDialog", { accept: true }); } catch (_) {}
    });
    await this.send("Page.enable");
    await this.send("Runtime.enable");
    return this;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(expression) {
    const r = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails) {
      throw new Error("evaluate failed: " + JSON.stringify(r.exceptionDetails).slice(0, 500));
    }
    return r.result ? r.result.value : undefined;
  }
  async navigate(url) {
    await this.send("Page.navigate", { url });
  }
  async waitFor(fnExpr, timeoutMs = 30000, intervalMs = 1000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        const v = await this.evaluate(fnExpr);
        if (v) return v;
      } catch (_) { /* page may be navigating */ }
      await sleep(intervalMs);
    }
    return null;
  }
  close() { try { this.ws.close(); } catch (_) {} }
}

export async function openPage(url) {
  const t = await newTarget(url);
  const page = await new Page(t.webSocketDebuggerUrl).connect();
  return { target: t, page };
}
