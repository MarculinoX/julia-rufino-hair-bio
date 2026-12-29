import { json } from "../../server/lib.js";

// Só aceita gravações vindas do próprio site.
export async function onRequest({ request, next }) {
  if (request.method !== "GET" && request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "origin" }, 403);
  try { return await next(); }
  catch (e) { console.error(e); return json({ error: "server" }, 500); }
}
