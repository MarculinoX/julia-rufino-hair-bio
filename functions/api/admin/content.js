import { json, readJson } from "../../../server/lib.js";
import { shape } from "../../../server/shape.js";

const photos = (txt) => new Set([...(txt || "").matchAll(/"\/img\/([a-f0-9]{32})"/g)].map((m) => m[1]));

export async function onRequestGet({ env }) {
  const row = await env.DB.prepare("SELECT data, rev FROM content WHERE id = 1").first();
  return json({ data: row?.data ? JSON.parse(row.data) : null, rev: row?.rev ?? 0 });
}

export async function onRequestPut({ request, env, waitUntil }) {
  const body = await readJson(request, 1_000_000);
  const d = shape(body?.data);
  if (!d || !Number.isInteger(body.rev)) return json({ error: "invalid" }, 400);
  const txt = JSON.stringify(d);

  const old = await env.DB.prepare("SELECT data FROM content WHERE id = 1").first();
  const res = await env.DB.prepare("UPDATE content SET data = ?, rev = rev + 1 WHERE id = 1 AND rev = ?").bind(txt, body.rev).run();
  if (!res.meta.changes) return json({ error: "conflict" }, 409);

  // apaga do armazenamento as fotos que saíram do site
  const keep = photos(txt);
  const gone = [...photos(old?.data)].filter((id) => !keep.has(id)).slice(0, 500);
  if (gone.length) waitUntil(Promise.all(gone.map((id) => env.FOTOS.delete(id))));
  return json({ rev: body.rev + 1 });
}
