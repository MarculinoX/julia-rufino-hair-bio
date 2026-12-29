/* ===== Página pública ===== */
(function () {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const WEEK = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const WEEK_S = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const MONTH_S = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const toMin = (hhmm) => { const [h, m] = String(hhmm || "0:0").split(":").map(Number); return h * 60 + (m || 0); };
  const hourLabel = (hhmm) => { const [h, m] = String(hhmm).split(":"); return m === "00" ? `${+h}h` : `${+h}h${m}`; };
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };

  const CLIENT_KEY = "juliarufino:client";
  let D = null;                 // conteúdo
  const cart = new Set();       // serviços escolhidos
  let activeCat = null;

  /* ---------- utilidades de conteúdo ---------- */
  const services = () => D.services.filter((s) => s.active !== false);
  const svcById = (id) => D.services.find((s) => s.id === id);
  const catById = (id) => D.categories.find((c) => c.id === id);
  // Emojis chegam como "�" em alguns WhatsApp de computador: as mensagens vão só com texto.
  const plain = (t) => t.replace(/ ?[\p{Extended_Pictographic}\p{Emoji_Modifier}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]+/gu, "");
  const waUrl = (text) => `https://wa.me/${D.profile.whatsapp}${text ? "?text=" + encodeURIComponent(plain(text)) : ""}`;
  // sem horários divulgados, qualquer dia pode ser sugerido
  const hoursFor = (dow) => D.showHours
    ? D.hours.find((h) => h.day === dow) || { closed: true }
    : { closed: false, open: "00:00", close: "24:00" };
  const hasPrice = (s) => s.cash !== null && s.cash !== undefined && s.cash !== "" && Number(s.cash) > 0;
  const priceLabel = (s) => (hasPrice(s) ? money(s.cash) : "Sob consulta");
  const firstName = () => D.profile.nickname || D.profile.brand.split(" ")[0];

  function hydrateIcons(root = document) {
    $$("[data-icon]", root).forEach((el) => { el.outerHTML = icon(el.dataset.icon); });
  }

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("is-on"), 2200);
  }

  /* ---------- status aberto/fechado ---------- */
  function openStatus(now = new Date()) {
    if (!D.showHours) return { open: false, text: "Atendimento com hora marcada" };
    const today = hoursFor(now.getDay());
    const mins = now.getHours() * 60 + now.getMinutes();
    if (!today.closed && mins >= toMin(today.open) && mins < toMin(today.close)) {
      return { open: true, text: `Aberto agora · fecha às ${hourLabel(today.close)}` };
    }
    for (let i = 0; i < 8; i++) {
      const d = new Date(now); d.setDate(d.getDate() + i);
      const h = hoursFor(d.getDay());
      if (h.closed) continue;
      if (i === 0 && mins >= toMin(h.open)) continue;
      const when = i === 0 ? "hoje" : i === 1 ? "amanhã" : WEEK[d.getDay()].toLowerCase();
      return { open: false, text: `Fechado · abre ${when} às ${hourLabel(h.open)}` };
    }
    return { open: false, text: "Atendimento com hora marcada" };
  }

  /* ---------- render ---------- */
  function render() {
    const p = D.profile;
    $$("[data-bind]").forEach((el) => { const v = p[el.dataset.bind]; if (v !== undefined) el.textContent = v; });
    // "&" em letra reta: o itálico da fonte deixa o símbolo ilegível
    const tag = $(".hero__tagline");
    tag.innerHTML = esc(p.tagline).replace(/&amp;/g, '<span class="amp">&amp;</span>');
    document.title = `${p.brand} · ${p.tagline} em Juazeiro do Norte`;

    $("#waLink").href = waUrl(`Olá, ${firstName()}! Vim pelo seu site`);
    $("#waLink2").href = waUrl();
    const ig = `https://www.instagram.com/${p.instagram}/`;
    const maps = mapsHref();
    // sem endereço cadastrado, os botões de mapa viram Instagram e WhatsApp
    $("#mapsLink").href = maps || ig;
    $("#mapsLink").innerHTML = maps ? `${icon("route")} Como chegar` : `${icon("instagram")} Instagram`;
    $("#mapsLink2").href = maps || waUrl(`Olá, ${firstName()}! Pode me enviar a localização do atendimento?`);
    $("#mapsLink2").innerHTML = maps ? `${icon("route")} Abrir no Google Maps` : `${icon("whatsapp")} Pedir a localização`;
    $("#igLink").href = ig;
    $("#igHandle").textContent = "@" + p.instagram;
    $("#year").textContent = new Date().getFullYear();

    const st = openStatus();
    const stEl = $("#openStatus");
    stEl.textContent = st.text;
    stEl.classList.toggle("is-open", st.open);
    $("#rating").innerHTML = p.rating ? `${icon("star")} ${esc(p.rating)} · Google` : "";
    $("#rating").hidden = !p.rating;

    renderAnnouncement();
    renderTabs();
    renderServices();
    renderPosts();
    renderGallery();
    renderBridal();
    renderCourses();
    renderTestimonials();
    renderAbout();
    renderSteps();
    renderCare();
    renderPlace();
    updateDock();
    // atalhos só para seções visíveis
    $$(".quicknav a").forEach((a) => { a.hidden = !!$(a.getAttribute("href"))?.hidden; });
    setupReveal();
  }

  const isWeb = (u) => /^https?:\/\//i.test(u || ""); // nunca abre links javascript: ou similares
  function mapsHref() {
    const p = D.profile;
    if (isWeb(p.mapsUrl)) return p.mapsUrl;
    return p.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery())}` : "";
  }
  const mapsQuery = () => [D.profile.address, D.profile.city].filter(Boolean).join(", ");

  function renderAnnouncement() {
    const a = D.announcement;
    // primeira frase = título; o restante = texto de apoio
    const [, title, text] = String(a.text || "").match(/^(.+?[?!.])\s+(.+)$/s) || [, a.text, ""];
    $("#announcement").innerHTML = a.active && a.text
      ? `<div class="announce"><p class="announce__title">${esc(title)}</p>${text ? `<p class="announce__text">${esc(text)}</p>` : ""}${a.button ? `<button class="announce__btn" data-action="book">${esc(a.button)} ${icon("chevron")}</button>` : ""}</div>`
      : "";
  }

  function renderTabs() {
    const cats = D.categories.filter((c) => services().some((s) => s.cat === c.id));
    if (!cats.find((c) => c.id === activeCat)) activeCat = cats[0]?.id;
    $("#catTabs").innerHTML = cats.map((c) =>
      `<button class="tab" role="tab" aria-selected="${c.id === activeCat}" data-cat="${esc(c.id)}">${icon(c.icon || "sparkle")}${esc(c.name)}</button>`
    ).join("");
  }

  function renderServices() {
    const cat = catById(activeCat);
    const list = services().filter((s) => s.cat === activeCat);
    if (!cat) { $("#serviceList").innerHTML = ""; return; }
    $("#serviceList").innerHTML = `
      <div class="svc-card">
        <div class="svc-card__intro"><span>${esc(cat.intro || "")}</span>${list.some(hasPrice) ? `<span class="svc-card__cols">à vista</span>` : ""}</div>
        ${list.map((s, i) => {
          const on = cart.has(s.id);
          return `<div class="svc ${on ? "is-picked" : ""}" style="--i:${i}">
            <div>
              <div class="svc__name">${esc(s.name)}${s.featured ? `<span class="svc__tag">Mais pedido</span>` : ""}</div>
              ${s.desc || s.duration ? `<div class="svc__desc">${esc(s.desc)}${s.duration ? `${s.desc ? " · " : ""}${esc(s.duration)}` : ""}</div>` : ""}
            </div>
            <div class="svc__price">
              <div class="svc__cash ${hasPrice(s) ? "" : "svc__cash--ask"}">${priceLabel(s)}</div>
              ${hasPrice(s) && s.card != null && s.card !== "" ? `<div class="svc__card">${money(s.card)} cartão</div>` : ""}
            </div>
            <button class="svc__add" data-toggle="${esc(s.id)}" aria-pressed="${on}" aria-label="${on ? "Remover" : "Adicionar"} ${esc(s.name)}">${icon(on ? "check" : "plus")}</button>
          </div>`;
        }).join("")}
      </div>`;
    const all = services();
    $("#priceNote").textContent = all.every(hasPrice)
      ? "Valores à vista (Pix ou dinheiro) e no cartão."
      : "Nos serviços sob consulta, o valor é informado pelo WhatsApp.";
  }

  function fmtDay(s) {
    if (!s) return "";
    const d = parseYmd(s);
    return `${d.getDate()} de ${MONTH_S[d.getMonth()]}. ${d.getFullYear()}`;
  }

  function renderPosts() {
    const posts = D.posts.filter((p) => p.active !== false).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    $("#novidades").hidden = posts.length === 0;
    $("#postList").innerHTML = posts.map((p) => `
      <article class="post">
        ${p.image ? `<img class="post__img" src="${esc(p.image)}" alt="" loading="lazy">` : ""}
        <div class="post__body">
          ${p.date ? `<p class="post__date">${fmtDay(p.date)}</p>` : ""}
          <h3 class="post__title">${esc(p.title)}</h3>
          <p class="post__text">${esc(p.text)}</p>
          ${postButton(p)}
        </div>
      </article>`).join("");
  }

  function postButton(p) {
    if (p.button === "agendar") return `<button class="btn btn--primary" data-action="book">${icon("calendar")} Agendar horário</button>`;
    if (p.button === "whatsapp") return `<a class="btn btn--wa" target="_blank" rel="noopener" href="${esc(waUrl(`Olá! Vi a novidade "${p.title}" no seu site e quero saber mais`))}">${icon("whatsapp")} Falar no WhatsApp</a>`;
    if (p.button === "link" && isWeb(p.link)) return `<a class="btn btn--soft" target="_blank" rel="noopener" href="${esc(p.link)}">${icon("external")} ${esc(p.linkLabel || "Saiba mais")}</a>`;
    return "";
  }

  function renderCourses() {
    const list = D.courses.filter((c) => c.status === "open" || c.status === "soon");
    $("#cursos").hidden = list.length === 0;
    $("#courseList").innerHTML = list.map((c) => {
      const open = c.status === "open";
      const facts = [
        ["Carga horária", c.hours], ["Datas", c.dates], ["Investimento", c.price], ["Vagas", c.seats],
        ["Formato", c.format], ["Certificado", c.certificate ? "Sim, incluso" : ""]
      ].filter(([, v]) => v);
      const topics = String(c.topics || "").split("\n").map((t) => t.trim()).filter(Boolean);
      return `<article class="course">
        <div class="course__cover">
          ${c.image ? `<img src="${esc(c.image)}" alt="" loading="lazy">` : icon("cap")}
          <span class="badge ${open ? "badge--open" : ""}">${open ? "Inscrições abertas" : "Em breve"}</span>
        </div>
        <div class="course__body">
          <h3 class="course__title">${esc(c.name)}</h3>
          ${c.summary ? `<p class="course__summary">${esc(c.summary)}</p>` : ""}
          ${facts.length ? `<div class="facts">${facts.map(([k, v]) => `<div class="fact"><div class="fact__k">${k}</div><div class="fact__v">${esc(v)}</div></div>`).join("")}</div>` : ""}
          ${topics.length ? `<ul class="topics">${topics.map((t) => `<li>${icon("check")}<span>${esc(t)}</span></li>`).join("")}</ul>` : ""}
          <button class="btn btn--primary btn--block" data-course="${esc(c.id)}">${open ? `${icon("cap")} Quero me inscrever` : `${icon("bell")} Avise-me quando abrir`}</button>
        </div>
      </article>`;
    }).join("");
  }

  const visibleStories = (kind) => D[kind].filter((t) => t.active !== false && t.image);

  function storyCards(kind, label) {
    return visibleStories(kind).map((t) => `
      <button class="story" data-story="${esc(t.id)}" data-kind="${kind}" aria-label="Ver ${label}${t.service ? ": " + esc(t.service) : ""}${t.handle ? " de @" + esc(t.handle) : ""}">
        <img src="${esc(t.image)}" alt="" loading="lazy">
        <span class="story__cap">
          ${t.service ? `<span class="story__tag">${esc(t.service)}</span>` : ""}
          ${t.quote ? `<span class="story__quote" style="display:block">“${esc(t.quote)}”</span>` : ""}
          ${t.handle ? `<span class="story__handle" style="display:block">@${esc(t.handle)}</span>` : ""}
        </span>
      </button>`).join("");
  }

  function renderTestimonials() {
    $("#depoimentos").hidden = visibleStories("testimonials").length === 0;
    $("#testimonialList").innerHTML = storyCards("testimonials", "depoimento");
  }

  function renderGallery() {
    const ig = `https://www.instagram.com/${esc(D.profile.instagram)}/`;
    const has = visibleStories("gallery").length > 0;
    $("#galleryList").className = has ? "reel" : "gallery-empty";
    $("#galleryList").innerHTML = has ? storyCards("gallery", "trabalho") : `
      <div class="feature">
        <div class="feature__icon">${icon("instagram")}</div>
        <h3>Inspire-se no Instagram</h3>
        <p>Penteados, coques, tranças, noivas e alinhamentos: veja os trabalhos no perfil e escolha sua referência.</p>
        <a class="btn btn--primary" href="${ig}" target="_blank" rel="noopener">${icon("instagram")} @${esc(D.profile.instagram)}</a>
      </div>`;
  }

  function renderBridal() {
    const b = D.bridal;
    $("#noivas").hidden = !b.active;
    $("#bridalCard").innerHTML = `
      <div class="feature">
        <div class="feature__icon">${icon("veil")}</div>
        <h3>${esc(b.title)}</h3>
        <p>${esc(b.text)}</p>
        ${b.items.length ? `<ul class="feature__list">${b.items.map((x) => `<li>${icon("check")}<span>${esc(x)}</span></li>`).join("")}</ul>` : ""}
        <button class="btn btn--primary" data-action="bridal">${icon("calendar")} Pedir orçamento</button>
      </div>`;
  }

  function renderAbout() {
    const p = D.profile;
    const ph = $("#aboutPhoto");
    ph.classList.toggle("has-photo", !!p.photo);
    ph.innerHTML = p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.brand)}">` : `<img class="monogram" src="assets/brand/monograma.png" alt="">`;
    $("#aboutText").innerHTML = String(p.about || "").split("\n").filter(Boolean).map((l) => `<p>${esc(l)}</p>`).join("");
  }

  function renderSteps() {
    const pol = D.policies;
    $("#steps").innerHTML = `
      <li><div><b>Escolha seus serviços</b><span>Toque em + na lista ou no botão Agendar.</span></div></li>
      <li><div><b>Sugira o dia e o período</b><span>Você indica sua preferência e ${esc(firstName())} confirma a disponibilidade.</span></div></li>
      <li><div><b>Envie pelo WhatsApp</b><span>A mensagem já vai pronta. Aproveite para mandar suas fotos de referência.</span></div></li>
      ${pol.deposit
        ? `<li><div><b>Garanta com o sinal de ${esc(pol.deposit)}%</b><span>O horário fica reservado após o pagamento do sinal.</span></div></li>`
        : `<li><div><b>Receba a confirmação</b><span>Vocês combinam o valor e os detalhes pela conversa.</span></div></li>`}`;
    const rows = [
      pol.deposit ? `<div class="policy__row">${icon("shield")}<div><b>Sinal de ${esc(pol.deposit)}%</b>${esc(pol.depositText || "Pago antecipadamente para reservar o horário.")}</div></div>` : "",
      pol.cancelText ? `<div class="policy__row">${icon("calendar")}<div><b>Cancelamento</b>${esc(pol.cancelText)}</div></div>` : "",
      pol.payments.length ? `<div class="policy__row">${icon("card")}<div><b>Formas de pagamento</b>
        <div class="chips">${pol.payments.map((x) => `<span class="chip">${esc(x)}</span>`).join("")}</div></div></div>` : ""
    ].filter(Boolean);
    $("#policy").hidden = !rows.length;
    $("#policy").innerHTML = rows.join("");
  }

  function renderCare() {
    $("#careList").innerHTML = D.care.map((c) => `
      <details class="acc">
        <summary>${esc(c.title)}</summary>
        <div class="acc__body care-cols">
          <div class="care-col"><h4>Antes</h4><ul>${(c.before || []).map((x) => `<li>${icon("check")}<span>${esc(x)}</span></li>`).join("")}</ul></div>
          <div class="care-col"><h4>Depois</h4><ul>${(c.after || []).map((x) => `<li>${icon("check")}<span>${esc(x)}</span></li>`).join("")}</ul></div>
        </div>
      </details>`).join("");
    $("#faqList").innerHTML = D.faq.map((f) => `
      <details class="acc"><summary>${esc(f.q)}</summary><div class="acc__body">${esc(f.a)}</div></details>`).join("");
  }

  function renderPlace() {
    const map = $("#map");
    map.hidden = !D.profile.address;
    $("#addrLine").hidden = !D.profile.address;
    $("#hoursTable").hidden = !D.showHours;
    if (!map.dataset.loaded) {
      map.innerHTML = `<button class="place__map-btn" id="loadMap">${icon("pin")}<span>Ver mapa</span></button>`;
    }
    const today = new Date().getDay();
    const order = [1, 2, 3, 4, 5, 6, 0];
    $("#hoursTable").innerHTML = order.map((d) => {
      const h = hoursFor(d);
      return `<tr class="${d === today ? "is-today" : ""} ${h.closed ? "is-closed" : ""}">
        <td>${WEEK[d]}${d === today ? " · hoje" : ""}</td><td>${h.closed ? "Fechado" : `${esc(h.open)} – ${esc(h.close)}`}</td></tr>`;
    }).join("");
  }

  function loadMap() {
    const map = $("#map");
    map.dataset.loaded = "1";
    map.innerHTML = `<iframe title="Mapa" loading="lazy" referrerpolicy="no-referrer-when-downgrade"
      src="https://www.google.com/maps?q=${encodeURIComponent(mapsQuery())}&output=embed"></iframe>`;
  }

  /* ---------- serviços escolhidos ---------- */
  function cartTotals(ids = [...cart]) {
    const list = ids.map(svcById).filter(Boolean);
    const cash = list.reduce((a, s) => a + Number(s.cash || 0), 0);
    const card = list.reduce((a, s) => a + Number(s.card || s.cash || 0), 0);
    const pending = list.filter((s) => !hasPrice(s)).length; // serviços sob consulta
    const label = pending === list.length ? "Valor sob consulta" : money(cash) + (pending ? " + itens sob consulta" : "");
    return { list, cash, card, pending, label, deposit: cash * (D.policies.deposit / 100) };
  }
  const countLabel = (n) => `${n} ${n === 1 ? "serviço" : "serviços"}`;
  const footTotal = () => {
    if (!cart.size) return "Escolha ao menos 1 serviço";
    const t = cartTotals();
    return `<b>${t.label}</b>${countLabel(cart.size)}${t.pending ? "" : " · à vista"}`;
  };

  // barra que acompanha a página: aparece depois do topo ou com algum serviço escolhido
  let heroVisible = true;
  function updateDock() {
    const n = cart.size;
    const t = cartTotals();
    $("#dockInfo").innerHTML = n
      ? `<b>${countLabel(n)}</b><small>${t.pending === n ? "Valor sob consulta" : t.pending ? `${money(t.cash)} + consulta` : `${money(t.cash)} à vista`}</small>`
      : `<b>Reserve seu horário</b><small>Direto pelo WhatsApp</small>`;
    $("#dockCount").hidden = !n;
    $("#dockCount").textContent = n;
    $("#dockGo").textContent = n ? "Continuar" : "Agendar";
    const on = n > 0 || !heroVisible;
    $("#dock").classList.toggle("is-on", on);
    $("#dock").inert = !on;
  }

  function toggleService(id) {
    if (cart.has(id)) cart.delete(id); else cart.add(id);
    $("#serviceList").classList.remove("is-switching");
    renderServices();
    updateDock();
    $(`[data-toggle="${id}"]`)?.classList.add("is-bump");
    const s = svcById(id);
    if (cart.has(id)) toast(`${s.name} adicionado ✓`);
  }

  /* ---------- janela ---------- */
  const sheet = {
    el: null,
    lastFocus: null,
    open({ step = "", title = "", body = "", foot = "", back = null }) {
      this.el = $("#sheet");
      // anima só ao mudar de etapa, não a cada toque dentro dela
      const changed = $("#sheetTitle").textContent !== title || !this.el.classList.contains("is-open");
      $("#sheetBody").classList.remove("is-step");
      $("#sheetStep").textContent = step;
      $("#sheetTitle").textContent = title;
      $("#sheetBody").innerHTML = body;
      $("#sheetFoot").innerHTML = foot;
      const b = $("#sheetBack");
      b.hidden = !back;
      b.onclick = back;
      $("#sheetBody").scrollTop = 0;
      if (changed) { void $("#sheetBody").offsetWidth; $("#sheetBody").classList.add("is-step"); }
      if (!this.el.classList.contains("is-open")) {
        this.lastFocus = document.activeElement;
        this.el.classList.add("is-open");
        this.el.setAttribute("aria-hidden", "false");
        document.documentElement.style.overflow = "hidden";
        setTimeout(() => $(".sheet__panel").focus?.(), 50);
      }
    },
    close() {
      this.el = $("#sheet");
      this.el.classList.remove("is-open");
      this.el.setAttribute("aria-hidden", "true");
      document.documentElement.style.overflow = "";
      this.lastFocus?.focus?.();
    }
  };
  $(".sheet__panel").tabIndex = -1;

  /* ---------- agendamento ---------- */
  const B = { date: null, anyDay: false, shift: "", time: "", name: "", first: null, occasion: "", eventTime: "", hair: "", photos: false, payment: "", notes: "", agree: false };

  function loadClient() { try { return JSON.parse(localStorage.getItem(CLIENT_KEY) || "null"); } catch { return null; } }
  function saveClient() {
    localStorage.setItem(CLIENT_KEY, JSON.stringify({ name: B.name, services: [...cart], payment: B.payment, at: Date.now() }));
  }

  function bookStep1() {
    const client = loadClient();
    const lastIds = (client?.services || []).filter((id) => svcById(id)?.active !== false && svcById(id));
    const showRepeat = cart.size === 0 && lastIds.length;
    const groups = D.categories.map((c) => {
      const list = services().filter((s) => s.cat === c.id);
      if (!list.length) return "";
      return `<div class="pick-group"><p class="pick-group__title">${esc(c.name)}</p>
        ${list.map((s) => `<button class="pick ${cart.has(s.id) ? "is-on" : ""}" data-pick="${esc(s.id)}" aria-pressed="${cart.has(s.id)}">
          <span class="pick__box">${icon("check")}</span><span class="pick__name">${esc(s.name)}</span><span class="pick__price">${priceLabel(s)}</span></button>`).join("")}
      </div>`;
    }).join("");

    const draw = () => {
      sheet.open({
        step: "Passo 1 de 4",
        title: "O que vamos fazer?",
        body: (showRepeat && cart.size === 0
          ? `<div class="repeat">${icon("heart")}<div><b>Olá de novo${client.name ? ", " + esc(client.name.split(" ")[0]) : ""}!</b>Repetir: ${lastIds.map((id) => esc(svcById(id).name)).join(", ")}</div><button class="btn btn--soft" data-repeat>Repetir</button></div>` : "")
          + groups,
        foot: `<div class="foot-total"><div class="foot-total__txt">${footTotal()}</div>
          <button class="btn btn--primary" data-next ${cart.size ? "" : "disabled"}>Continuar ${icon("chevron")}</button></div>`
      });
      const body = $("#sheetBody");
      $$("[data-pick]", body).forEach((b) => b.onclick = () => {
        const id = b.dataset.pick;
        cart.has(id) ? cart.delete(id) : cart.add(id);
        b.classList.toggle("is-on", cart.has(id));
        b.setAttribute("aria-pressed", cart.has(id));
        refreshFoot();
      });
      const rep = $("[data-repeat]", body);
      if (rep) rep.onclick = () => { lastIds.forEach((id) => cart.add(id)); if (client.name) B.name = client.name; if (client.payment) B.payment = client.payment; draw(); };
      $("[data-next]").onclick = bookStep2;
    };
    const refreshFoot = () => {
      $(".foot-total__txt").innerHTML = footTotal();
      $("[data-next]").disabled = !cart.size;
      renderServices(); updateDock();
    };
    draw();
  }

  function availableShifts(dateStr) {
    const base = [["manha", "Manhã"], ["tarde", "Tarde"], ["noite", "Noite"]];
    if (!dateStr) return base.concat([["qualquer", "Tanto faz"]]);
    const h = hoursFor(parseYmd(dateStr).getDay());
    const o = toMin(h.open), c = toMin(h.close);
    const out = [];
    if (o < 12 * 60) out.push(base[0]);
    if (c > 12 * 60 && o < 18 * 60) out.push(base[1]);
    if (c > 18 * 60) out.push(base[2]);
    out.push(["qualquer", "Tanto faz"]);
    return out;
  }

  function bookStep2() {
    const now = new Date();
    const days = [];
    for (let i = 0; i < 21; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const h = hoursFor(d.getDay());
      let closed = h.closed;
      if (i === 0 && !closed && now.getHours() * 60 + now.getMinutes() > toMin(h.close) - 60) closed = true;
      days.push({ d, closed });
    }
    if (B.date && days.find((x) => ymd(x.d) === B.date)?.closed) B.date = null;

    const draw = () => {
      const shifts = availableShifts(B.date);
      if (B.shift && !shifts.find(([k]) => k === B.shift)) B.shift = "";
      sheet.open({
        step: "Passo 2 de 4",
        title: "Qual dia é melhor?",
        back: bookStep1,
        body: `
          <p class="form-note">É uma preferência: ${esc(firstName())} confirma a disponibilidade pelo WhatsApp.</p>
          <div class="days" role="group" aria-label="Dia">
            <button class="day" data-any aria-pressed="${B.anyDay}"><div class="day__w">Qualquer</div><div class="day__n">✦</div><div class="day__m">dia</div></button>
            ${days.map(({ d, closed }) => `<button class="day" data-day="${ymd(d)}" aria-pressed="${B.date === ymd(d)}" ${closed ? "disabled" : ""}>
              <div class="day__w">${ymd(d) === ymd(now) ? "hoje" : WEEK_S[d.getDay()]}</div><div class="day__n">${d.getDate()}</div><div class="day__m">${MONTH_S[d.getMonth()]}</div></button>`).join("")}
          </div>
          <div class="field" style="margin-top:14px"><label for="bDate">Outra data <small>(para eventos mais à frente)</small></label>
            <input class="input" id="bDate" type="date" min="${ymd(now)}" value="${B.date && !days.some((x) => ymd(x.d) === B.date) ? B.date : ""}"></div>
          <div class="field"><span class="label">Período</span>
            <div class="chips" role="group" aria-label="Período">${shifts.map(([k, l]) => `<button class="chip" data-shift="${k}" aria-pressed="${B.shift === k}">${l}</button>`).join("")}</div>
          </div>
          <div class="field"><label for="bTime">Horário preferido <small>(opcional)</small></label>
            <input class="input" id="bTime" type="time" value="${esc(B.time)}" step="900"></div>`,
        foot: `<button class="btn btn--primary btn--block" data-next>Continuar ${icon("chevron")}</button>`
      });
      const body = $("#sheetBody");
      $$("[data-day]", body).forEach((b) => b.onclick = () => { B.date = b.dataset.day; B.anyDay = false; draw(); keepScroll(b.dataset.day); });
      $("#bDate").onchange = (e) => {
        const v = e.target.value;
        if (!v) return;
        if (v < ymd(now)) { toast("Escolha uma data a partir de hoje"); e.target.value = ""; return; }
        if (hoursFor(parseYmd(v).getDay()).closed) { toast("Não há atendimento nesse dia da semana"); e.target.value = ""; return; }
        B.date = v; B.anyDay = false; draw();
      };
      $("[data-any]", body).onclick = () => { B.anyDay = true; B.date = null; draw(); };
      $$("[data-shift]", body).forEach((b) => b.onclick = () => { B.shift = b.dataset.shift; $$("[data-shift]", body).forEach((x) => x.setAttribute("aria-pressed", x === b)); validate(); });
      $("#bTime").oninput = (e) => { B.time = e.target.value; };
      $("[data-next]").onclick = bookStep3;
      validate();
    };
    const keepScroll = (id) => { const el = $(`[data-day="${id}"]`); el?.scrollIntoView({ block: "nearest", inline: "center" }); };
    const validate = () => { $("[data-next]").disabled = !((B.date || B.anyDay) && B.shift); };
    draw();
  }

  const OCCASIONS = ["Casamento", "Formatura", "Aniversário", "Ensaio de fotos", "Outro evento", "Dia a dia"];
  const HAIR = ["Curto", "Médio", "Longo"];
  const isEvent = () => !!B.occasion && B.occasion !== "Dia a dia";
  const needsAgree = () => !!(D.policies.deposit || D.policies.cancelText);
  const termsText = () => [
    D.policies.deposit ? (D.policies.depositText || `Para confirmar o horário, é pago um sinal de ${D.policies.deposit}% do valor.`) : "",
    D.policies.cancelText
  ].filter(Boolean).join(" ");

  function bookStep3() {
    const pol = D.policies;
    const t = cartTotals();
    const chips = (attr, opts, cur) => `<div class="chips">${opts.map((x) => `<button class="chip" data-${attr}="${esc(x)}" aria-pressed="${cur === x}">${esc(x)}</button>`).join("")}</div>`;
    sheet.open({
      step: "Passo 3 de 4",
      title: "Seus dados",
      back: bookStep2,
      body: `
        <div class="field"><label for="bName">Seu nome</label>
          <input class="input" id="bName" autocomplete="name" value="${esc(B.name)}" placeholder="Como podemos te chamar?"></div>
        <div class="field"><span class="label">Qual é a ocasião? <small>(opcional)</small></span>${chips("occasion", OCCASIONS, B.occasion)}</div>
        <div class="field" id="eventTimeField" ${isEvent() ? "" : "hidden"}><label for="bEventTime">Horário do evento <small>(opcional)</small></label>
          <input class="input" id="bEventTime" type="time" step="900" value="${esc(B.eventTime)}"></div>
        <div class="field"><span class="label">Comprimento do cabelo <small>(opcional)</small></span>${chips("hair", HAIR, B.hair)}</div>
        <div class="field"><span class="label">É seu primeiro atendimento?</span>
          <div class="chips"><button class="chip" data-first="1" aria-pressed="${B.first === true}">Sim, primeira vez</button><button class="chip" data-first="0" aria-pressed="${B.first === false}">Já sou cliente</button></div></div>
        ${pol.payments.length ? `<div class="field"><span class="label">Como pretende pagar?</span>${chips("pay", pol.payments, B.payment)}</div>` : ""}
        <div class="field"><label for="bNotes">Observações <small>(opcional)</small></label>
          <textarea class="textarea" id="bNotes" placeholder="Químicas que já fez, alergias, dúvidas, preferências…">${esc(B.notes)}</textarea></div>
        <label class="check" style="margin-bottom:14px"><input type="checkbox" id="bPhotos" ${B.photos ? "checked" : ""}>
          <span>Vou enviar fotos de referência na conversa do WhatsApp.</span></label>
        <div class="summary">
          ${t.list.map((s) => `<div class="summary__row"><span>${esc(s.name)}</span><span>${priceLabel(s)}</span></div>`).join("")}
          <div class="summary__row summary__row--total"><span>${t.pending ? "Total" : "Total à vista"}</span><span>${t.pending === t.list.length ? "A combinar" : t.label}</span></div>
          ${!t.pending && t.card !== t.cash ? `<div class="summary__row"><small>No cartão</small><small>${money(t.card)}</small></div>` : ""}
          ${pol.deposit && !t.pending ? `<div class="summary__row summary__row--deposit"><span>Sinal para reservar (${esc(pol.deposit)}%)</span><span>${money(t.deposit)}</span></div>` : ""}
        </div>
        ${needsAgree() ? `<label class="check" style="margin-top:14px"><input type="checkbox" id="bAgree" ${B.agree ? "checked" : ""}>
          <span>Entendi: ${esc(termsText())}</span></label>` : ""}`,
      foot: `<button class="btn btn--primary btn--block" data-next>Ver mensagem ${icon("chevron")}</button>`
    });
    const body = $("#sheetBody");
    const validate = () => { $("[data-next]").disabled = !(B.name.trim().length >= 2 && (B.agree || !needsAgree())); };
    $("#bName").oninput = (e) => { B.name = e.target.value; validate(); };
    $("#bNotes").oninput = (e) => { B.notes = e.target.value; };
    $("#bPhotos").onchange = (e) => { B.photos = e.target.checked; };
    $("#bEventTime").oninput = (e) => { B.eventTime = e.target.value; };
    if ($("#bAgree")) $("#bAgree").onchange = (e) => { B.agree = e.target.checked; validate(); };
    // opções de toque único: tocar de novo desmarca
    const single = (attr, key, after) => $$(`[data-${attr}]`, body).forEach((b) => b.onclick = () => {
      B[key] = B[key] === b.dataset[attr] ? "" : b.dataset[attr];
      $$(`[data-${attr}]`, body).forEach((x) => x.setAttribute("aria-pressed", x.dataset[attr] === B[key]));
      after?.();
    });
    single("occasion", "occasion", () => { $("#eventTimeField").hidden = !isEvent(); });
    single("hair", "hair");
    single("pay", "payment");
    $$("[data-first]", body).forEach((b) => b.onclick = () => { B.first = b.dataset.first === "1"; $$("[data-first]", body).forEach((x) => x.setAttribute("aria-pressed", x === b)); });
    $("[data-next]").onclick = bookStep4;
    validate();
  }

  function bookingMessage() {
    const t = cartTotals();
    const shiftName = { manha: "manhã", tarde: "tarde", noite: "noite", qualquer: "qualquer período" }[B.shift] || "";
    let when;
    if (B.anyDay) when = "*Dia:* qualquer dia disponível";
    else {
      const d = parseYmd(B.date);
      when = `*Dia:* ${WEEK[d.getDay()].toLowerCase()}, ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
    }
    const lines = [
      `Olá, ${firstName()}! Vim pelo seu site e gostaria de agendar:`,
      "",
      "*Serviços*",
      ...t.list.map((s) => `• ${s.name}${hasPrice(s) ? ` – ${money(s.cash)}` : ""}`),
      t.pending ? "Pode me passar o valor, por favor?" : `*Total:* ${money(t.cash)} à vista${t.card !== t.cash ? ` (${money(t.card)} no cartão)` : ""}`,
      "",
      when,
      `*Período:* ${shiftName}${B.time ? ` (de preferência às ${B.time})` : ""}`,
      "",
      `*Nome:* ${B.name.trim()}`
    ];
    if (B.first !== null) lines.push(B.first ? "Primeiro atendimento" : "Já sou cliente");
    if (B.occasion) lines.push(`*Ocasião:* ${B.occasion}${isEvent() && B.eventTime ? ` (evento às ${B.eventTime})` : ""}`);
    if (B.hair) lines.push(`*Cabelo:* ${B.hair.toLowerCase()}`);
    if (B.photos) lines.push("Vou enviar fotos de referência aqui na conversa.");
    if (B.payment && D.policies.payments.includes(B.payment)) lines.push(`*Pagamento:* ${B.payment}`);
    if (B.notes.trim()) lines.push(`*Obs.:* ${B.notes.trim()}`);
    if (needsAgree()) lines.push("", `Estou ciente: ${termsText()}`);
    return lines.join("\n");
  }

  function bookStep4() {
    const msg = plain(bookingMessage());
    sheet.open({
      step: "Passo 4 de 4",
      title: "Tudo certo?",
      back: bookStep3,
      body: `
        <div class="chat"><p class="chat__to">Para ${esc(D.profile.brand)} · ${esc(D.profile.phoneDisplay)}</p><div class="bubble">${esc(msg)}</div></div>
        <p class="form-note">Ao tocar no botão, o WhatsApp abre com essa mensagem pronta. É só enviar.</p>`,
      foot: `<a class="btn btn--wa btn--block btn--lg" id="sendWa" href="${esc(waUrl(msg))}" target="_blank" rel="noopener">${icon("whatsapp")} Enviar pelo WhatsApp</a>`
    });
    $("#sendWa").addEventListener("click", () => {
      saveClient();
      setTimeout(bookDone, 400);
    });
  }

  function reminderInfo() {
    const ids = [...cart];
    const cats = ids.map((id) => catById(svcById(id)?.cat)).filter((c) => c && c.returnDays);
    if (!cats.length) return null;
    const days = Math.min(...cats.map((c) => Number(c.returnDays)));
    const base = B.date ? parseYmd(B.date) : new Date();
    const when = new Date(base); when.setDate(when.getDate() + days);
    const names = ids.map((id) => svcById(id)?.name).filter(Boolean).join(", ");
    return { days, when, names };
  }

  function bookDone() {
    const r = reminderInfo();
    sheet.open({
      step: "",
      title: "Quase lá",
      body: `
        <div class="done">
          <div class="done__icon">${icon("check")}</div>
          <h3>Tudo pronto, ${esc(B.name.trim().split(" ")[0])}!</h3>
          <p>Envie a mensagem no WhatsApp e aguarde ${esc(firstName())} confirmar seu horário${D.policies.deposit ? ` e combinar o sinal de ${esc(D.policies.deposit)}%` : ""}.</p>
          ${r ? `<div class="remind">
            <div class="remind__head">${icon("bell")} Lembrete de manutenção</div>
            <p>Para manter o resultado, o ideal é voltar em cerca de ${r.days} dias, por volta de <b>${r.when.getDate()} de ${MONTH_S[r.when.getMonth()]}.</b> Quer um lembrete no seu celular?</p>
            <div class="remind__btns">
              <a class="btn btn--soft" target="_blank" rel="noopener" href="${esc(gcalUrl(r))}">${icon("calendar")} Google Agenda</a>
              <button class="btn btn--soft" data-ics>${icon("download")} iPhone / outros</button>
            </div></div>` : ""}
        </div>`,
      foot: `<button class="btn btn--soft btn--block" data-close>Voltar ao site</button>`
    });
    const ics = $("[data-ics]");
    if (ics) ics.onclick = () => downloadIcs(r);
    $("#sheetFoot [data-close]").onclick = () => { sheet.close(); cart.clear(); Object.assign(B, { date: null, anyDay: false, shift: "", time: "", notes: "", agree: false, occasion: "", eventTime: "", hair: "", photos: false }); renderServices(); updateDock(); };
  }

  const icsDate = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  function gcalUrl(r) {
    const end = new Date(r.when); end.setDate(end.getDate() + 1);
    const text = `Manutenção com ${D.profile.brand} ✨`;
    const details = `Hora de agendar: ${r.names}.\nAgende pelo WhatsApp: ${waUrl()}`;
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(text)}&dates=${icsDate(r.when)}/${icsDate(end)}&details=${encodeURIComponent(details)}&location=${encodeURIComponent(mapsQuery())}`;
  }
  function downloadIcs(r) {
    const end = new Date(r.when); end.setDate(end.getDate() + 1);
    const ics = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Julia Rufino Hair//Site//PT", "BEGIN:VEVENT",
      `UID:${Date.now()}@juliarufinohair`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
      `DTSTART;VALUE=DATE:${icsDate(r.when)}`, `DTEND;VALUE=DATE:${icsDate(end)}`,
      `SUMMARY:Manutenção com ${D.profile.brand}`,
      `DESCRIPTION:Hora de agendar: ${r.names}. WhatsApp: ${waUrl()}`,
      "BEGIN:VALARM", "TRIGGER:PT9H", "ACTION:DISPLAY", "DESCRIPTION:Hora de agendar sua manutenção", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = "lembrete-julia-rufino-hair.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ---------- cursos ---------- */
  function courseForm(course) {
    const C = { name: B.name || "", city: "", exp: "" };
    const isOpen = course.status === "open";
    const draw = () => {
      sheet.open({
        step: isOpen ? "Inscrição" : "Lista de espera",
        title: course.name,
        body: `
          <div class="field"><label for="cName">Seu nome</label><input class="input" id="cName" autocomplete="name" value="${esc(C.name)}"></div>
          <div class="field"><label for="cCity">Sua cidade</label><input class="input" id="cCity" autocomplete="address-level2" value="${esc(C.city)}" placeholder="Ex.: Juazeiro do Norte"></div>
          <div class="field"><span class="label">Você já atua na área?</span>
            <div class="chips">${["Ainda não", "Estou começando", "Já atuo"].map((x) => `<button class="chip" data-exp="${x}" aria-pressed="${C.exp === x}">${x}</button>`).join("")}</div></div>`,
        foot: `<a class="btn btn--wa btn--block btn--lg" id="sendCourse" target="_blank" rel="noopener">${icon("whatsapp")} ${isOpen ? "Enviar inscrição" : "Entrar na lista"}</a>`
      });
      const body = $("#sheetBody");
      const update = () => {
        const first = firstName();
        const lines = [`Olá, ${first}! ${isOpen ? "Quero me inscrever no curso" : "Quero receber um aviso quando abrirem as inscrições do curso"} *${course.name}*.`];
        lines.push("", `*Nome:* ${C.name.trim()}`);
        if (C.city.trim()) lines.push(`*Cidade:* ${C.city.trim()}`);
        if (C.exp) lines.push(`*Experiência:* ${C.exp}`);
        const ok = C.name.trim().length >= 2;
        const a = $("#sendCourse");
        a.href = waUrl(lines.filter((l, i) => l !== "" || i > 0).join("\n"));
        a.toggleAttribute("disabled", !ok);
        a.style.pointerEvents = ok ? "" : "none";
        a.style.opacity = ok ? "" : ".45";
      };
      $("#cName").oninput = (e) => { C.name = e.target.value; update(); };
      $("#cCity").oninput = (e) => { C.city = e.target.value; update(); };
      $$("[data-exp]", body).forEach((b) => b.onclick = () => { C.exp = b.dataset.exp; $$("[data-exp]", body).forEach((x) => x.setAttribute("aria-pressed", x === b)); update(); });
      $("#sendCourse").addEventListener("click", () => setTimeout(() => { sheet.close(); toast("Mensagem pronta no WhatsApp ✓"); }, 400));
      update();
    };
    draw();
  }

  /* ---------- orçamento de noiva ---------- */
  const N = { name: "", date: "", time: "", place: "", guests: "", hair: "", notes: "" };
  function bridalForm() {
    N.name = N.name || B.name;
    sheet.open({
      step: "Noivas",
      title: "Seu orçamento",
      body: `
        <div class="field"><label for="nName">Seu nome</label><input class="input" id="nName" autocomplete="name" value="${esc(N.name)}"></div>
        <div class="field"><label for="nDate">Data do casamento</label><input class="input" id="nDate" type="date" min="${ymd(new Date())}" value="${esc(N.date)}"></div>
        <div class="field"><label for="nTime">Horário da cerimônia <small>(opcional)</small></label><input class="input" id="nTime" type="time" step="900" value="${esc(N.time)}"></div>
        <div class="field"><label for="nPlace">Cidade e local <small>(opcional)</small></label><input class="input" id="nPlace" value="${esc(N.place)}" placeholder="Ex.: Juazeiro do Norte, nome do local"></div>
        <div class="field"><span class="label">Mais alguém vai se arrumar?</span>
          <div class="chips">${["Só a noiva", "+ 1 a 3 pessoas", "+ 4 ou mais"].map((x) => `<button class="chip" data-guests="${x}" aria-pressed="${N.guests === x}">${x}</button>`).join("")}</div></div>
        <div class="field"><span class="label">Comprimento do cabelo <small>(opcional)</small></span>
          <div class="chips">${HAIR.map((x) => `<button class="chip" data-nhair="${x}" aria-pressed="${N.hair === x}">${x}</button>`).join("")}</div></div>
        <div class="field"><label for="nNotes">Como você imagina o penteado? <small>(opcional)</small></label>
          <textarea class="textarea" id="nNotes" placeholder="Solto, preso, com véu, com flores…">${esc(N.notes)}</textarea></div>`,
      foot: `<a class="btn btn--wa btn--block btn--lg" id="sendBridal" target="_blank" rel="noopener">${icon("whatsapp")} Pedir orçamento</a>`
    });
    const body = $("#sheetBody");
    const update = () => {
      const ok = N.name.trim().length >= 2 && N.date >= ymd(new Date());
      const lines = [
        `Olá, ${firstName()}! Vim pelo seu site e quero um orçamento de penteado de noiva`, "",
        `*Nome:* ${N.name.trim()}`,
        `*Casamento:* ${N.date.split("-").reverse().join("/")}${N.time ? ` às ${N.time}` : ""}`
      ];
      if (N.place.trim()) lines.push(`*Local:* ${N.place.trim()}`);
      if (N.guests) lines.push(`*Quem vai se arrumar:* ${N.guests === "Só a noiva" ? "só a noiva" : "noiva " + N.guests}`);
      if (N.hair) lines.push(`*Cabelo:* ${N.hair.toLowerCase()}`);
      if (N.notes.trim()) lines.push(`*Ideia:* ${N.notes.trim()}`);
      lines.push("", "Vou enviar minhas fotos de referência por aqui.");
      const a = $("#sendBridal");
      if (ok) a.href = waUrl(lines.join("\n")); else a.removeAttribute("href");
      a.setAttribute("aria-disabled", !ok);
      a.style.pointerEvents = ok ? "" : "none";
      a.style.opacity = ok ? "" : ".45";
    };
    [["nName", "name"], ["nDate", "date"], ["nTime", "time"], ["nPlace", "place"], ["nNotes", "notes"]]
      .forEach(([id, k]) => { $("#" + id).oninput = (e) => { N[k] = e.target.value; update(); }; });
    [["guests", "guests"], ["nhair", "hair"]].forEach(([attr, k]) => $$(`[data-${attr}]`, body).forEach((b) => b.onclick = () => {
      N[k] = N[k] === b.dataset[attr] ? "" : b.dataset[attr];
      $$(`[data-${attr}]`, body).forEach((x) => x.setAttribute("aria-pressed", x.dataset[attr] === N[k]));
      update();
    }));
    $("#sendBridal").addEventListener("click", () => setTimeout(() => { sheet.close(); toast("Mensagem pronta no WhatsApp ✓"); }, 400));
    update();
  }

  /* ---------- foto ampliada (trabalhos e depoimentos) ---------- */
  function openStory(id, kind) {
    const list = visibleStories(kind);
    const label = kind === "gallery" ? "Trabalho" : "Depoimento";
    let i = list.findIndex((t) => t.id === id);
    const draw = () => {
      const t = list[i];
      sheet.open({
        step: `${i + 1} de ${list.length}`,
        title: t.service || label,
        body: `<div class="lightbox"><img src="${esc(t.image)}" alt="${label}${t.handle ? " de @" + esc(t.handle) : ""}">
          ${t.quote ? `<p style="font-family:var(--serif);font-size:1.3rem;font-style:italic;text-align:center">“${esc(t.quote)}”</p>` : ""}
          ${t.handle ? `<p style="text-align:center;color:var(--muted);font-size:.85rem">@${esc(t.handle)}</p>` : ""}</div>`,
        foot: `<div style="display:flex;gap:8px"><button class="btn btn--soft" data-prev ${i === 0 ? "disabled" : ""} aria-label="Anterior">${icon("back")}</button>
          <button class="btn btn--primary" style="flex:1" data-book>${icon("calendar")} Quero agendar</button>
          <button class="btn btn--soft" data-nextstory ${i === list.length - 1 ? "disabled" : ""} aria-label="Próximo">${icon("chevron")}</button></div>`
      });
      $("[data-prev]").onclick = () => { i--; draw(); };
      $("[data-nextstory]").onclick = () => { i++; draw(); };
      $("[data-book]").onclick = bookStep1;
    };
    draw();
  }

  /* ---------- eventos globais ---------- */
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-action],[data-toggle],[data-cat],[data-close],[data-course],[data-story],#loadMap");
    if (!t) return;
    if (t.matches("[data-close]") && !t.closest("#sheetFoot")) { sheet.close(); return; }
    if (t.dataset.action === "book") { bookStep1(); return; }
    if (t.dataset.action === "bridal") { bridalForm(); return; }
    if (t.dataset.toggle) { toggleService(t.dataset.toggle); return; }
    if (t.dataset.cat) { activeCat = t.dataset.cat; $("#serviceList").classList.add("is-switching"); renderTabs(); renderServices(); return; }
    if (t.dataset.course) { courseForm(D.courses.find((c) => c.id === t.dataset.course)); return; }
    if (t.dataset.story) { openStory(t.dataset.story, t.dataset.kind); return; }
    if (t.id === "loadMap") loadMap();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("#sheet").classList.contains("is-open")) sheet.close(); });

  new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; if (D) updateDock(); }, { threshold: 0 })
    .observe($(".hero__actions"));

  // voltar ao topo: aparece depois de rolar quase uma tela
  const toTop = $("#toTop");
  const syncTop = () => toTop.classList.toggle("is-on", window.scrollY > window.innerHeight * 0.8);
  window.addEventListener("scroll", syncTop, { passive: true });
  toTop.onclick = () => window.scrollTo({ top: 0 }); // suave ou direto, conforme a chave Animações
  syncTop();

  // atalho ativo conforme a rolagem
  const navLinks = $$(".quicknav a");
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      navLinks.forEach((a) => {
        const on = a.getAttribute("href") === "#" + en.target.id;
        a.classList.toggle("is-active", on);
        if (on) a.scrollIntoView({ block: "nearest", inline: "nearest" });
      });
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  navLinks.forEach((a) => { const s = $(a.getAttribute("href")); if (s) spy.observe(s); });

  /* ---------- entrada dos blocos ao rolar ---------- */
  const revealer = "IntersectionObserver" in window && new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); revealer.unobserve(en.target); } });
  }, { rootMargin: "0px 0px -7% 0px" });
  function setupReveal() {
    if (!revealer) return;
    $$(".section__head, #catTabs, #serviceList, #galleryList, #bridalCard, #courseList, #testimonialList, .post, .about, .steps li, #policy, .subhead, .acc, .place, .footer").forEach((el) => {
      if (el.classList.contains("reveal")) return;
      if (el.matches(".steps li, .acc")) el.style.setProperty("--d", `${Math.min([...el.parentNode.children].indexOf(el), 5) * 0.08}s`);
      el.classList.add("reveal");
      revealer.observe(el);
    });
  }

  /* ---------- início ---------- */
  hydrateIcons();
  SiteStore.load().then((data) => {
    D = data;
    const client = loadClient();
    if (client?.name) B.name = client.name;
    if (client?.payment) B.payment = client.payment;
    // link direto: site.com/#agendar abre o agendamento
    render();
    if (location.hash === "#agendar") bookStep1();
  });
  // atualiza ao vivo quando algo é salvo no painel (outra aba)
  SiteStore.onChange(async () => {
    D = await SiteStore.load();
    [...cart].forEach((id) => { if (!svcById(id) || svcById(id).active === false) cart.delete(id); });
    render();
  });
  setInterval(() => { if (D) { const st = openStatus(); $("#openStatus").textContent = st.text; $("#openStatus").classList.toggle("is-open", st.open); } }, 60000);
})();
