/* Monta a pasta dist/ só com o que vai para a internet (sem id-visual, scripts e servidor). */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

// Endereço público. Trocar aqui se o site ganhar um domínio próprio.
const SITE = "https://juliarufinohair.pages.dev";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);
for (const d of ["css", "js", "assets"]) fs.cpSync(path.join(root, d), path.join(dist, d), { recursive: true });

const hashes = new Set();
for (const f of ["index.html", "admin.html", "404.html"]) {
  const html = fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n")
    .replace('content="assets/brand/og.jpg"', `content="${SITE}/assets/brand/og.jpg"`); // a prévia do WhatsApp exige endereço completo
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) hashes.add(`'sha256-${crypto.createHash("sha256").update(m[1]).digest("base64")}'`);
  fs.writeFileSync(path.join(dist, f), html);
}

const csp = [
  "default-src 'self'", `script-src 'self' ${[...hashes].join(" ")}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src https://fonts.gstatic.com",
  "img-src 'self' data: blob:", "connect-src 'self'", "frame-src https://www.google.com https://maps.google.com",
  "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"
].join("; ");
fs.writeFileSync(path.join(dist, "_headers"), `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Strict-Transport-Security: max-age=31536000
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Cross-Origin-Opener-Policy: same-origin-allow-popups
  ! Access-Control-Allow-Origin
/admin*
  X-Robots-Tag: noindex
`);
console.log("dist/ pronta");
