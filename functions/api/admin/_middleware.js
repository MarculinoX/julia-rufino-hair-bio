import { json, isLogged } from "../../../server/lib.js";

// Tudo em /api/admin exige login.
export async function onRequest({ request, env, next }) {
  return (await isLogged(request, env.DB)) ? next() : json({ error: "login" }, 401);
}
