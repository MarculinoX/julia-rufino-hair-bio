import { json, readToken, sha256, clearCookie } from "../../server/lib.js";

export async function onRequestPost({ request, env }) {
  const token = readToken(request);
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(await sha256(token)).run();
  return json({ ok: true }, 200, { "set-cookie": clearCookie });
}
