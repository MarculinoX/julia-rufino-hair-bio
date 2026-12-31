/* Funções usadas pelas rotas em functions/. */
export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers } });

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const sha256 = async (txt) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt)));
export const randomHex = (bytes) => hex(crypto.getRandomValues(new Uint8Array(bytes)));

/* ---- sessão: o navegador guarda o token num cookie que o JavaScript não lê; o banco guarda só o hash ---- */
const COOKIE = "jr_sessao";
const DAYS = 60;
const cookie = (value, maxAge) => `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
export const clearCookie = cookie("", 0);

export function readToken(request) {
  const m = (request.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`));
  return m ? m[1] : null;
}
export async function newSession(db) {
  const token = randomHex(32);
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE expires < ?").bind(Date.now()),
    db.prepare("INSERT INTO sessions (token, expires) VALUES (?, ?)").bind(await sha256(token), Date.now() + DAYS * 864e5)
  ]);
  return cookie(token, DAYS * 86400);
}
export async function isLogged(request, db) {
  const token = readToken(request);
  if (!token) return false;
  return !!(await db.prepare("SELECT 1 FROM sessions WHERE token = ? AND expires > ?").bind(await sha256(token), Date.now()).first());
}

/* ---- senha ----
   O navegador transforma a senha numa chave (PBKDF2, 600 mil rodadas) e envia só a chave.
   O banco guarda o SHA-256 dela. Limite: 10 tentativas erradas a cada 15 minutos por conexão. */
const WINDOW = 15 * 60e3;
const MAX = 10;
export const validKey = (k) => typeof k === "string" && /^[a-f0-9]{64}$/.test(k);

// Em IPv6 cada cliente recebe uma rede /64 inteira: o limite vale para a rede, não para cada endereço.
function network(ip) {
  if (!ip.includes(":")) return ip;
  const [a, b] = ip.toLowerCase().split("::");
  const left = a ? a.split(":") : [];
  const right = b ? b.split(":") : [];
  const full = b === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":");
}

export async function checkKey(request, db, key) {
  if (!validKey(key)) return "wrong"; // formato inválido nem chega ao banco
  const ip = (await sha256("ip:" + network(request.headers.get("cf-connecting-ip") || "local"))).slice(0, 32);
  const now = Date.now();
  // Conta e registra num comando só: tentativas simultâneas não furam o limite,
  // e quem já está bloqueado não gasta a cota de gravações do banco.
  const res = await db.batch([
    db.prepare("DELETE FROM attempts WHERE at < ?").bind(now - WINDOW),
    db.prepare("INSERT INTO attempts (ip, at) SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM attempts WHERE ip = ?1) < ?3").bind(ip, now, MAX),
    db.prepare("SELECT hash FROM login WHERE id = 1")
  ]);
  if (!res[1].meta.changes) return "blocked";
  const saved = res[2].results[0]?.hash;
  if (!saved || (await sha256(key)) !== saved) return "wrong";
  await db.prepare("DELETE FROM attempts WHERE ip = ?").bind(ip).run();
  return "ok";
}
export const keyError = (r) => r === "blocked" ? json({ error: "blocked" }, 429) : json({ error: "wrong" }, 403);

// Lê o corpo aos poucos e para assim que passa do limite, mesmo sem tamanho declarado.
export async function readBytes(request, max) {
  if (Number(request.headers.get("content-length")) > max) return null;
  const parts = [];
  let size = 0;
  const reader = request.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel(); return null; }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.byteLength; }
  return out;
}

export async function readJson(request, max) {
  const bytes = await readBytes(request, max);
  if (!bytes) return null;
  try { const v = JSON.parse(new TextDecoder().decode(bytes)); return v && typeof v === "object" ? v : null; } catch { return null; }
}
