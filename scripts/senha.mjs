/* Cria uma senha nova para o painel e desconecta todos os aparelhos.
   Uso: npm run senha   (também serve para quem esqueceu a senha) */
import crypto from "node:crypto";
import { execSync } from "node:child_process";

const where = process.argv.includes("--remote") ? "--remote" : "--local";
const abc = "abcdefghjkmnpqrstuvwxyz23456789";
const senha = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => abc[crypto.randomInt(abc.length)]).join("")).join("-");
// mesmos parâmetros de deriveKey() em js/admin.js
const key = crypto.pbkdf2Sync(senha.normalize("NFKC"), "julia-rufino-hair:painel:v1", 600000, 32, "sha256").toString("hex");
const hash = crypto.createHash("sha256").update(key).digest("hex");
execSync(`npx wrangler d1 execute julia-rufino ${where} --yes --command "INSERT INTO login (id, hash) VALUES (1, '${hash}') ON CONFLICT(id) DO UPDATE SET hash = excluded.hash; DELETE FROM sessions; DELETE FROM attempts;"`, { stdio: ["ignore", "ignore", "inherit"] });
console.log(`\nSenha do painel: ${senha}\n\nGuarde agora: ela não fica salva em lugar nenhum. Troque em Mais > Trocar senha.\n`);
