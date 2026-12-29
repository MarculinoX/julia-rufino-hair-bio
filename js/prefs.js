/* Aparência (tema e animações), compartilhada entre site e painel.
   O <head> de cada página aplica a preferência salva antes de desenhar;
   aqui ficam o botão e a gravação. Uso: <div class="prefs" data-prefs></div> */
(function () {
  "use strict";
  const KEY = "juliarufino:prefs";
  const root = document.documentElement;
  const hosts = [...document.querySelectorAll("[data-prefs]")];

  hosts.forEach((host, i) => {
    host.innerHTML = `
      <button type="button" class="prefs__btn" aria-label="Aparência: tema e animações" aria-expanded="false" aria-controls="prefsMenu${i}">${icon("sliders")}</button>
      <div class="prefs__menu" id="prefsMenu${i}" hidden>
        <label class="switch"><span>${icon("moon")}Tema escuro</span><input type="checkbox" role="switch" data-pref="theme"><span class="switch__track"></span></label>
        <label class="switch"><span>${icon("sparkle")}Animações</span><input type="checkbox" role="switch" data-pref="motion"><span class="switch__track"></span></label>
      </div>`;
    host.querySelector(".prefs__btn").onclick = () => toggle(host, host.querySelector(".prefs__menu").hidden);
  });

  function toggle(host, open) {
    host.querySelector(".prefs__menu").hidden = !open;
    host.querySelector(".prefs__btn").setAttribute("aria-expanded", open);
  }

  function apply(theme, motion) {
    if (root.dataset.theme !== theme) {
      root.classList.add("theming");
      setTimeout(() => root.classList.remove("theming"), 450);
    }
    root.dataset.theme = theme;
    root.dataset.motion = motion;
    document.querySelector('meta[name="theme-color"]').content = theme === "dark" ? "#181210" : "#fcf8f5";
    document.querySelectorAll("[data-pref]").forEach((el) => {
      el.checked = el.dataset.pref === "theme" ? theme === "dark" : motion === "on";
    });
  }

  document.addEventListener("change", (e) => {
    const k = e.target.dataset?.pref;
    if (!k) return;
    apply(k === "theme" ? (e.target.checked ? "dark" : "light") : root.dataset.theme,
          k === "motion" ? (e.target.checked ? "on" : "off") : root.dataset.motion);
    try { localStorage.setItem(KEY, JSON.stringify({ theme: root.dataset.theme, motion: root.dataset.motion })); } catch { /* sem armazenamento: vale só nesta visita */ }
  });
  document.addEventListener("click", (e) => hosts.forEach((h) => { if (!h.contains(e.target)) toggle(h, false); }));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    hosts.forEach((h) => { if (!h.querySelector(".prefs__menu").hidden) { toggle(h, false); h.querySelector(".prefs__btn").focus(); } });
  });
  // mudou em outra aba (site ou painel): acompanha
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    let p = {};
    try { p = JSON.parse(e.newValue) || {}; } catch { /* usa o padrão */ }
    apply(p.theme === "dark" ? "dark" : "light", p.motion === "off" ? "off" : "on");
  });

  apply(root.dataset.theme || "light", root.dataset.motion || "on");
})();
