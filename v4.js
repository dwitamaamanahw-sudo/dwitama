"use strict";
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Isi perencana lewat event "input" agar logika di app.js ikut terpicu */
  function fillPlanner({ service, dest }) {
    const s = $("#plService"), d = $("#plDest");
    if (service && s) { s.value = service; s.dispatchEvent(new Event("input", { bubbles: true })); }
    if (dest != null && d) { d.value = dest; d.dispatchEvent(new Event("input", { bubbles: true })); }
    $("#kontak").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    setTimeout(() => (d || s).focus({ preventScroll: true }), reduce ? 0 : 600);
  }

  /* 1. Cahaya lembut mengikuti kursor */
  const glow = $("#cursorGlow");
  if (glow && fine && !reduce) {
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const loop = () => {
      x += (tx - x) * .14; y += (ty - y) * .14;
      glow.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > .5 ? requestAnimationFrame(loop) : 0;
    };
    addEventListener("pointermove", e => { tx = e.clientX; ty = e.clientY; glow.classList.add("on"); if (!raf) raf = requestAnimationFrame(loop); }, { passive: true });
    document.addEventListener("pointerleave", () => glow.classList.remove("on"));
  }

  /* 2. Titik navigasi bagian */
  const SECTIONS = [["beranda", "Beranda"], ["layanan", "Layanan"], ["destinasi", "Destinasi"], ["portofolio", "Portofolio"], ["alur", "Alur"], ["tentang", "Tentang"], ["kontak", "Kontak"]];
  const dots = $("#dots");
  if (dots) {
    dots.innerHTML = SECTIONS.map(([id, t]) => `<button type="button" data-id="${id}" aria-label="${t}"><i></i><span>${t}</span></button>`).join("");
    dots.addEventListener("click", e => { const b = e.target.closest("button"); if (b) document.getElementById(b.dataset.id).scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); });
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (en.isIntersecting) $$("button", dots).forEach(b => b.classList.toggle("active", b.dataset.id === en.target.id));
    }), { rootMargin: "-45% 0px -50% 0px" });
    SECTIONS.forEach(([id]) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* 3. Parallax ringan pada ilustrasi hero */
  const art = $(".hero-art");
  if (art && !reduce) {
    let t = false;
    addEventListener("scroll", () => {
      if (t || scrollY > 900) return; t = true;
      requestAnimationFrame(() => { art.style.translate = `0 ${(scrollY * .12).toFixed(1)}px`; t = false; });
    }, { passive: true });
  }

  /* 4. Detail layanan */
  const SVC = {
    tiket: { name: "Tiket Pesawat", lead: "Pemesanan tiket penerbangan domestik dan internasional.", items: ["Perjalanan domestik maupun internasional", "Untuk pribadi, keluarga, atau rombongan", "Bisa berkonsultasi soal jadwal dan rute sebelum memesan", "Dilayani lewat WhatsApp Tiket"] },
    hotel: { name: "Reservasi Hotel", lead: "Pilihan akomodasi dalam dan luar negeri sesuai kebutuhan.", items: ["Akomodasi di dalam dan luar negeri", "Disesuaikan dengan kebutuhan dan rencana perjalanan", "Kebutuhan lokasi bisa dikonsultasikan lebih dulu", "Dilayani lewat WhatsApp Hotel"] },
    umrah: { name: "Paket Umrah & Haji", lead: "Perjalanan ibadah bersama mitra dan penyelenggara terpercaya.", items: ["Bekerja sama dengan mitra dan penyelenggara terpercaya", "Konsultasi kebutuhan jamaah dan keluarga", "Tanyakan jadwal dan pilihan paket yang tersedia", "Dilayani lewat WhatsApp Hotline"] },
    corporate: { name: "Corporate Trip", lead: "Perjalanan insentif, perjalanan dinas, dan kebutuhan grup.", items: ["Perjalanan dinas dan insentif perusahaan", "Kebutuhan grup dan rombongan", "Ceritakan jumlah peserta dan tujuan perjalanan", "Dilayani lewat WhatsApp Hotline"] }
  };
  const tabs = $("#svcTabs"), body = $(".svc-detail-body");
  let svcKey = "tiket";
  if (tabs && body) {
    tabs.innerHTML = Object.entries(SVC).map(([k, v]) => `<button type="button" role="tab" data-k="${k}" aria-selected="false">${esc(v.name)}</button>`).join("");
    const show = (k, animate = true) => {
      svcKey = k; const v = SVC[k];
      $("#sdEyebrow").textContent = v.name.toUpperCase();
      $("#sdTitle").textContent = v.name;
      $("#sdLead").textContent = v.lead;
      $("#sdList").innerHTML = v.items.map(i => `<li>${esc(i)}</li>`).join("");
      $$("button", tabs).forEach(b => b.setAttribute("aria-selected", String(b.dataset.k === k)));
      $$(".service-card").forEach(c => c.classList.toggle("selected", c.dataset.svc === k));
      if (animate && !reduce) { body.classList.remove("swap"); void body.offsetWidth; body.classList.add("swap"); }
    };
    tabs.addEventListener("click", e => { const b = e.target.closest("button"); if (b) show(b.dataset.k); });
    tabs.addEventListener("keydown", e => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const ks = Object.keys(SVC), i = ks.indexOf(svcKey), n = ks[(i + (e.key === "ArrowRight" ? 1 : ks.length - 1)) % ks.length];
      show(n); $(`button[data-k="${n}"]`, tabs).focus();
    });
    $$(".service-card").forEach(c => c.addEventListener("click", e => { if (!e.target.closest(".service-ask")) show(c.dataset.svc); }));
    $$(".service-ask").forEach(b => b.addEventListener("click", () => show(b.dataset.service)));
    $("#sdCta").addEventListener("click", () => fillPlanner({ service: svcKey }));
    show("tiket", false);
  }

  /* 5. Penjelajah destinasi */
  const DEST = [
    { n: "Makkah", t: "Kota suci penuh kekhusyukan yang menjadi pusat ibadah umat Muslim dengan kemegahan Masjidil Haram dan Ka'bah. Perjalanan spiritual yang menenangkan hati sekaligus menghadirkan pengalaman batin yang mendalam.", tags: ["Umrah & Haji", "Hotel", "Tiket"], svc: "umrah", c: ["#2c2312", "#0b0a08"] },
    { n: "Madinah", t: "Kota penuh kedamaian dengan suasana ramah dan sejarah Islam yang kental di sekitar Masjid Nabawi. Destinasi yang menghadirkan ketenangan, kehangatan, serta kekhusyukan beribadah di setiap langkah.", tags: ["Umrah & Haji", "Hotel"], svc: "umrah", c: ["#13281e", "#08100c"] },
    { n: "Jeddah", t: "Gerbang utama menuju Tanah Suci yang memadukan pesona pesisir Laut Merah dengan nuansa kota modern. Menawarkan perpaduan kenyamanan akomodasi, wisata kota, dan akses mudah menuju destinasi utama.", tags: ["Tiket", "Hotel"], svc: "tiket", c: ["#162634", "#080d12"] },
    { n: "Bali", t: "Nikmati pesona eksotis Pulau Dewata dengan panorama matahari terbenam yang memukau, ketenangan Ubud yang asri, serta keramahan tradisi lokal. Perjalanan menyegarkan untuk melepas penat bersama keluarga maupun orang terkasih.", tags: ["Hotel", "Tiket", "Corporate Trip"], svc: "hotel", c: ["#2d1f14", "#0e0907"] },
    { n: "Singapura", t: "Destinasi modern yang rapi, aman, dan mudah dijangkau dengan ikon arsitektur futuristik, taman kota hijau, serta ragam kuliner lintas budaya. Cocok untuk liburan singkat, wisata keluarga, maupun perjalanan bisnis.", tags: ["Tiket", "Hotel", "Corporate Trip"], svc: "tiket", c: ["#251b2f", "#0b080e"] },
    { n: "Kuala Lumpur", t: "Perpaduan dinamis antara gedung pencakar langit ikonik, kawasan belanja yang hidup, dan warisan budaya yang beragam. Menawarkan pengalaman wisata kota yang variatif dengan akses perjalanan yang praktis dan nyaman.", tags: ["Tiket", "Hotel", "Corporate Trip"], svc: "tiket", c: ["#2e1a1a", "#0e0808"] }
  ];
  const row = $("#destRow");
  if (row) {
    row.innerHTML = DEST.map((d, i) => `
      <div class="dest" role="listitem" tabindex="0" data-i="${i}" style="--c1:${d.c[0]};--c2:${d.c[1]}" aria-label="${esc(d.n)}">
        <div class="dest-fold"><b>${esc(d.n)}</b></div>
        <div class="dest-open">
          <span class="dest-no">${String(i + 1).padStart(2, "0")}</span>
          <h3>${esc(d.n)}</h3><p>${esc(d.t)}</p>
          <div class="dest-tags">${d.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div>
          <button class="button button-gold dest-go" type="button" data-go="${i}">Rencanakan ke ${esc(d.n)} <span>↗</span></button>
        </div>
      </div>`).join("");
    const items = $$(".dest", row);
    const set = i => items.forEach((el, k) => { el.classList.toggle("on", k === i); el.setAttribute("aria-expanded", String(k === i)); });
    set(-1); // awal: semua tertutup, hanya nama kota
    items.forEach((el, i) => {
      el.addEventListener("click", e => { if (!e.target.closest("[data-go]")) set(el.classList.contains("on") ? -1 : i); });
      el.addEventListener("keydown", e => { if (e.target === el && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); set(el.classList.contains("on") ? -1 : i); } });
      el.addEventListener("focus", () => { if (el.matches(":focus-visible")) set(i); });
      // Hover hanya di tata letak horizontal, dan hanya saat kursor benar-benar bergerak
      // (mencegah panel berkedip ketika tata letak bergeser di bawah kursor).
      if (fine) {
        let lx = -1, ly = -1, hv = 0;
        el.addEventListener("pointermove", e => {
          if (!matchMedia("(min-width:651px)").matches || (e.clientX === lx && e.clientY === ly)) return;
          lx = e.clientX; ly = e.clientY;
          clearTimeout(hv); if (!el.classList.contains("on")) hv = setTimeout(() => set(i), 70);
        });
        el.addEventListener("pointerleave", () => clearTimeout(hv));
      }
    });
    // Kursor keluar dari area destinasi -> semua panel menutup lagi
    if (fine) row.addEventListener("pointerleave", () => { if (matchMedia("(min-width:651px)").matches && !row.contains(document.activeElement && document.activeElement.matches(":focus-visible") ? document.activeElement : null)) set(-1); });
    row.addEventListener("click", e => {
      const b = e.target.closest("[data-go]"); if (!b) return;
      const d = DEST[+b.dataset.go]; fillPlanner({ service: d.svc, dest: d.n });
    });
  }

  /* 6. Alur layanan */
  const STEPS = [
    ["Konsultasi", "Ceritakan rencana Anda: layanan, tujuan, tanggal, dan jumlah orang. Perencana di bagian kontak menyusun pesannya agar rapi di WhatsApp."],
    ["Pilihan", "Tim kami membantu menyiapkan pilihan yang sesuai dengan kebutuhan dan rencana Anda."],
    ["Konfirmasi", "Anda meninjau pilihan yang tersedia, lalu mengonfirmasi pemesanan yang dipilih."],
    ["Berangkat", "Setelah semuanya siap, tinggal berangkat. Hubungi kami lewat WhatsApp bila ada yang ingin ditanyakan."]
  ];
  const list = $("#stepsList");
  if (list) {
    list.innerHTML = STEPS.map(([t], i) => `<li data-i="${i}"><button type="button" aria-label="Langkah ${i + 1}: ${esc(t)}"><span class="step-n">${i + 1}</span><span class="step-t">${esc(t)}</span></button></li>`).join("");
    const lis = $$("li", list), panel = $("#stepsPanel"), fill = $("#stepsFill");
    let cur = -1, timer = null, manual = false;
    const go = i => {
      cur = i;
      lis.forEach((li, k) => { li.classList.toggle("on", k === i); li.classList.toggle("done", k < i); });
      fill.style.width = (i / (STEPS.length - 1) * 100) + "%";
      $("#spTitle").textContent = `${i + 1}. ${STEPS[i][0]}`; $("#spText").textContent = STEPS[i][1];
      if (!reduce) { panel.classList.remove("swap"); void panel.offsetWidth; panel.classList.add("swap"); }
    };
    list.addEventListener("click", e => { const li = e.target.closest("li"); if (!li) return; manual = true; clearInterval(timer); go(+li.dataset.i); });
    go(0);
    if (!reduce) new IntersectionObserver(([en]) => {
      clearInterval(timer);
      if (en.isIntersecting && !manual) timer = setInterval(() => go((cur + 1) % STEPS.length), 3800);
    }, { threshold: .5 }).observe($("#steps"));
  }

  /* 7. Perencana: chip tanggal + salin pesan */
  const dateChips = $("#dateChips"), dateEl = $("#plDate");
  if (dateChips && dateEl) dateChips.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const d = new Date(); d.setDate(d.getDate() + +b.dataset.days);
    dateEl.value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    dateEl.dispatchEvent(new Event("input", { bubbles: true }));
    $$("button", dateChips).forEach(x => x.classList.toggle("on", x === b));
  });
  if (dateEl) dateEl.addEventListener("input", () => { if (!dateEl.dataset.chip) $$("button", dateChips).forEach(x => x.classList.remove("on")); });
  const copyBtn = $("#plCopy");
  if (copyBtn) copyBtn.addEventListener("click", async () => {
    const text = $("#plPreview").textContent;
    try { await navigator.clipboard.writeText(text); }
    catch { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch {} t.remove(); }
    const old = copyBtn.textContent; copyBtn.textContent = "Tersalin ✓";
    setTimeout(() => { copyBtn.textContent = old; }, 1600);
  });

  /* 8. Lightbox: tanya layanan serupa */
  const CAT2SVC = { "Tiket Pesawat": "tiket", "Hotel": "hotel", "Umrah & Haji": "umrah", "Corporate Trip": "corporate" };
  const ask = $("#lbAsk");
  if (ask) ask.addEventListener("click", () => {
    const svc = CAT2SVC[$("#lbCat").textContent] || "tiket";
    $("#lightbox").close(); fillPlanner({ service: svc });
  });
})();
