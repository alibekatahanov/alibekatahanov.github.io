/* ==========================================================================
   PROVE: dark mode, cursore, animazioni allo scorrimento (stile in fx.css).
   Per confrontare senza toccare nulla, si aggiungono all'indirizzo:
     ?fx=off       sito senza le prove (vale finché non si chiude la scheda; ?fx=on le rimette)
   ========================================================================== */
(() => {
  const q = new URLSearchParams(location.search);
  const ss = sessionStorage;
  if (q.has("fx")) ss.setItem("fx", q.get("fx"));
  if (ss.getItem("fx") === "off") return;

  const root = document.documentElement;
  // il tema si applica subito, prima che la pagina compaia (niente lampo bianco)
  if (localStorage.getItem("theme") === "dark") root.classList.add("dark");

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.addEventListener("DOMContentLoaded", () => {
    themeButton();
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) cursor();
    if (!still) { reveal(); parallax(); }
  });

  /* ------------------------------------------------------------------------
     Dark mode: bottone al centro dell'header
     ------------------------------------------------------------------------ */
  function themeButton() {
    const head = document.querySelector(".header__in");
    if (!head) return;
    head.insertAdjacentHTML("beforeend", `
      <button class="theme-btn" type="button" aria-label="Dark mode">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10.6" fill="none" stroke="currentColor" stroke-width="1.6"/>
          <path d="M12 1.4a10.6 10.6 0 0 1 0 21.2z" fill="currentColor"/>
        </svg>
      </button>`);
    const btn = head.querySelector(".theme-btn");
    // sul telefono il bottone va al centro del footer, tra ©2027 e Contact
    const foot = document.querySelector(".footer__in");
    const phone = matchMedia("(max-width: 760px)");
    const place = () => (phone.matches && foot ? foot : head).append(btn);
    place();
    phone.addEventListener("change", place);
    const sync = () => btn.setAttribute("aria-pressed", String(root.classList.contains("dark")));
    sync();
    btn.addEventListener("click", () => {
      root.classList.add("theme-anim");
      const dark = root.classList.toggle("dark");
      localStorage.setItem("theme", dark ? "dark" : "light");
      sync();
      clearTimeout(btn.t);
      btn.t = setTimeout(() => root.classList.remove("theme-anim"), 600);
    });
  }

  /* ------------------------------------------------------------------------
     Cursore: cerchio pieno che segue il mouse con un minimo di ritardo.
     Sopra testi, link e immagini cresce un poco.
     ------------------------------------------------------------------------ */
  function cursor() {
    root.classList.add("fx-cursor");
    document.body.insertAdjacentHTML("beforeend",
      `<div class="cursor is-hidden" aria-hidden="true"><div class="cursor__dot"></div></div>`);
    const el = document.querySelector(".cursor");
    let mx = -100, my = -100, x = -100, y = -100, first = true;

    addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      mx = e.clientX; my = e.clientY;
      if (first) { x = mx; y = my; first = false; }
      el.classList.remove("is-hidden");
    }, { passive: true });
    document.addEventListener("mouseleave", () => el.classList.add("is-hidden"));
    addEventListener("pointerdown", () => el.classList.add("on-down"));
    addEventListener("pointerup", () => el.classList.remove("on-down"));

    (function loop() {
      x += (mx - x) * 0.28; y += (my - y) * 0.28;
      el.style.transform = `translate3d(${x}px,${y}px,0)`;
      requestAnimationFrame(loop);
    })();

    const STATES = ["on-text", "on-link", "on-media"];
    const set = state => STATES.forEach(s => el.classList.toggle(s, s === state));
    document.addEventListener("mouseover", e => {
      const t = e.target;
      // immagini (riga di anteprime, griglia, galleria): stesso cerchio dei testi
      if (t.closest(".row, .card__img, .gallery img, .gallery video")) return set("on-media");
      if (t.closest("a, button")) return set("on-link");
      if (t.closest("p, h1, h2, li")) return set("on-text");
      set(null);
    });
  }

  /* ------------------------------------------------------------------------
     Testi e blocchi che entrano salendo piano quando arrivano sullo schermo
     ------------------------------------------------------------------------ */
  function reveal() {
    const groups = [
      [".intro, .more, .section-title, .p-title, .p-text, .services h2, .contact h2, .row, .gallery > div", () => 0],
      [".grid > *", i => (i % 3) * 0.09],
      [".service", i => i * 0.06],
      [".contact li", i => i * 0.07],
      [".facts li", i => i * 0.05],
    ];
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add("is-in");
      io.unobserve(en.target);
    }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    groups.forEach(([sel, delay]) => document.querySelectorAll(sel).forEach((n, i) => {
      if (n.classList.contains("fx-reveal")) return;
      n.classList.add("fx-reveal");
      n.style.setProperty("--delay", delay(i) + "s");
      io.observe(n);
    }));
  }

  /* ------------------------------------------------------------------------
     Parallasse leggera: le immagini scorrono un poco dentro la loro cornice,
     i titoli grandi vanno un filo più lenti del resto della pagina
     ------------------------------------------------------------------------ */
  function parallax() {
    // nella pagina progetto le immagini affiancate ricevono una cornice propria
    document.querySelectorAll(".gallery .pair > img, .gallery .pair > video").forEach(m => {
      const box = document.createElement("div");
      box.className = "fx-box";
      m.replaceWith(box); box.append(m);
    });
    const items = [];
    document.querySelectorAll(".card__img img, .gallery img, .gallery video").forEach(n => {
      n.classList.add("fx-par");
      items.push({ n, frame: n.parentElement, amount: 0.055 });
    });
    document.querySelectorAll(".section-title, .services h2, .contact h2, .p-title").forEach(n => {
      n.classList.add("fx-drift");
      items.push({ n, frame: n, px: 38 });
    });

    let queued = false;
    function update() {
      queued = false;
      const vh = innerHeight;
      for (const it of items) {
        const r = it.frame.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) continue;
        // -1 quando l'elemento entra dal basso, 0 al centro dello schermo, 1 quando esce in alto
        const p = Math.max(-1, Math.min(1, (vh / 2 - (r.top + r.height / 2)) / (vh / 2 + r.height / 2)));
        const d = it.px != null ? p * it.px * Math.min(1, innerWidth / 1440) : p * r.height * it.amount;   // titoli: spostamento in proporzione allo schermo
        it.n.style.setProperty("--py", d.toFixed(1) + "px");
      }
    }
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    addEventListener("load", ask);
    update();
  }
})();
