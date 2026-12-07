"use strict";
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;

  /* 1. Partikel emas di hero (bereaksi pada kursor) */
  const cv = $("#heroParticles"), hero = $(".hero");
  if (cv && hero && !reduce) {
    const ctx = cv.getContext("2d");
    let w, h, pts = [], run = true, going = false;
    const m = { x: -999, y: -999 };
    const resize = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      w = hero.clientWidth; h = hero.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pts = Array.from({ length: Math.round(Math.min(70, w * h / 16000)) }, () => ({
        x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .25,
        vy: -.1 - Math.random() * .3, r: .6 + Math.random() * 1.6, a: .25 + Math.random() * .6 }));
    };
    const tick = () => {
      if (!run) { going = false; return; }
      ctx.clearRect(0, 0, w, h);
      for (const p of pts) {
        const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
        if (d > 0 && d < 120) { p.x += dx / d * 1.2; p.y += dy / d * 1.2; }
        p.x += p.vx; p.y += p.vy;
        if (p.y < -5) p.y = h + 5;
        if (p.x < -5) p.x = w + 5; else if (p.x > w + 5) p.x = -5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283);
        ctx.fillStyle = `rgba(240,217,158,${p.a})`; ctx.fill();
        if (d < 150) {
          ctx.strokeStyle = `rgba(215,182,108,${(1 - d / 150) * .5})`; ctx.lineWidth = .6;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(m.x, m.y); ctx.stroke();
        }
      }
      requestAnimationFrame(tick);
    };
    resize(); addEventListener("resize", resize);
    hero.addEventListener("pointermove", e => { const r = hero.getBoundingClientRect(); m.x = e.clientX - r.left; m.y = e.clientY - r.top; });
    hero.addEventListener("pointerleave", () => { m.x = m.y = -999; });
    new IntersectionObserver(([e]) => { run = e.isIntersecting; if (run && !going) { going = true; tick(); } }).observe(hero);
  }

  /* 2. Kata layanan berganti di hero */
  const rot = $("#rotWord");
  if (rot && !reduce) {
    const words = ["Tiket Pesawat", "Reservasi Hotel", "Paket Umrah & Haji", "Corporate Trip"]; let i = 0;
    setInterval(() => { rot.classList.add("out"); setTimeout(() => { i = (i + 1) % words.length; rot.textContent = words[i]; rot.classList.remove("out"); }, 300); }, 2600);
  }

  /* 3. Muncul saat scroll + hitung naik */
  const revealIO = new IntersectionObserver((es, o) => es.forEach(e => {
    if (!e.isIntersecting) return;
    const t = e.target; t.classList.add("in"); o.unobserve(t);
    setTimeout(() => { t.classList.remove("reveal", "in"); t.style.removeProperty("--d"); }, 1300);
  }), { threshold: .12, rootMargin: "0px 0px -6% 0px" });
  const reveal = (el, i = 0) => { if (reduce) return; el.classList.add("reveal"); el.style.setProperty("--d", (i % 6) * 70 + "ms"); revealIO.observe(el); };
  $$(".section-heading,.service-card,.stats-strip>div,.about-section>div,.contact-main,.contact-list a,.privacy-note").forEach((el, i) => reveal(el, i));

  const grid = $("#portfolioGrid");
  if (grid) new MutationObserver(() => $$(".portfolio-card:not([data-fx])", grid).forEach((c, i) => {
    c.dataset.fx = 1; reveal(c, i);
    const img = $("img", c);
    if (img) { const ok = () => img.classList.add("ld"); img.complete ? ok() : (img.addEventListener("load", ok), img.addEventListener("error", ok)); }
  })).observe(grid, { childList: true });

  const countIO = new IntersectionObserver((es, o) => es.forEach(e => {
    if (!e.isIntersecting) return;
    o.unobserve(e.target);
    const el = e.target, n = +el.dataset.n, t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 1100); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: .6 });
  if (!reduce) $$(".stats-strip strong").forEach(el => { const n = parseInt(el.textContent, 10); if (!isNaN(n)) { el.dataset.n = n; el.textContent = "0"; countIO.observe(el); } });

  /* 4. Kartu miring 3D + cahaya kursor; tombol magnetik + ripple */
  if (fine && !reduce) {
    const sel = ".service-card,.portfolio-card", mag = ".button,.nav-cta";
    document.addEventListener("pointermove", e => {
      const c = e.target.closest && e.target.closest(sel);
      if (c) {
        const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        c.style.setProperty("--mx", x + "px"); c.style.setProperty("--my", y + "px");
        c.style.setProperty("--rx", ((y / r.height - .5) * -6).toFixed(2) + "deg");
        c.style.setProperty("--ry", ((x / r.width - .5) * 8).toFixed(2) + "deg");
      }
      const b = e.target.closest && e.target.closest(mag);
      if (b) { const r = b.getBoundingClientRect(); b.style.translate = `${((e.clientX - r.left - r.width / 2) * .15).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * .25).toFixed(1)}px`; }
    }, { passive: true });
    document.addEventListener("pointerout", e => {
      const c = e.target.closest && e.target.closest(sel);
      if (c && !c.contains(e.relatedTarget)) { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); }
      const b = e.target.closest && e.target.closest(mag);
      if (b && !b.contains(e.relatedTarget)) b.style.translate = "";
    });
  }
  document.addEventListener("pointerdown", e => {
    const b = e.target.closest && e.target.closest(".button,.nav-cta");
    if (!b || reduce) return;
    const r = b.getBoundingClientRect(), s = document.createElement("span");
    s.className = "ripple"; s.style.left = e.clientX - r.left + "px"; s.style.top = e.clientY - r.top + "px";
    b.appendChild(s); setTimeout(() => s.remove(), 650);
  });

  /* 5. Header pintar + tombol ke atas dengan cincin progres */
  const hdr = $(".site-header"), nav = $("#mainNav"), topBtn = $("#toTop");
  let lastY = scrollY, tk = false;
  addEventListener("scroll", () => {
    if (tk) return; tk = true;
    requestAnimationFrame(() => {
      const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
      hdr.classList.toggle("scrolled", y > 40);
      hdr.classList.toggle("hide", y > lastY && y > 300 && !nav.classList.contains("open"));
      if (topBtn) { topBtn.classList.toggle("show", y > 600); topBtn.style.setProperty("--p", max > 0 ? (y / max * 100).toFixed(1) : 0); }
      lastY = y; tk = false;
    });
  }, { passive: true });
  topBtn && topBtn.addEventListener("click", () => scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }));

  /* 6. Chip tujuan di perencana */
  const dest = $("#plDest"), chips = $("#destChips");
  if (dest && chips) {
    const mark = () => $$("button", chips).forEach(b => b.classList.toggle("on", b.dataset.v.toLowerCase() === dest.value.trim().toLowerCase()));
    chips.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      dest.value = b.dataset.v; dest.dispatchEvent(new Event("input", { bubbles: true })); dest.focus({ preventScroll: true });
    });
    dest.addEventListener("input", mark);
  }

  /* 7. Zoom di lightbox: klik untuk perbesar, gerakkan kursor untuk menggeser */
  const stage = $(".lb-stage"), img = $("#lbImg");
  if (stage && img) {
    let zoomed = false, sx = 0;
    const origin = e => { const r = stage.getBoundingClientRect(); img.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`; };
    const setZoom = on => { zoomed = on; stage.classList.toggle("zoomed", on); img.style.transform = on ? "scale(2.2)" : ""; };
    img.addEventListener("pointerdown", e => { sx = e.clientX; });
    img.addEventListener("click", e => { if (Math.abs(e.clientX - sx) > 8) return; if (!zoomed) origin(e); setZoom(!zoomed); });
    stage.addEventListener("pointermove", e => { if (zoomed && e.pointerType !== "touch") origin(e); });
    $(".lb-inner").addEventListener("pointerup", e => { if (zoomed) e.stopPropagation(); }, true);
    new MutationObserver(() => setZoom(false)).observe(img, { attributes: true, attributeFilter: ["src"] });
    $("#lightbox").addEventListener("close", () => setZoom(false));
  }

  /* 8. Percikan emas */
  const burst = (x, y) => {
    if (reduce) return;
    for (let i = 0; i < 14; i++) {
      const s = document.createElement("span"), a = Math.random() * 6.283, d = 40 + Math.random() * 60;
      s.className = "spark";
      s.style.cssText = `--x:${x}px;--y:${y}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px`;
      document.body.appendChild(s); setTimeout(() => s.remove(), 900);
    }
  };
  $(".hero-art") && $(".hero-art").addEventListener("click", e => burst(e.clientX, e.clientY));
  $("#plSend") && $("#plSend").addEventListener("click", e => burst(e.clientX, e.clientY));
})();
