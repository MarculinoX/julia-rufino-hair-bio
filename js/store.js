/* Camada de dados: site e painel só conversam com SiteStore.
   Online, o conteúdo vem de /api (pasta functions/). Se o servidor não responder,
   o site mostra a última cópia vista neste aparelho ou o conteúdo padrão de data.js. */
(function () {
  const CACHE = "juliarufino:content:cache";
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const online = location.protocol !== "file:";
  const channel = "BroadcastChannel" in window ? new BroadcastChannel("juliarufino") : null;
  let rev = 0;
  let queue = Promise.resolve();

  // Garante que campos novos do conteúdo padrão apareçam mesmo em dados salvos antigos.
  function withDefaults(saved, base) {
    if (Array.isArray(base)) return Array.isArray(saved) ? saved : clone(base);
    if (base && typeof base === "object") {
      const out = {};
      const src = saved && typeof saved === "object" ? saved : {};
      for (const k of Object.keys(base)) out[k] = withDefaults(src[k], base[k]);
      for (const k of Object.keys(src)) if (!(k in out)) out[k] = src[k];
      return out;
    }
    return saved === undefined ? base : saved;
  }
  const full = (saved) => withDefaults(saved, window.SITE_DEFAULT);

  // Erros saem com .code: login, wrong, blocked, conflict, size, invalid, server ou network.
  async function api(path, { method = "GET", body, raw, ms = 20000 } = {}) {
    const fail = (code) => Object.assign(new Error(code), { code });
    const ctl = new AbortController(); // AbortSignal.timeout não existe em iPhones mais antigos
    const timer = setTimeout(() => ctl.abort(), ms);
    let res, out;
    try {
      res = await fetch("/api/" + path, {
        method, signal: ctl.signal,
        headers: body ? { "content-type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : raw
      });
      out = await res.json();
    } catch { throw fail(res && !res.ok ? "server" : "network"); }
    finally { clearTimeout(timer); }
    if (!res.ok) throw fail(out.error || "server");
    return out;
  }

  // Fotos novas chegam embutidas no texto (data:...): envia cada uma e guarda só o endereço.
  async function uploadPhotos(node) {
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (typeof v === "string" && v.startsWith("data:image/")) {
        const bytes = Uint8Array.from(atob(v.slice(v.indexOf(",") + 1)), (c) => c.charCodeAt(0));
        node[k] = (await api("admin/images", { method: "POST", raw: new Blob([bytes]), ms: 60000 })).url;
      } else if (v && typeof v === "object") await uploadPhotos(v);
    }
  }

  async function saveNow(data) {
    await uploadPhotos(data);
    data.updatedAt = new Date().toISOString();
    rev = (await api("admin/content", { method: "PUT", body: { data, rev } })).rev;
    channel?.postMessage("saved");
  }

  window.SiteStore = {
    online,
    api,
    // conteúdo público, para o site
    async load() {
      if (!online) return full(null);
      try {
        const { data } = await api("content", { ms: 6000 });
        try { localStorage.setItem(CACHE, JSON.stringify(data)); } catch { /* sem espaço: segue sem cópia */ }
        return full(data);
      } catch {
        try { return full(JSON.parse(localStorage.getItem(CACHE) || "null")); } catch { return full(null); }
      }
    },
    // conteúdo completo, para o painel (exige login)
    async loadAdmin() {
      const r = await api("admin/content");
      rev = r.rev;
      return full(r.data);
    },
    // uma gravação por vez, na ordem em que foram pedidas
    save(data) {
      const run = queue.then(() => saveNow(data));
      queue = run.catch(() => {});
      return run;
    },
    complete: full,
    onChange(cb) { if (channel) channel.onmessage = cb; },
    uid(prefix) { return (prefix || "x") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  };
})();
