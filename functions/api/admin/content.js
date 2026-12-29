import { json, readJson } from "../../../server/lib.js";

const photos = (txt) => new Set([...(txt || "").matchAll(/"\/img\/([a-f0-9]{32})"/g)].map((m) => m[1]));

const LISTS = ["services", "categories", "gallery", "testimonials", "posts", "courses", "faq", "care", "hours"];
const webUrl = (v) => (/^https?:\/\//i.test(v || "") ? v : "");
const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const time = (v) => (/^\d{2}:\d{2}$/.test(v || "") ? v : "");

// Descarta o que uma cópia de segurança adulterada poderia trazer: itens quebrados, links e horários inválidos.
function clean(d) {
  for (const k of LISTS) d[k] = d[k].filter((x) => x && typeof x === "object");
  d.profile.mapsUrl = webUrl(d.profile.mapsUrl);
  for (const p of d.posts) if (p.link) p.link = webUrl(p.link);
  for (const s of d.services) { s.cash = num(s.cash); s.card = num(s.card); }
  for (const c of d.categories) c.returnDays = num(c.returnDays);
  if (d.policies) d.policies.deposit = num(d.policies.deposit) || 0;
  for (const h of d.hours) { h.open = time(h.open); h.close = time(h.close); }
}

export async function onRequestGet({ env }) {
  const row = await env.DB.prepare("SELECT data, rev FROM content WHERE id = 1").first();
  return json({ data: row?.data ? JSON.parse(row.data) : null, rev: row?.rev ?? 0 });
}

export async function onRequestPut({ request, env, waitUntil }) {
  const body = await readJson(request, 1_000_000);
  const d = body?.data;
  if (!d?.profile || !Number.isInteger(body.rev) || !LISTS.every((k) => Array.isArray(d[k]))) return json({ error: "invalid" }, 400);
  clean(d);
  const txt = JSON.stringify(d);
  if (txt.includes('"data:')) return json({ error: "invalid" }, 400); // fotos vão para /api/admin/images

  const old = await env.DB.prepare("SELECT data FROM content WHERE id = 1").first();
  const res = await env.DB.prepare("UPDATE content SET data = ?, rev = rev + 1 WHERE id = 1 AND rev = ?").bind(txt, body.rev).run();
  if (!res.meta.changes) return json({ error: "conflict" }, 409);

  // apaga do armazenamento as fotos que saíram do site
  const keep = photos(txt);
  const gone = [...photos(old?.data)].filter((id) => !keep.has(id)).slice(0, 30);
  if (gone.length) waitUntil(Promise.all(gone.map((id) => env.FOTOS.delete(id))));
  return json({ rev: body.rev + 1 });
}
