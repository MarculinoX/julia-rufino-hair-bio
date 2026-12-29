import { json, randomHex } from "../../../server/lib.js";

const MAX = 3_000_000;
function typeOf(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export async function onRequestPost({ request, env }) {
  if (Number(request.headers.get("content-length")) > MAX) return json({ error: "size" }, 413);
  const buf = await request.arrayBuffer();
  if (buf.byteLength > MAX) return json({ error: "size" }, 413);
  const type = typeOf(new Uint8Array(buf, 0, Math.min(12, buf.byteLength)));
  if (!type) return json({ error: "invalid" }, 400);
  const id = randomHex(16);
  await env.FOTOS.put(id, buf, { metadata: { type } });
  return json({ url: "/img/" + id });
}
