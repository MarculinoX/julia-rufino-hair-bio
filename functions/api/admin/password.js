import { json, readJson, validKey, checkKey, keyError, sha256, newSession } from "../../../server/lib.js";

export async function onRequestPost({ request, env }) {
  const body = await readJson(request, 1000);
  if (!validKey(body?.next)) return json({ error: "invalid" }, 400);
  const r = await checkKey(request, env.DB, body.key);
  if (r !== "ok") return keyError(r);
  // trocar a senha desconecta todos os outros aparelhos
  await env.DB.batch([
    env.DB.prepare("UPDATE login SET hash = ? WHERE id = 1").bind(await sha256(body.next)),
    env.DB.prepare("DELETE FROM sessions")
  ]);
  return json({ ok: true }, 200, { "set-cookie": await newSession(env.DB) });
}
