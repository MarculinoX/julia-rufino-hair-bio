/* ===== Painel de Júlia ===== */
(function () {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const moneyField = (n) => (n === null || n === undefined || n === "" ? "" : Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const parseMoney = (s) => {
    s = String(s ?? "").replace(/[^\d,.-]/g, "");
    if (!s) return null;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    const n = parseFloat(s);
    return isNaN(n) ? null : n;
  };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const WEEK = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  let D = null;
  let dirty = false; // há alteração feita aqui que ainda não chegou ao servidor
  let view = "home";

  function hydrateIcons(root = document) { $$("[data-icon]", root).forEach((el) => { el.outerHTML = icon(el.dataset.icon); }); }

  function toast(msg, ms = 2200) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("is-on"), ms);
  }

  /* ================= acesso ================= */
  // Mesmos parâmetros de scripts/senha.mjs. A senha em si nunca sai do aparelho.
  async function deriveKey(pass) {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey("raw", enc.encode(pass.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("julia-rufino-hair:painel:v1"), iterations: 600000 }, base, 256);
    return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  const ERRORS = {
    wrong: "Senha incorreta. Tente de novo.",
    blocked: "Muitas tentativas. Aguarde 15 minutos e tente de novo.",
    network: "Sem conexão. Verifique a internet e tente de novo.",
    size: "Essa foto é grande demais. Use uma foto menor.",
    invalid: "Não foi possível salvar: há algo inválido no conteúdo ou na foto."
  };
  const errorText = (e) => ERRORS[e.code] || "O servidor não respondeu. Tente de novo em instantes.";

  function showLock(msg = "") {
    $("#lock").hidden = false;
    $("#app").hidden = true;
    $("#pass").value = "";
    $("#lockErr").textContent = msg;
    setTimeout(() => $("#pass").focus(), 100);
  }

  async function start() {
    $("#lockForm").onsubmit = async (e) => {
      e.preventDefault();
      const btn = $("#lockBtn");
      if (btn.disabled) return;
      btn.disabled = true; btn.textContent = "Entrando…"; $("#lockErr").textContent = "";
      try {
        await SiteStore.api("login", { method: "POST", body: { key: await deriveKey($("#pass").value.trim()) } });
        await enter();
      } catch (err) {
        $("#lockErr").textContent = errorText(err);
        $("#lockForm").classList.remove("is-wrong");
        void $("#lockForm").offsetWidth;
        $("#lockForm").classList.add("is-wrong");
        if (err.code === "wrong") $("#pass").value = "";
        $("#pass").focus();
      } finally { btn.disabled = false; btn.textContent = "Entrar"; }
    };
    if (!SiteStore.online) return showLock("O painel só funciona pelo endereço do site na internet.");
    try { await enter(); } catch (e) { showLock(e.code === "login" ? "" : errorText(e)); }
  }

  async function enter() {
    // sessão vencida no meio de uma edição: mantém o que foi feito e salva depois de entrar
    const pending = dirty && D;
    if (!pending) D = await SiteStore.loadAdmin();
    $("#lock").hidden = true;
    $("#app").hidden = false;
    go(pending ? view : "home");
    if (pending) await persist();
  }

  /* ================= salvar ================= */
  function setState(s) {
    const el = $("#saveState");
    el.classList.toggle("is-saving", s === "saving");
    el.classList.toggle("is-error", s === "error");
    el.innerHTML = s === "saving" ? "Salvando…" : s === "error" ? `<button type="button" data-retry>Não salvou. Tentar de novo</button>` : `${icon("check")} Tudo salvo`;
  }

  let saving = 0;
  async function persist(msg = "Salvo ✓") {
    dirty = true;
    saving++;
    setState("saving");
    try {
      await SiteStore.save(D);
      saving--;
      if (!saving) { dirty = false; setState("saved"); }
      if (msg) toast(msg);
      return true;
    } catch (e) {
      saving--;
      console.error(e);
      if (e.code === "conflict") {
        // outro aparelho salvou antes: mostra a versão atual em vez de apagar a edição de lá
        try {
          D = await SiteStore.loadAdmin();
          dirty = false;
          sheet.close();
          renderView();
          toast("O site foi alterado em outro aparelho. Carreguei a versão atual: refaça sua última mudança.", 7000);
          return false;
        } catch { /* cai no aviso de não salvou */ }
      }
      setState("error");
      if (e.code === "login") { sheet.close(); showLock("Sua sessão terminou. Entre de novo para salvar a alteração."); }
      else toast(errorText(e), 5000);
      return false;
    }
  }
  window.addEventListener("beforeunload", (e) => { if (dirty) e.preventDefault(); });

  /* ================= navegação ================= */
  const TITLES = {
    home: "Início", services: "Serviços", posts: "Novidades", courses: "Cursos", more: "Mais",
    testimonials: "Depoimentos", gallery: "Trabalhos", faq: "Perguntas", care: "Cuidados", categories: "Categorias"
  };
  const TAB_OF = { testimonials: "more", courses: "more", faq: "more", care: "more", categories: "services" };

  function go(v) {
    view = v;
    $("#viewTitle").textContent = TITLES[v] || "";
    const tab = TAB_OF[v] || v;
    $$(".tabbar button").forEach((b) => {
      if (b.dataset.view === tab) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    renderView();
    const el = $("#view");
    [...el.children, ...$$(".quick button", el)].forEach((x) => x.style.setProperty("--i", Math.min([...x.parentNode.children].indexOf(x), 6)));
    el.classList.remove("is-entering");
    void el.offsetWidth;
    el.classList.add("is-entering");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function renderView() {
    $("#view").classList.remove("is-entering");
    const fn = VIEWS[view] || VIEWS.home;
    $("#view").innerHTML = fn();
    setState(saving ? "saving" : dirty ? "error" : "saved");
  }

  const backLink = (to, label) => `<button class="btn btn--ghost" data-go="${to}" style="padding-left:0;margin:-6px 0 6px">${icon("back")} ${label}</button>`;

  const photoRows = (kind, empty) => `<section class="block"><div class="rows">${D[kind].map((t) => `
          <div class="row ${t.active === false ? "is-off" : ""}">
            ${t.image ? `<img class="row__thumb row__thumb--tall" src="${esc(t.image)}" alt="">` : `<span class="row__thumb row__thumb--tall">${icon("image")}</span>`}
            <button class="row__main" data-edit-photo="${esc(t.id)}" data-kind="${kind}">
              <div class="row__title">${esc(kind === "gallery" ? t.service || "Trabalho" : t.handle ? "@" + t.handle : "Cliente")}</div>
              <div class="row__sub">${esc([kind === "gallery" ? "" : t.service, t.quote].filter(Boolean).join(" · "))}</div>
            </button>
            <button class="vis ${t.active === false ? "is-off" : ""}" data-vis-photo="${esc(t.id)}" data-kind="${kind}" aria-label="${t.active === false ? "Mostrar no site" : "Esconder do site"}">${icon(t.active === false ? "eyeOff" : "eye")}</button>
          </div>`).join("") || `<div class="empty">${icon("image")}<p>${empty}</p></div>`}</div></section>`;

  /* ================= telas ================= */
  const VIEWS = {
    home() {
      const a = D.announcement;
      const h = D.hours.find((x) => x.day === new Date().getDay());
      const nServ = D.services.filter((s) => s.active !== false).length;
      const nPosts = D.posts.filter((p) => p.active !== false).length;
      const nWorks = D.gallery.filter((t) => t.active !== false).length;
      return `
        <div class="welcome"><h2>Olá, ${esc(D.profile.nickname || "Júlia")} ✨</h2><p>O que vamos atualizar hoje?</p></div>
        <div class="quick">
          <button data-go="services"><span class="quick__ic">${icon("list")}</span><span>Preços e serviços<small>${nServ} no site</small></span></button>
          <button data-new="post"><span class="quick__ic">${icon("news")}</span><span>Postar novidade<small>${nPosts} publicada${nPosts === 1 ? "" : "s"}</small></span></button>
          <button data-new="work"><span class="quick__ic">${icon("image")}</span><span>Adicionar trabalho<small>${nWorks ? nWorks + " no site" : "nenhuma foto ainda"}</small></span></button>
          <button data-go="testimonials"><span class="quick__ic">${icon("heart")}</span><span>Depoimentos<small>${D.testimonials.filter((t) => t.active !== false).length} no site</small></span></button>
        </div>

        <section class="block">
          <div class="block__head"><h2>Aviso no topo do site</h2>
            <label class="switch" aria-label="Mostrar aviso"><input type="checkbox" id="annOn" ${a.active ? "checked" : ""}><span class="switch__track"></span></label></div>
          <p class="block__hint">Um cartão logo abaixo dos botões. A primeira frase vira o título. Ótima para promoções e datas especiais.</p>
          <div class="block__body">
            <div class="preview-ann ${a.active ? "" : "is-off"}" id="annPrev"><span id="annPrevTxt">${esc(a.text || "Seu aviso aparece aqui")}</span></div>
            <div class="field"><label for="annText">Texto do aviso</label><textarea class="textarea" id="annText" rows="2" maxlength="140">${esc(a.text)}</textarea><small>Até 140 letras.</small></div>
            <div class="field"><label for="annBtn">Texto do botão <small>(leva ao agendamento)</small></label><input class="input" id="annBtn" value="${esc(a.button)}" placeholder="Ex.: Agendar"></div>
            <button class="btn btn--primary btn--block" id="annSave">Salvar aviso</button>
          </div>
        </section>

        <section class="block">
          <div class="block__head"><h2>Hoje</h2></div>
          <div class="today">${icon("clock")} ${WEEK[new Date().getDay()]}: <b>${!D.showHours ? "horários não divulgados" : h && !h.closed ? `${esc(h.open)} às ${esc(h.close)}` : "fechado"}</b></div>
          <button class="add" data-edit="hours">${icon("edit")} Alterar horários</button>
        </section>`;
    },

    services() {
      return `<div class="note">Toque num serviço para mudar <b>preço, nome ou descrição</b>. O olho ${icon("eye")} mostra ou esconde o serviço do site sem apagar.</div>` +
        D.categories.map((c) => {
          const list = D.services.filter((s) => s.cat === c.id);
          return `<section class="block">
            <div class="block__head"><h2>${esc(c.name)}</h2><button class="btn btn--ghost" style="min-height:36px;padding:.2rem .4rem;font-size:.8rem" data-edit-cat="${esc(c.id)}">${icon("edit")} Editar</button></div>
            <div class="rows">${list.map((s) => `
              <div class="row ${s.active === false ? "is-off" : ""}">
                <button class="row__main" data-edit-svc="${esc(s.id)}">
                  <div class="row__title">${esc(s.name)}${s.featured ? `<span class="pill">Mais pedido</span>` : ""}${s.active === false ? `<span class="pill pill--off">Oculto</span>` : ""}</div>
                  <div class="row__sub">${s.cash ? `${money(s.cash)} à vista` : "Sob consulta"}${s.cash && s.card != null && s.card !== "" ? ` · ${money(s.card)} cartão` : ""}</div>
                </button>
                <button class="vis ${s.active === false ? "is-off" : ""}" data-vis-svc="${esc(s.id)}" aria-label="${s.active === false ? "Mostrar no site" : "Esconder do site"}">${icon(s.active === false ? "eyeOff" : "eye")}</button>
              </div>`).join("") || `<p class="empty">Nenhum serviço nesta categoria.</p>`}</div>
            <button class="add" data-new-svc="${esc(c.id)}">${icon("plus")} Adicionar serviço</button>
          </section>`;
        }).join("");
    },

    posts() {
      const list = [...D.posts].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
      return `<button class="add" data-new="post">${icon("plus")} Postar nova novidade</button>
        <section class="block"><div class="rows">${list.map((p) => `
          <div class="row ${p.active === false ? "is-off" : ""}">
            ${p.image ? `<img class="row__thumb" src="${esc(p.image)}" alt="">` : `<span class="row__thumb">${icon("news")}</span>`}
            <button class="row__main" data-edit-post="${esc(p.id)}">
              <div class="row__title">${esc(p.title || "Sem título")}${p.active === false ? `<span class="pill pill--off">Rascunho</span>` : `<span class="pill pill--ok">No site</span>`}</div>
              <div class="row__sub">${p.date ? p.date.split("-").reverse().join("/") : ""} · ${esc((p.text || "").slice(0, 60))}</div>
            </button>
            <span class="row__chev">${icon("chevron")}</span>
          </div>`).join("") || `<div class="empty">${icon("news")}<p>Nenhuma novidade ainda.<br>Que tal contar uma promoção ou novidade do espaço?</p></div>`}</div></section>`;
    },

    courses() {
      const label = { open: ["Inscrições abertas", "pill--ok"], soon: ["Em breve", ""], hidden: ["Oculto", "pill--off"] };
      return backLink("more", "Mais") + `<div class="note">A seção de cursos só aparece no site quando houver um curso <b>aberto</b> ou <b>em breve</b>.</div>
        <button class="add" data-new="course">${icon("plus")} Criar curso</button>
        <section class="block"><div class="rows">${D.courses.map((c) => `
          <div class="row ${c.status === "hidden" ? "is-off" : ""}">
            ${c.image ? `<img class="row__thumb" src="${esc(c.image)}" alt="">` : `<span class="row__thumb">${icon("cap")}</span>`}
            <button class="row__main" data-edit-course="${esc(c.id)}">
              <div class="row__title">${esc(c.name)}<span class="pill ${label[c.status]?.[1] || ""}">${label[c.status]?.[0] || ""}</span></div>
              <div class="row__sub">${esc([c.dates, c.price].filter(Boolean).join(" · ") || "Toque para completar as informações")}</div>
            </button>
            <span class="row__chev">${icon("chevron")}</span>
          </div>`).join("") || `<div class="empty">${icon("cap")}<p>Nenhum curso cadastrado.</p></div>`}</div></section>`;
    },

    more() {
      const item = (key, ic, title, sub) => `<div class="row"><span class="row__ic">${icon(ic)}</span>
        <button class="row__main" ${key}><div class="row__title">${title}</div><div class="row__sub">${sub}</div></button><span class="row__chev">${icon("chevron")}</span></div>`;
      return `
        <section class="block menu"><div class="block__head"><h2>Conteúdo</h2></div><div class="rows">
          ${item('data-go="testimonials"', "heart", "Depoimentos", "Prints de clientes")}
          ${item('data-edit="bridal"', "veil", "Seção de noivas", D.bridal.active ? "Aparece no site" : "Oculta")}
          ${item('data-go="courses"', "cap", "Cursos", D.courses.length ? `${D.courses.length} cadastrado${D.courses.length === 1 ? "" : "s"}` : "Nenhum cadastrado")}
          ${item('data-go="care"', "shield", "Cuidados antes e depois", "Orientações por procedimento")}
          ${item('data-go="faq"', "help", "Perguntas frequentes", `${D.faq.length} perguntas`)}
        </div></section>
        <section class="block menu"><div class="block__head"><h2>Meu espaço</h2></div><div class="rows">
          ${item('data-edit="profile"', "pin", "Perfil, contato e endereço", "Nome, sobre mim, foto, WhatsApp")}
          ${item('data-edit="hours"', "clock", "Horários de funcionamento", "Dias e horários de atendimento")}
          ${item('data-edit="policies"', "card", "Sinal, cancelamento e pagamento", D.policies.deposit ? `Sinal de ${esc(D.policies.deposit)}%` : "Sem sinal cadastrado")}
          ${item('data-go="categories"', "list", "Categorias de serviço", "Textos e lembrete de manutenção")}
        </div></section>
        <section class="block menu"><div class="block__head"><h2>Segurança</h2></div><div class="rows">
          ${item('data-edit="backup"', "download", "Cópia de segurança", "Baixar ou restaurar tudo")}
          ${item('data-edit="password"', "lock", "Trocar senha", "Senha de acesso ao painel")}
          ${item('data-logout', "back", "Sair do painel", "")}
        </div></section>
        <p class="hint" style="text-align:center;margin-top:10px">${D.updatedAt ? `Última alteração: ${new Date(D.updatedAt).toLocaleString("pt-BR")}` : ""}</p>`;
    },

    testimonials() {
      return backLink("more", "Mais") + `<div class="note">Use prints dos stories em que as clientes marcaram você, com a autorização delas. Formato em pé (como story) fica melhor.</div>
        <button class="add" data-new="testimonial">${icon("plus")} Adicionar depoimento</button>` + photoRows("testimonials", "Nenhum depoimento ainda. A seção aparece no site quando você adicionar o primeiro.");
    },

    gallery() {
      return `<div class="note">Suas fotos de penteados, tranças, noivas e alinhamentos. Formato em pé fica melhor. Peça autorização de quem aparece na foto. <b>Sem fotos, o site convida a ver o seu Instagram.</b></div>
        <button class="add" data-new="work">${icon("plus")} Adicionar trabalho</button>` + photoRows("gallery", "Nenhuma foto ainda.");
    },

    faq() {
      return backLink("more", "Mais") + `<button class="add" data-new="faq">${icon("plus")} Nova pergunta</button>
        <section class="block"><div class="rows">${D.faq.map((f) => `
          <div class="row"><button class="row__main" data-edit-faq="${esc(f.id)}"><div class="row__title">${esc(f.q)}</div><div class="row__sub">${esc(f.a)}</div></button><span class="row__chev">${icon("chevron")}</span></div>`).join("")}</div></section>`;
    },

    care() {
      return backLink("more", "Mais") + `<button class="add" data-new="care">${icon("plus")} Novo procedimento</button>
        <section class="block"><div class="rows">${D.care.map((c) => `
          <div class="row"><button class="row__main" data-edit-care="${esc(c.id)}"><div class="row__title">${esc(c.title)}</div><div class="row__sub">${(c.before || []).length} cuidados antes · ${(c.after || []).length} depois</div></button><span class="row__chev">${icon("chevron")}</span></div>`).join("")}</div></section>`;
    },

    categories() {
      return backLink("services", "Serviços") + `<section class="block"><div class="rows">${D.categories.map((c) => `
          <div class="row"><button class="row__main" data-edit-cat="${esc(c.id)}"><div class="row__title">${esc(c.name)}</div><div class="row__sub">${c.returnDays ? `Lembrete de manutenção: ${esc(c.returnDays)} dias` : "Sem lembrete"}</div></button><span class="row__chev">${icon("chevron")}</span></div>`).join("")}</div></section>`;
    }
  };

  /* ================= janela de edição ================= */
  const sheet = {
    open({ step = "", title = "", body = "", foot = "" }) {
      $("#sheetStep").textContent = step;
      $("#sheetTitle").textContent = title;
      $("#sheetBody").innerHTML = body;
      $("#sheetFoot").innerHTML = foot;
      $("#sheetBody").scrollTop = 0;
      const el = $("#sheet");
      if (!el.classList.contains("is-open")) {
        $("#sheetBody").classList.remove("is-step");
        void el.offsetWidth;
        $("#sheetBody").classList.add("is-step");
        el.classList.add("is-open");
        el.setAttribute("aria-hidden", "false");
        document.documentElement.style.overflow = "hidden";
      }
    },
    close() {
      const el = $("#sheet");
      el.classList.remove("is-open");
      el.setAttribute("aria-hidden", "true");
      document.documentElement.style.overflow = "";
    }
  };

  function fieldHTML(f, v) {
    const id = "f_" + f.k;
    const lab = `<label for="${id}">${f.label}${f.optional ? " <small>(opcional)</small>" : ""}</label>`;
    const hint = f.hint ? `<small>${f.hint}</small>` : "";
    const ph = f.ph ? ` placeholder="${esc(f.ph)}"` : "";
    switch (f.type) {
      case "textarea":
        return `<div class="field">${lab}<textarea class="textarea" id="${id}" rows="${f.rows || 3}"${ph}${f.max ? ` maxlength="${f.max}"` : ""}>${esc(v)}</textarea>${hint}</div>`;
      case "lines":
        return `<div class="field">${lab}<textarea class="textarea" id="${id}" rows="${f.rows || 4}"${ph}>${esc((v || []).join("\n"))}</textarea><small>${f.hint || "Um item por linha."}</small></div>`;
      case "money":
        return `<div class="field">${lab}<div class="money"><input class="input" id="${id}" inputmode="decimal" value="${esc(moneyField(v))}"${ph}></div>${hint}</div>`;
      case "number":
        return `<div class="field">${lab}<input class="input" id="${id}" type="number" inputmode="numeric" min="${f.min ?? 0}" max="${f.maxN ?? ""}" value="${esc(v ?? "")}"${ph}>${hint}</div>`;
      case "date":
        return `<div class="field">${lab}<input class="input" id="${id}" type="date" value="${esc(v)}">${hint}</div>`;
      case "select":
        return `<div class="field">${lab}<select class="select input" id="${id}">${f.options.map(([val, l]) => `<option value="${esc(val)}" ${String(v) === String(val) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>${hint}</div>`;
      case "switch":
        return `<label class="switch-row"><span class="switch-row__txt"><b>${f.label}</b>${f.hint ? `<small>${f.hint}</small>` : ""}</span>
          <span class="switch"><input type="checkbox" id="${id}" ${v ? "checked" : ""}><span class="switch__track"></span></span></label>`;
      case "image":
        return `<div class="field"><span class="label">${f.label}${f.optional ? " <small>(opcional)</small>" : ""}</span>
          <div class="imgfield"><div class="imgfield__prev ${f.tall ? "imgfield__prev--tall" : ""}" id="${id}_prev">${v ? `<img src="${esc(v)}" alt="">` : icon("image")}</div>
          <div class="imgfield__btns"><label class="btn btn--soft">${icon("upload")} ${v ? "Trocar foto" : "Escolher foto"}<input type="file" accept="image/*" data-img="${f.k}"></label>
          <button type="button" class="btn btn--ghost" data-img-remove="${f.k}" ${v ? "" : "hidden"}>${icon("trash")} Remover</button></div></div>${hint}</div>`;
      default:
        return `<div class="field">${lab}<input class="input" id="${id}" type="${f.inputType || "text"}" ${f.inputmode ? `inputmode="${f.inputmode}"` : ""} value="${esc(v)}"${ph}${f.max ? ` maxlength="${f.max}"` : ""}>${hint}</div>`;
    }
  }

  function compressImage(file, max = 1080, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const r = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * r);
        c.height = Math.round(img.height * r);
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("imagem inválida")); };
      img.src = url;
    });
  }

  /**
   * Formulário genérico.
   * fields: lista de campos ou {row:[campo, campo]} para dois lado a lado.
   */
  function openForm({ step = "", title, fields, value = {}, onSave, onDelete, deleteLabel = "Apagar", move, intro = "" }) {
    const imgs = {};
    const flat = fields.flatMap((f) => (f.row ? f.row : [f]));
    const body = intro + fields.map((f) => f.row
      ? `<div class="grid2">${f.row.map((x) => fieldHTML(x, value[x.k])).join("")}</div>`
      : fieldHTML(f, value[f.k])).join("")
      + (move ? `<div class="move"><button type="button" class="btn btn--soft" data-move="-1">${icon("up")} Mover para cima</button><button type="button" class="btn btn--soft" data-move="1">${icon("down")} Para baixo</button></div>` : "")
      + (onDelete ? `<div class="danger-zone"><button type="button" class="btn btn--danger btn--block" data-delete>${icon("trash")} ${deleteLabel}</button></div>` : "");
    sheet.open({ step, title, body, foot: `<button class="btn btn--primary btn--block btn--lg" data-save>${icon("check")} Salvar</button>` });

    const root = $("#sheetBody");
    $$("[data-img]", root).forEach((inp) => inp.onchange = async () => {
      const file = inp.files[0];
      if (!file) return;
      const f = flat.find((x) => x.k === inp.dataset.img);
      try {
        toast("Preparando foto…");
        imgs[f.k] = await compressImage(file, f.max || 1080);
        $(`#f_${f.k}_prev`).innerHTML = `<img src="${imgs[f.k]}" alt="">`;
        $(`[data-img-remove="${f.k}"]`).hidden = false;
        toast("Foto pronta ✓ Toque em Salvar");
      } catch { toast("Não consegui abrir essa foto. Tente outra."); }
    });
    $$("[data-img-remove]", root).forEach((b) => b.onclick = () => {
      const k = b.dataset.imgRemove;
      imgs[k] = "";
      $(`#f_${k}_prev`).innerHTML = icon("image");
      b.hidden = true;
    });
    $$("[data-move]", root).forEach((b) => b.onclick = async () => { if (move(Number(b.dataset.move))) { await persist("Ordem alterada ✓"); renderView(); } });
    const del = $("[data-delete]", root);
    if (del) del.onclick = async () => {
      if (!confirm("Tem certeza? Isso não pode ser desfeito.")) return;
      onDelete();
      sheet.close();
      renderView();
      await persist("Apagado");
      renderView();
    };

    $("[data-save]").onclick = async (e) => {
      const btn = e.currentTarget;
      const out = {};
      for (const f of flat) {
        const el = $("#f_" + f.k);
        let v;
        switch (f.type) {
          case "money": v = parseMoney(el.value); break;
          case "number": v = el.value === "" ? null : Number(el.value); break;
          case "switch": v = el.checked; break;
          case "lines": v = el.value.split("\n").map((s) => s.trim()).filter(Boolean); break;
          case "image": v = f.k in imgs ? imgs[f.k] : (value[f.k] || ""); break;
          default: v = el.value.trim(); if (f.inputType === "url" && v && !/^[a-z]+:/i.test(v)) v = "https://" + v;
        }
        if (f.required && (v === "" || v === null || (Array.isArray(v) && !v.length))) {
          toast(`Preencha: ${f.label.replace(/<[^>]+>/g, "")}`);
          if (el) { el.focus(); el.scrollIntoView({ block: "center" }); }
          return;
        }
        out[f.k] = v;
      }
      const ok = onSave(out);
      if (ok === false) return;
      btn.disabled = true;
      if (await persist()) { sheet.close(); renderView(); }
      btn.disabled = false;
    };
  }

  const moveIn = (arr, item, dir, sameGroup = () => true) => {
    const i = arr.indexOf(item);
    let j = i + dir;
    while (j >= 0 && j < arr.length && !sameGroup(arr[j])) j += dir;
    if (j < 0 || j >= arr.length) { toast(dir < 0 ? "Já é o primeiro" : "Já é o último"); return false; }
    [arr[i], arr[j]] = [arr[j], arr[i]];
    return true;
  };

  /* ---------- formulários específicos ---------- */
  function editService(s, catId) {
    const isNew = !s;
    s = s || { id: SiteStore.uid("s"), cat: catId, name: "", cash: null, card: null, duration: "", desc: "", active: true, featured: false };
    openForm({
      step: isNew ? "Novo serviço" : "Editar serviço",
      title: isNew ? "Novo serviço" : s.name,
      value: s,
      fields: [
        { k: "name", label: "Nome do serviço", required: true, ph: "Ex.: Penteado semipreso" },
        { k: "cat", label: "Categoria", type: "select", options: D.categories.map((c) => [c.id, c.name]) },
        { row: [{ k: "cash", label: "À vista", type: "money", optional: true, ph: "0,00", hint: "Vazio = “Sob consulta”." }, { k: "card", label: "No cartão", type: "money", optional: true, ph: "0,00" }] },
        { k: "desc", label: "Descrição curta", type: "textarea", optional: true, rows: 2, max: 120, hint: "Aparece embaixo do nome." },
        { k: "duration", label: "Duração", optional: true, ph: "Ex.: 40 min" },
        { k: "featured", label: "Destacar como “Mais pedido”", type: "switch" },
        { k: "active", label: "Mostrar no site", type: "switch", hint: "Desligue para esconder sem apagar." }
      ],
      move: isNew ? null : (dir) => moveIn(D.services, s, dir, (x) => x.cat === s.cat),
      onDelete: isNew ? null : () => { D.services = D.services.filter((x) => x !== s); },
      deleteLabel: "Apagar serviço",
      onSave(v) { Object.assign(s, v); if (isNew && !D.services.includes(s)) D.services.push(s); }
    });
  }

  function editPost(p) {
    const isNew = !p;
    p = p || { id: SiteStore.uid("p"), active: true, date: today(), title: "", text: "", image: "", button: "agendar" };
    openForm({
      step: isNew ? "Nova novidade" : "Editar novidade",
      title: isNew ? "O que há de novo?" : p.title,
      value: p,
      fields: [
        { k: "title", label: "Título", required: true, ph: "Ex.: Promoção de Dia das Mães", max: 70 },
        { k: "text", label: "Texto", type: "textarea", rows: 4, ph: "Conte os detalhes…" },
        { k: "image", label: "Foto", type: "image", optional: true },
        { k: "date", label: "Data", type: "date" },
        { k: "button", label: "Botão", type: "select", options: [["", "Sem botão"], ["agendar", "Agendar horário"], ["whatsapp", "Falar no WhatsApp"], ["link", "Abrir um link"]] },
        { k: "link", label: "Link (se escolheu “Abrir um link”)", optional: true, inputType: "url", ph: "https://" },
        { k: "linkLabel", label: "Texto do botão do link", optional: true, ph: "Saiba mais" },
        { k: "active", label: "Publicada no site", type: "switch", hint: "Desligue para guardar como rascunho." }
      ],
      onDelete: isNew ? null : () => { D.posts = D.posts.filter((x) => x !== p); },
      deleteLabel: "Apagar novidade",
      onSave(v) { Object.assign(p, v); if (isNew && !D.posts.includes(p)) D.posts.push(p); }
    });
  }

  function editCourse(c) {
    const isNew = !c;
    c = c || { id: SiteStore.uid("c"), status: "open", name: "", summary: "", topics: "", hours: "", dates: "", format: "", price: "", seats: "", certificate: true, image: "" };
    openForm({
      step: isNew ? "Novo curso" : "Editar curso",
      title: isNew ? "Novo curso" : c.name,
      value: c,
      fields: [
        { k: "name", label: "Nome do curso", required: true, ph: "Ex.: Penteados para iniciantes" },
        { k: "status", label: "Situação", type: "select", options: [["open", "Inscrições abertas"], ["soon", "Em breve (aceita lista de espera)"], ["hidden", "Oculto (não aparece no site)"]] },
        { k: "summary", label: "Resumo", type: "textarea", rows: 3, optional: true, ph: "Para quem é e o que se aprende" },
        { k: "topics", label: "O que vai aprender", type: "textarea", rows: 5, optional: true, hint: "Um tópico por linha.", ph: "Preparação dos fios\nCoques\nTranças" },
        { row: [{ k: "hours", label: "Carga horária", optional: true, ph: "Ex.: 16h" }, { k: "seats", label: "Vagas", optional: true, ph: "Ex.: 6 vagas" }] },
        { k: "dates", label: "Datas", optional: true, ph: "Ex.: 18 e 19 de janeiro" },
        { k: "price", label: "Investimento", optional: true, ph: "Ex.: R$ 450 ou 3x de R$ 150" },
        { k: "format", label: "Formato / local", optional: true, ph: "Ex.: Presencial, com modelo" },
        { k: "certificate", label: "Inclui certificado", type: "switch" },
        { k: "image", label: "Foto de capa", type: "image", optional: true }
      ],
      move: isNew ? null : (dir) => moveIn(D.courses, c, dir),
      onDelete: isNew ? null : () => { D.courses = D.courses.filter((x) => x !== c); },
      deleteLabel: "Apagar curso",
      onSave(v) { Object.assign(c, v); if (isNew && !D.courses.includes(c)) D.courses.push(c); }
    });
  }

  // fotos de trabalhos (gallery) e prints de depoimentos (testimonials)
  function editPhoto(kind, t) {
    const isNew = !t;
    const work = kind === "gallery";
    const noun = work ? "trabalho" : "depoimento";
    t = t || { id: SiteStore.uid("t"), active: true, image: "", handle: "", service: "", quote: "" };
    openForm({
      step: isNew ? `Novo ${noun}` : `Editar ${noun}`,
      title: isNew ? `Novo ${noun}` : work ? t.service || "Trabalho" : t.handle ? "@" + t.handle : "Depoimento",
      value: t,
      fields: [
        { k: "image", label: work ? "Foto" : "Print do story", type: "image", tall: true, required: true, max: 900 },
        { k: "service", label: "Serviço", optional: true, ph: "Ex.: Coque" },
        { k: "handle", label: "@ da cliente", optional: true, ph: "sem o @", hint: "Só com a autorização da pessoa." },
        { k: "quote", label: work ? "Legenda" : "Frase de destaque", optional: true, max: 90 },
        { k: "active", label: "Mostrar no site", type: "switch" }
      ],
      move: isNew ? null : (dir) => moveIn(D[kind], t, dir),
      onDelete: isNew ? null : () => { D[kind] = D[kind].filter((x) => x !== t); },
      deleteLabel: `Apagar ${noun}`,
      onSave(v) { v.handle = (v.handle || "").replace(/^@/, ""); Object.assign(t, v); if (isNew && !D[kind].includes(t)) D[kind].push(t); }
    });
  }

  function editBridal() {
    openForm({
      step: "Conteúdo", title: "Seção de noivas", value: D.bridal,
      fields: [
        { k: "active", label: "Mostrar no site", type: "switch" },
        { k: "title", label: "Título", required: true },
        { k: "text", label: "Texto", type: "textarea", rows: 3 },
        { k: "items", label: "Itens da lista", type: "lines", rows: 4 }
      ],
      onSave(v) { Object.assign(D.bridal, v); }
    });
  }

  function editFaq(f) {
    const isNew = !f;
    f = f || { id: SiteStore.uid("f"), q: "", a: "" };
    openForm({
      step: isNew ? "Nova pergunta" : "Editar pergunta", title: isNew ? "Nova pergunta" : "Pergunta", value: f,
      fields: [{ k: "q", label: "Pergunta", required: true }, { k: "a", label: "Resposta", type: "textarea", rows: 4, required: true }],
      move: isNew ? null : (dir) => moveIn(D.faq, f, dir),
      onDelete: isNew ? null : () => { D.faq = D.faq.filter((x) => x !== f); },
      onSave(v) { Object.assign(f, v); if (isNew && !D.faq.includes(f)) D.faq.push(f); }
    });
  }

  function editCare(c) {
    const isNew = !c;
    c = c || { id: SiteStore.uid("c"), title: "", before: [], after: [] };
    openForm({
      step: isNew ? "Novo procedimento" : "Cuidados", title: isNew ? "Novo procedimento" : c.title, value: c,
      fields: [
        { k: "title", label: "Procedimento", required: true, ph: "Ex.: Tranças" },
        { k: "before", label: "Cuidados ANTES", type: "lines", rows: 4 },
        { k: "after", label: "Cuidados DEPOIS", type: "lines", rows: 4 }
      ],
      move: isNew ? null : (dir) => moveIn(D.care, c, dir),
      onDelete: isNew ? null : () => { D.care = D.care.filter((x) => x !== c); },
      onSave(v) { Object.assign(c, v); if (isNew && !D.care.includes(c)) D.care.push(c); }
    });
  }

  function editCategory(c) {
    openForm({
      step: "Categoria", title: c.name, value: c,
      fields: [
        { k: "name", label: "Nome", required: true },
        { k: "intro", label: "Texto de apresentação", type: "textarea", rows: 2, optional: true },
        { k: "returnDays", label: "Lembrete de manutenção (dias)", type: "number", optional: true, hint: "Depois de agendar, o site sugere à cliente um lembrete no celular. Deixe vazio para não sugerir." }
      ],
      move: (dir) => moveIn(D.categories, c, dir),
      onSave(v) { Object.assign(c, v); }
    });
  }

  function editProfile() {
    openForm({
      step: "Meu espaço", title: "Perfil e contato", value: D.profile,
      fields: [
        { k: "photo", label: "Sua foto", type: "image", optional: true, max: 700, hint: "Sem foto, o site mostra o monograma da sua marca." },
        { row: [{ k: "brand", label: "Nome da marca", required: true }, { k: "nickname", label: "Apelido", optional: true }] },
        { k: "tagline", label: "Frase abaixo do nome", ph: "Penteados & Alinhamento Capilar" },
        { k: "roles", label: "O que você faz", type: "textarea", rows: 2 },
        { k: "about", label: "Sobre mim", type: "textarea", rows: 6, hint: "Cada linha vira um parágrafo." },
        { k: "whatsapp", label: "WhatsApp (só números)", required: true, inputmode: "numeric", hint: "Com 55 + DDD. Ex.: 5588988858922" },
        { k: "phoneDisplay", label: "Telefone como aparece no site", ph: "(88) 98885-8922" },
        { k: "instagram", label: "Instagram", ph: "sem o @" },
        { k: "placeName", label: "Nome do espaço" },
        { k: "address", label: "Endereço", optional: true, hint: "Rua, número e bairro. Vazio = o site mostra só a cidade." },
        { k: "city", label: "Cidade, estado e CEP" },
        { k: "visitNote", label: "Aviso sobre o atendimento", type: "textarea", rows: 2 },
        { k: "mapsUrl", label: "Link do Google Maps", optional: true, inputType: "url" },
        { k: "rating", label: "Nota no Google", optional: true, ph: "5,0", hint: "Deixe vazio para não mostrar." }
      ],
      onSave(v) {
        v.whatsapp = v.whatsapp.replace(/\D/g, "");
        v.instagram = (v.instagram || "").replace(/^@/, "");
        if (v.whatsapp.length < 12) { toast("Confira o WhatsApp: 55 + DDD + número"); return false; }
        Object.assign(D.profile, v);
      }
    });
  }

  function editPolicies() {
    openForm({
      step: "Meu espaço", title: "Sinal e pagamento", value: D.policies,
      fields: [
        { k: "deposit", label: "Sinal para reservar (%)", type: "number", maxN: 100, required: true, hint: "0 = não cobra sinal." },
        { k: "depositText", label: "Explicação do sinal", type: "textarea", rows: 2 },
        { k: "cancelText", label: "Regra de cancelamento", type: "textarea", rows: 2 },
        { k: "payments", label: "Formas de pagamento", type: "lines", rows: 4, hint: "Uma por linha. Ex.: Pix, Dinheiro. Vazio = não mostra." }
      ],
      onSave(v) { Object.assign(D.policies, v); }
    });
  }

  function editHours() {
    const order = [1, 2, 3, 4, 5, 6, 0];
    const rows = order.map((d) => {
      const h = D.hours.find((x) => x.day === d) || { day: d, closed: true, open: "08:00", close: "18:00" };
      return `<div class="hours-row ${h.closed ? "is-closed" : ""}" data-day="${d}">
        <span class="hours-row__day">${WEEK[d]}</span>
        <label class="switch"><span style="font-size:.82rem;color:var(--muted)">${h.closed ? "Fechado" : "Aberto"}</span><input type="checkbox" ${h.closed ? "" : "checked"} data-open><span class="switch__track"></span></label>
        <div class="hours-row__times"><input class="input" type="time" value="${esc(h.open || "08:00")}" data-from aria-label="Abre"><span>às</span><input class="input" type="time" value="${esc(h.close || "18:00")}" data-to aria-label="Fecha"></div>
      </div>`;
    }).join("");
    sheet.open({
      step: "Meu espaço", title: "Horários",
      body: `<div class="note">Esses horários aparecem no site, definem o “Aberto agora” e quais dias podem ser escolhidos ao agendar.</div>
        <label class="switch-row"><span class="switch-row__txt"><b>Mostrar horários no site</b><small>Desligado, o site mostra “Atendimento com hora marcada”.</small></span>
          <span class="switch"><input type="checkbox" id="showHours" ${D.showHours ? "checked" : ""}><span class="switch__track"></span></span></label>${rows}`,
      foot: `<button class="btn btn--primary btn--block btn--lg" data-save>${icon("check")} Salvar</button>`
    });
    const root = $("#sheetBody");
    $$("[data-open]", root).forEach((cb) => cb.onchange = () => {
      const row = cb.closest(".hours-row");
      row.classList.toggle("is-closed", !cb.checked);
      cb.previousElementSibling.textContent = cb.checked ? "Aberto" : "Fechado";
    });
    $("[data-save]").onclick = async () => {
      const out = $$(".hours-row", root).map((r) => ({
        day: Number(r.dataset.day), closed: !$("[data-open]", r).checked, open: $("[data-from]", r).value, close: $("[data-to]", r).value
      }));
      const bad = out.find((h) => !h.closed && (!h.open || !h.close || h.open >= h.close));
      if (bad) { toast(`Confira o horário de ${WEEK[bad.day]}`); return; }
      D.showHours = $("#showHours").checked;
      D.hours = out.sort((a, b) => a.day - b.day);
      if (await persist()) { sheet.close(); renderView(); }
    };
  }

  function editPassword() {
    sheet.open({
      step: "Segurança", title: "Trocar senha",
      body: `<div class="note">Ao trocar, os outros aparelhos conectados precisam entrar de novo.</div>
        <div class="field"><label for="p0">Senha atual</label><input class="input" id="p0" type="password" autocomplete="current-password" maxlength="100"></div>
        <div class="field"><label for="p1">Nova senha</label><input class="input" id="p1" type="password" autocomplete="new-password" maxlength="100"><small>Pelo menos 10 caracteres. Uma frase curta é fácil de lembrar.</small></div>
        <div class="field"><label for="p2">Repita a nova senha</label><input class="input" id="p2" type="password" autocomplete="new-password" maxlength="100"></div>`,
      foot: `<button class="btn btn--primary btn--block btn--lg" data-save>${icon("check")} Trocar senha</button>`
    });
    $("[data-save]").onclick = async (e) => {
      const btn = e.currentTarget;
      const n = $("#p1").value.trim();
      if (n.length < 10) return toast("A nova senha precisa ter pelo menos 10 caracteres");
      if (n !== $("#p2").value.trim()) return toast("As senhas novas não são iguais");
      btn.disabled = true;
      try {
        await SiteStore.api("admin/password", { method: "POST", body: { key: await deriveKey($("#p0").value.trim()), next: await deriveKey(n) } });
        sheet.close();
        toast("Senha alterada ✓");
      } catch (err) {
        if (err.code === "login") { sheet.close(); showLock("Sua sessão terminou. Entre de novo."); }
        else toast(err.code === "wrong" ? "Senha atual incorreta" : errorText(err), 4000);
      }
      btn.disabled = false;
    };
  }

  // a cópia leva as fotos junto, para funcionar mesmo que elas saiam do servidor
  async function embedPhotos(node) {
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (typeof v === "string" && v.startsWith("/img/")) {
        const res = await fetch(v);
        if (!res.ok) throw new Error("foto " + res.status);
        const blob = await res.blob();
        node[k] = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
      } else if (v && typeof v === "object") await embedPhotos(v);
    }
    return node;
  }

  function editBackup() {
    sheet.open({
      step: "Segurança", title: "Cópia de segurança",
      body: `<div class="note">Baixe uma cópia de tudo (serviços, textos, fotos) de vez em quando. Se algo der errado, é só restaurar.</div>
        <button class="btn btn--soft btn--block" data-export style="margin-bottom:10px">${icon("download")} Baixar cópia</button>
        <label class="btn btn--soft btn--block" style="margin-bottom:22px">${icon("upload")} Restaurar uma cópia<input type="file" accept="application/json,.json" data-import hidden></label>
        <div class="danger-zone"><p class="hint" style="margin-bottom:10px">Voltar tudo ao conteúdo original do site. Suas alterações serão perdidas.</p>
        <button class="btn btn--danger btn--block" data-reset>${icon("trash")} Restaurar conteúdo original</button></div>`
    });
    $("[data-export]").onclick = async () => {
      let copy;
      toast("Preparando cópia…", 20000);
      try { copy = await embedPhotos(JSON.parse(JSON.stringify(D))); }
      catch { return toast("Não consegui baixar todas as fotos. Tente de novo.", 4000); }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(copy, null, 2)], { type: "application/json" }));
      a.download = `julia-rufino-site-copia-${today()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast("Cópia baixada ✓");
    };
    $("[data-import]").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const before = D;
      try {
        const data = JSON.parse(await file.text());
        if (!data.profile || !Array.isArray(data.services)) throw new Error("formato");
        if (!confirm("Substituir todo o conteúdo atual por esta cópia?")) return;
        D = SiteStore.complete(data);
        sheet.close(); renderView();
        toast("Restaurando…", 20000);
        // relê do servidor, que corrige ou descarta campos inválidos da cópia
        if (await persist("Cópia restaurada ✓")) D = await SiteStore.loadAdmin();
        renderView();
      } catch { if (!dirty) D = before; toast("Esse arquivo não é uma cópia válida do site."); }
    };
    $("[data-reset]").onclick = async () => {
      if (!confirm("Apagar todas as alterações e voltar ao conteúdo original?")) return;
      D = SiteStore.complete(null);
      sheet.close(); renderView();
      await persist("Conteúdo original restaurado");
      renderView();
    };
  }

  /* ================= eventos ================= */
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("button, [data-close], [data-go]");
    if (!t) return;
    const ds = t.dataset;

    if ("close" in ds) { sheet.close(); return; }
    if ("retry" in ds) { await persist(); return; }
    if (ds.view) { go(ds.view); return; }
    if (ds.go) { go(ds.go); return; }

    if (ds.new === "post") return editPost();
    if (ds.new === "course") return editCourse();
    if (ds.new === "testimonial") return editPhoto("testimonials");
    if (ds.new === "work") return editPhoto("gallery");
    if (ds.new === "faq") return editFaq();
    if (ds.new === "care") return editCare();
    if (ds.newSvc) return editService(null, ds.newSvc);

    if (ds.editSvc) return editService(D.services.find((s) => s.id === ds.editSvc));
    if (ds.editPost) return editPost(D.posts.find((p) => p.id === ds.editPost));
    if (ds.editCourse) return editCourse(D.courses.find((c) => c.id === ds.editCourse));
    if (ds.editPhoto) return editPhoto(ds.kind, D[ds.kind].find((x) => x.id === ds.editPhoto));
    if (ds.editFaq) return editFaq(D.faq.find((x) => x.id === ds.editFaq));
    if (ds.editCare) return editCare(D.care.find((x) => x.id === ds.editCare));
    if (ds.editCat) return editCategory(D.categories.find((x) => x.id === ds.editCat));

    if (ds.edit === "profile") return editProfile();
    if (ds.edit === "hours") return editHours();
    if (ds.edit === "policies") return editPolicies();
    if (ds.edit === "bridal") return editBridal();
    if (ds.edit === "password") return editPassword();
    if (ds.edit === "backup") return editBackup();

    if (ds.visSvc || ds.visPhoto) {
      const item = ds.visSvc ? D.services.find((s) => s.id === ds.visSvc) : D[ds.kind].find((x) => x.id === ds.visPhoto);
      item.active = item.active === false;
      await persist(item.active ? "Agora aparece no site ✓" : "Escondido do site");
      renderView();
      return;
    }

    if ("logout" in ds) {
      if (dirty && !confirm("Há uma alteração que não foi salva. Sair mesmo assim?")) return;
      try { await SiteStore.api("logout", { method: "POST" }); } catch (err) { return toast(errorText(err), 4000); }
      dirty = false; D = null;
      showLock();
      return;
    }

    if (t.id === "annSave") {
      D.announcement.text = $("#annText").value.trim();
      D.announcement.button = $("#annBtn").value.trim();
      await persist("Aviso salvo ✓");
    }
  });

  document.addEventListener("change", async (e) => {
    if (e.target.id === "annOn") {
      D.announcement.active = e.target.checked;
      $("#annPrev").classList.toggle("is-off", !e.target.checked);
      await persist(e.target.checked ? "Aviso ligado no site ✓" : "Aviso desligado");
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "annText") $("#annPrevTxt").textContent = e.target.value || "Seu aviso aparece aqui";
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") sheet.close(); });

  hydrateIcons();
  start();
})();
