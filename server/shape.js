/* Deixa o conteúdo sempre no formato que o site espera.
   O que vier fora do tipo certo (cópia de segurança editada, por exemplo) é corrigido ou descartado,
   para nunca derrubar a página de quem visita. */
export const LISTS = ["services", "categories", "gallery", "testimonials", "posts", "courses", "faq", "care", "hours"];
const BLOCKS = ["profile", "announcement", "policies", "bridal"];
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

const text = (v) => (typeof v === "string" ? v.slice(0, 5000) : typeof v === "number" ? String(v) : "");
const bool = (v) => v === true;
const num = (v) => (v === null || v === "" || typeof v === "object" || !Number.isFinite(Number(v)) ? null : Number(v));
const lines = (v) => (Array.isArray(v) ? v.map(text).filter(Boolean).slice(0, 100) : []);
const webUrl = (v) => (/^https?:\/\//i.test(text(v)) ? text(v) : "");
const time = (v) => (/^\d{2}:\d{2}$/.test(text(v)) ? v : "");
const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(text(v)) ? v : "");
const image = (v) => (/^(\/img\/[a-f0-9]{32}|assets\/[\w./-]+)$/.test(text(v)) ? v : "");

// Campo que não está aqui é tratado como texto.
const TYPES = {
  active: bool, featured: bool, closed: bool, certificate: bool,
  cash: num, card: num, returnDays: num, deposit: (v) => num(v) || 0, day: num,
  before: lines, after: lines, items: lines, payments: lines,
  image, photo: image, date, open: time, close: time, link: webUrl, mapsUrl: webUrl
};
const fix = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Object.hasOwn(TYPES, k) ? TYPES[k](v) : text(v)]));

// Devolve o conteúdo corrigido, ou null se não for um conteúdo do site.
export function shape(d) {
  if (!isObj(d) || !isObj(d.profile) || !LISTS.every((k) => Array.isArray(d[k]))) return null;
  const out = { version: num(d.version ?? null) || 2, showHours: d.showHours === true, updatedAt: text(d.updatedAt) };
  for (const k of BLOCKS) if (isObj(d[k])) out[k] = fix(d[k]);
  for (const k of LISTS) out[k] = d[k].filter(isObj).slice(0, 500).map(fix);
  return out;
}
