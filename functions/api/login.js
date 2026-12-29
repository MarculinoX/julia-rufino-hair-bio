import { json, readJson, checkKey, keyError, newSession } from "../../server/lib.js";

export async function onRequestPost({ request, env }) {
  const body = await readJson(request, 1000);
  const r = await checkKey(request, env.DB, body?.key);
  if (r !== "ok") return keyError(r);
  return json({ ok: true }, 200, { "set-cookie": await newSession(env.DB) });
}
