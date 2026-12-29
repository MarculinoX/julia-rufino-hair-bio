export async function onRequestGet({ params, env }) {
  if (!/^[a-f0-9]{32}$/.test(params.id)) return new Response("Não encontrada", { status: 404 });
  const { value, metadata } = await env.FOTOS.getWithMetadata(params.id, { type: "stream" });
  if (!value) return new Response("Não encontrada", { status: 404 });
  return new Response(value, { headers: {
    "content-type": metadata?.type || "image/jpeg",
    "cache-control": "public, max-age=31536000, immutable",
    "x-content-type-options": "nosniff"
  } });
}
