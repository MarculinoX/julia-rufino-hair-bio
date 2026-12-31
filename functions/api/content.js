import { json } from "../../server/lib.js";

// Conteúdo público: rascunhos e itens ocultos não saem do servidor.
function publicView(d) {
  const on = (list) => (Array.isArray(list) ? list.filter((x) => x && x.active !== false) : []);
  return {
    ...d,
    services: on(d.services), gallery: on(d.gallery), testimonials: on(d.testimonials), posts: on(d.posts),
    courses: (d.courses || []).filter((c) => c && c.status !== "hidden"),
    announcement: d.announcement?.active ? d.announcement : { active: false, text: "", button: "" },
    bridal: d.bridal?.active ? d.bridal : { active: false, title: "", text: "", items: [] }
  };
}

export async function onRequestGet({ env }) {
  const row = await env.DB.prepare("SELECT data FROM content WHERE id = 1").first();
  return json({ data: row?.data ? publicView(JSON.parse(row.data)) : null });
}
