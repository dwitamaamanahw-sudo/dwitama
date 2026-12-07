"use strict";
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- Konfigurasi ---------- */
  const LEGACY_KEY = "dwitama_portfolio_v1";   // versi lama (localStorage)
  const ADMIN_KEY = "dwitama_admin_mode";
  const DB_NAME = "dwitama_portfolio";
  const STORE = "projects";
  const CATEGORIES = ["Tiket Pesawat", "Hotel", "Umrah & Haji", "Corporate Trip"];
  const CONTACTS = {
    hotline: { num: "6285716733109", show: "0857 1673 3109", label: "Hotline" },
    tiket:   { num: "6282361207102", show: "0823 6120 7102", label: "Tiket" },
    hotel:   { num: "6282361207100", show: "0823 6120 7100", label: "Hotel" }
  };
  const SERVICES = {
    tiket:     { name: "Tiket Pesawat",      line: "tiket" },
    hotel:     { name: "Reservasi Hotel",    line: "hotel" },
    umrah:     { name: "Paket Umrah & Haji", line: "hotline" },
    corporate: { name: "Corporate Trip",     line: "hotline" }
  };

  /* ---------- Util ---------- */
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const fmtBytes = n => n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)).toLocaleString("id-ID") + " KB" : (n / 1048576).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " MB";
  const fmtDate = v => v ? new Date(v + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "Dokumentasi layanan";
  const fmtLongDate = v => new Date(v + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

  function toast(message, { actionLabel, onAction, onExpire, duration = 3500 } = {}) {
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `<span>${esc(message)}</span>`;
    let acted = false;
    const close = () => { el.classList.add("leaving"); setTimeout(() => el.remove(), 260); if (!acted && onExpire) onExpire(); };
    if (actionLabel) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = actionLabel;
      b.addEventListener("click", () => { acted = true; clearTimeout(timer); onAction && onAction(); close(); });
      el.appendChild(b);
    }
    $("#toasts").appendChild(el);
    const timer = setTimeout(close, duration);
  }

  /* ---------- Penyimpanan: IndexedDB (cadangan memori bila tidak tersedia) ---------- */
  let memoryMode = false;
  const mem = new Map();
  let dbPromise;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB tidak tersedia"));
      let req;
      try { req = indexedDB.open(DB_NAME, 1); } catch (e) { return reject(e); }
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error("Database terblokir"));
    });
    return dbPromise;
  }

  const storage = {
    async all() {
      if (memoryMode) return [...mem.values()];
      const db = await openDB();
      return new Promise((res, rej) => {
        const r = db.transaction(STORE).objectStore(STORE).getAll();
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
    },
    async put(rec) {
      if (memoryMode) { mem.set(rec.id, rec); return; }
      const db = await openDB();
      return new Promise((res, rej) => {
        const t = db.transaction(STORE, "readwrite");
        t.objectStore(STORE).put(rec);
        t.oncomplete = () => res();
        t.onerror = () => rej(t.error);
        t.onabort = () => rej(t.error || new Error("Transaksi dibatalkan"));
      });
    },
    async remove(id) {
      if (memoryMode) { mem.delete(id); return; }
      const db = await openDB();
      return new Promise((res, rej) => {
        const t = db.transaction(STORE, "readwrite");
        t.objectStore(STORE).delete(id);
        t.oncomplete = () => res();
        t.onerror = () => rej(t.error);
        t.onabort = () => rej(t.error || new Error("Transaksi dibatalkan"));
      });
    }
  };

  const isQuota = e => e && (e.name === "QuotaExceededError" || /quota/i.test(e.message || ""));

  function dataURLToBlob(url) {
    const [head, body] = url.split(",");
    const mime = (head.match(/data:([^;]+)/) || [])[1] || "image/jpeg";
    const bin = atob(body);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  const blobToDataURL = blob => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });

  // Pindahkan data versi lama (localStorage, 5 MB) ke IndexedDB tanpa kehilangan apa pun.
  async function migrateLegacy() {
    let raw;
    try { raw = localStorage.getItem(LEGACY_KEY); } catch { return 0; }
    if (!raw) return 0;
    let list;
    try { list = JSON.parse(raw); } catch { return 0; }
    if (!Array.isArray(list) || !list.length) return 0;
    let moved = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p || typeof p.photo !== "string" || !p.photo.startsWith("data:image/")) continue;
      try {
        await storage.put({
          id: String(p.id || uid()),
          title: String(p.title || "Tanpa judul").slice(0, 70),
          category: CATEGORIES.includes(p.category) ? p.category : CATEGORIES[0],
          date: p.date || "", client: String(p.client || "").slice(0, 50),
          description: String(p.description || "").slice(0, 220),
          photo: dataURLToBlob(p.photo),
          createdAt: p.createdAt || Date.now() - i
        });
        moved++;
      } catch { /* lewati item rusak */ }
    }
    if (moved === list.length) { try { localStorage.removeItem(LEGACY_KEY); } catch {} }
    return moved;
  }

  /* ---------- State & elemen ---------- */
  const grid = $("#portfolioGrid"), emptyState = $("#emptyState");
  const adminDlg = $("#adminModal"), form = $("#portfolioForm"), errorBox = $("#formError");
  const lightbox = $("#lightbox");
  let projects = [];
  let visible = [];
  let activeFilter = "Semua";

  const hydrate = rec => ({ ...rec, url: URL.createObjectURL(rec.photo) });
  const toRecord = p => { const { url, ...rec } = p; return rec; };
  const byNewest = (a, b) => (b.createdAt || 0) - (a.createdAt || 0);

  /* ---------- Render galeri ---------- */
  function render() {
    const q = $("#searchInput").value.trim().toLowerCase();
    visible = projects.filter(p =>
      (activeFilter === "Semua" || p.category === activeFilter) &&
      (!q || [p.title, p.client, p.description, p.category].join(" ").toLowerCase().includes(q)));

    const so = $("#sortSelect") ? $("#sortSelect").value : "new";
    if (so === "old") visible.sort((a, b) => byNewest(b, a));
    else if (so === "az") visible.sort((a, b) => a.title.localeCompare(b.title, "id"));
    const rc = $("#resultCount");
    if (rc) rc.textContent = projects.length ? `Menampilkan ${visible.length} dari ${projects.length} portofolio` : "";

    $$(".filter").forEach(btn => {
      const f = btn.dataset.filter;
      const n = f === "Semua" ? projects.length : projects.filter(p => p.category === f).length;
      $(".count", btn).textContent = n ? `(${n})` : "";
    });

    grid.replaceChildren();
    emptyState.hidden = visible.length > 0;
    if (!visible.length) {
      const hasAny = projects.length > 0;
      $("h3", emptyState).textContent = hasAny ? "Tidak ada yang cocok" : "Portofolio segera hadir";
      $("p", emptyState).textContent = hasAny ? "Coba kategori lain atau ubah kata pencarian." : "Dokumentasi pesanan yang sudah selesai akan ditampilkan di bagian ini.";
      $("#emptyAdd").hidden = hasAny;
      return;
    }
    visible.forEach((p, i) => {
      const card = document.createElement("article");
      card.className = "portfolio-card";
      card.innerHTML = `
        <button class="card-media" type="button" data-open="${i}" aria-label="Lihat ${esc(p.title)}">
          <img src="${p.url}" alt="${esc(p.title)}" loading="lazy">
          <span class="card-chip">${esc(p.category)}</span>
          <span class="card-open">Lihat foto</span>
        </button>
        <div class="portfolio-info">
          <div class="portfolio-meta"><span>${esc(fmtDate(p.date))}</span></div>
          <h3>${esc(p.title)}</h3>
          ${p.client ? `<p>Pelanggan: ${esc(p.client)}</p>` : ""}
          ${p.description ? `<p class="clamp">${esc(p.description)}</p>` : ""}
          <button class="delete-card admin-only" data-delete="${esc(p.id)}" type="button">Hapus dari galeri</button>
        </div>`;
      grid.appendChild(card);
    });
  }

  /* ---------- Status penyimpanan ---------- */
  async function updateStatus() {
    const el = $("#storageStatus");
    if (memoryMode) {
      el.className = "storage-status admin-only warn";
      el.textContent = "Penyimpanan browser tidak tersedia (mungkin mode privat). Portofolio akan hilang saat tab ditutup — unduh cadangan.";
      return;
    }
    let usage = "", persisted = false;
    try { const e = await navigator.storage?.estimate?.(); if (e?.usage != null) usage = " · " + fmtBytes(e.usage) + " terpakai"; } catch {}
    try { persisted = !!(await navigator.storage?.persisted?.()); } catch {}
    el.className = "storage-status admin-only ok";
    el.textContent = `Tersimpan permanen di browser ini · ${projects.length} portofolio${usage}${persisted ? " · dilindungi dari pembersihan otomatis" : ""}`;
  }
  async function requestPersistence() {
    try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch {}
  }

  /* ---------- Filter, cari, hapus ---------- */
  $("#filters").addEventListener("click", e => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    activeFilter = btn.dataset.filter;
    $$(".filter").forEach(el => el.classList.toggle("active", el === btn));
    render();
  });
  $("#searchInput").addEventListener("input", render);
  $("#sortSelect") && $("#sortSelect").addEventListener("change", render);

  grid.addEventListener("click", async e => {
    const open = e.target.closest("[data-open]");
    if (open) return openLightbox(Number(open.dataset.open));
    const del = e.target.closest("[data-delete]");
    if (!del) return;
    const p = projects.find(x => x.id === del.dataset.delete);
    if (!p) return;
    try { await storage.remove(p.id); } catch { return toast("Gagal menghapus. Coba lagi."); }
    projects = projects.filter(x => x.id !== p.id);
    render(); updateStatus();
    toast("Portofolio dihapus", {
      actionLabel: "Urungkan", duration: 6000,
      onAction: async () => {
        try { await storage.put(toRecord(p)); projects.push(p); projects.sort(byNewest); render(); updateStatus(); toast("Portofolio dikembalikan"); }
        catch { toast("Gagal mengembalikan."); }
      },
      onExpire: () => URL.revokeObjectURL(p.url)
    });
  });

  /* ---------- Dialog dasar ---------- */
  const syncLock = () => document.body.classList.toggle("modal-open", $$("dialog[open]").length > 0);
  [adminDlg, lightbox].forEach(d => {
    d.addEventListener("click", e => { if (e.target === d) d.close(); });
    d.addEventListener("close", syncLock);
  });
  const openDlg = d => { if (!d.open) d.showModal(); syncLock(); };

  /* ---------- Lightbox ---------- */
  let lbIndex = 0;
  function fillLightbox() {
    const p = visible[lbIndex];
    if (!p) return lightbox.close();
    $("#lbImg").src = p.url; $("#lbImg").alt = p.title;
    $("#lbCat").textContent = p.category;
    $("#lbDate").textContent = fmtDate(p.date);
    $("#lbTitle").textContent = p.title;
    $("#lbClient").textContent = p.client ? "Pelanggan: " + p.client : "";
    $("#lbDesc").textContent = p.description || "";
    $("#lbCount").textContent = `${lbIndex + 1} dari ${visible.length}`;
    $("#lbPrev").disabled = $("#lbNext").disabled = visible.length < 2;
  }
  function openLightbox(i) { lbIndex = i; fillLightbox(); openDlg(lightbox); }
  const stepLightbox = d => { lbIndex = (lbIndex + d + visible.length) % visible.length; fillLightbox(); };
  $("#lbPrev").addEventListener("click", () => stepLightbox(-1));
  $("#lbNext").addEventListener("click", () => stepLightbox(1));
  $("#lbClose").addEventListener("click", () => lightbox.close());
  lightbox.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") stepLightbox(-1);
    if (e.key === "ArrowRight") stepLightbox(1);
  });
  let swipeX = null;
  $(".lb-stage").addEventListener("pointerdown", e => { swipeX = e.clientX; });
  $(".lb-stage").addEventListener("pointerup", e => {
    if (swipeX == null) return;
    const dx = e.clientX - swipeX; swipeX = null;
    if (Math.abs(dx) > 50 && visible.length > 1) stepLightbox(dx < 0 ? 1 : -1);
  });

  /* ---------- Form tambah portofolio ---------- */
  let pending = null, previewURL = null, fileToken = 0;
  const dropzone = $("#dropzone"), photoInput = $("#photoInput");

  function resetPhoto() {
    pending = null; fileToken++;
    if (previewURL) URL.revokeObjectURL(previewURL);
    previewURL = null;
    $("#dropPreview").hidden = true; $("#dropPreview").removeAttribute("src");
    $("#dropText").hidden = false; $("#photoInfo").textContent = ""; photoInput.value = "";
  }
  function openAdd() { errorBox.textContent = ""; openDlg(adminDlg); setTimeout(() => $("input[name=title]", form).focus(), 30); }
  function closeAdd() { adminDlg.close(); }
  adminDlg.addEventListener("close", () => { form.reset(); resetPhoto(); errorBox.textContent = ""; });
  $("#openAdmin").addEventListener("click", openAdd);
  $("#emptyAdd").addEventListener("click", openAdd);
  $("#closeAdmin").addEventListener("click", closeAdd);

  async function compressImage(file, maxSide = 1600, quality = 0.84) {
    let src, w, h;
    try {
      src = await createImageBitmap(file, { imageOrientation: "from-image" });
      w = src.width; h = src.height;
    } catch {
      src = await new Promise((res, rej) => {
        const url = URL.createObjectURL(file), img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); res(img); };
        img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("decode")); };
        img.src = url;
      });
      w = src.naturalWidth; h = src.naturalHeight;
    }
    const scale = Math.min(1, maxSide / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    if (src.close) src.close();
    const blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob) throw new Error("encode");
    return blob;
  }

  async function handleFile(file) {
    errorBox.textContent = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { errorBox.textContent = "Pilih file gambar (JPG, PNG, atau WebP)."; return; }
    if (file.size > 25 * 1024 * 1024) { errorBox.textContent = "Ukuran foto maksimal 25 MB."; return; }
    const token = ++fileToken;
    pending = null;
    $("#photoInfo").textContent = "Memproses foto…";
    $("#submitBtn").disabled = true;
    try {
      const blob = await compressImage(file);
      if (token !== fileToken) return;
      pending = { blob };
      if (previewURL) URL.revokeObjectURL(previewURL);
      previewURL = URL.createObjectURL(blob);
      $("#dropPreview").src = previewURL; $("#dropPreview").hidden = false; $("#dropText").hidden = true;
      $("#photoInfo").textContent = `Foto siap: ${fmtBytes(file.size)} → ${fmtBytes(blob.size)} (lokasi GPS dan metadata dihapus).`;
    } catch {
      if (token !== fileToken) return;
      $("#photoInfo").textContent = "";
      errorBox.textContent = "Foto tidak dapat dibaca. Gunakan format JPG, PNG, atau WebP.";
    } finally { $("#submitBtn").disabled = false; }
  }
  photoInput.addEventListener("change", () => handleFile(photoInput.files[0]));
  ["dragenter", "dragover"].forEach(ev => dropzone.addEventListener(ev, e => { e.preventDefault(); dropzone.classList.add("drag"); }));
  ["dragleave", "drop"].forEach(ev => dropzone.addEventListener(ev, e => { e.preventDefault(); dropzone.classList.remove("drag"); }));
  dropzone.addEventListener("drop", e => handleFile(e.dataTransfer.files[0]));

  form.addEventListener("submit", async e => {
    e.preventDefault(); errorBox.textContent = "";
    if (!pending) { errorBox.textContent = "Pilih foto dokumentasi terlebih dahulu."; return; }
    const d = new FormData(form);
    const category = d.get("category");
    const rec = {
      id: uid(), title: String(d.get("title")).trim(),
      category: CATEGORIES.includes(category) ? category : CATEGORIES[0],
      date: d.get("date") || "", client: String(d.get("client")).trim(),
      description: String(d.get("description")).trim(),
      photo: pending.blob, createdAt: Date.now()
    };
    $("#submitBtn").disabled = true;
    try {
      await storage.put(rec);
      projects.unshift(hydrate(rec));
      activeFilter = "Semua"; $("#searchInput").value = "";
      $$(".filter").forEach(el => el.classList.toggle("active", el.dataset.filter === "Semua"));
      render(); closeAdd(); updateStatus(); requestPersistence().then(updateStatus);
      toast(memoryMode ? "Tersimpan sementara — akan hilang saat tab ditutup" : "Portofolio tersimpan di perangkat ini", { duration: memoryMode ? 6000 : 3500 });
      $("#portfolioGrid").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      errorBox.textContent = isQuota(err)
        ? "Penyimpanan perangkat penuh. Hapus beberapa portofolio atau kosongkan ruang penyimpanan."
        : "Gagal menyimpan. Coba lagi.";
    } finally { $("#submitBtn").disabled = false; }
  });

  /* ---------- Cadangan: unduh & pulihkan ---------- */
  $("#exportBtn").addEventListener("click", async () => {
    if (!projects.length) return toast("Belum ada portofolio untuk dicadangkan.");
    try {
      const items = [];
      for (const p of projects) items.push({ ...toRecord(p), photo: await blobToDataURL(p.photo) });
      const blob = new Blob([JSON.stringify({ app: "dwitama-portfolio", version: 2, exportedAt: new Date().toISOString(), projects: items })], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `dwitama-portofolio-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast("Cadangan diunduh. Simpan file ini di tempat aman.");
    } catch { toast("Gagal membuat cadangan."); }
  });
  $("#importBtn").addEventListener("click", () => $("#importFile").click());
  $("#importFile").addEventListener("change", async e => {
    const file = e.target.files[0]; e.target.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const list = Array.isArray(data) ? data : data.projects;
      if (!Array.isArray(list)) throw new Error("format");
      const have = new Set(projects.map(p => p.id));
      let added = 0, skipped = 0;
      for (const it of list) {
        if (!it || typeof it.photo !== "string" || !it.photo.startsWith("data:image/") || have.has(it.id)) { skipped++; continue; }
        const rec = {
          id: String(it.id || uid()),
          title: String(it.title || "Tanpa judul").slice(0, 70),
          category: CATEGORIES.includes(it.category) ? it.category : CATEGORIES[0],
          date: /^\d{4}-\d{2}-\d{2}$/.test(it.date || "") ? it.date : "",
          client: String(it.client || "").slice(0, 50),
          description: String(it.description || "").slice(0, 220),
          photo: dataURLToBlob(it.photo), createdAt: Number(it.createdAt) || Date.now()
        };
        await storage.put(rec); projects.push(hydrate(rec)); have.add(rec.id); added++;
      }
      projects.sort(byNewest); render(); updateStatus();
      toast(`${added} portofolio dipulihkan${skipped ? `, ${skipped} dilewati` : ""}.`);
    } catch (err) {
      toast(isQuota(err) ? "Penyimpanan perangkat penuh." : "File cadangan tidak valid.");
    }
  });

  /* ---------- Mode kelola ---------- */
  function setAdmin(on) {
    document.body.classList.toggle("is-admin", on);
    $("#adminToggle").textContent = on ? "Keluar mode kelola" : "Kelola galeri";
    try { localStorage.setItem(ADMIN_KEY, on ? "1" : "0"); } catch {}
    if (on) updateStatus();
  }
  $("#adminToggle").addEventListener("click", () => setAdmin(!document.body.classList.contains("is-admin")));

  /* ---------- Perencana WhatsApp ---------- */
  const pl = { service: $("#plService"), pax: $("#plPax"), dest: $("#plDest"), date: $("#plDate"), note: $("#plNote") };
  pl.date.min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  function updatePlanner() {
    const svc = SERVICES[pl.service.value];
    const c = CONTACTS[svc.line];
    const pax = Math.min(99, Math.max(1, parseInt(pl.pax.value, 10) || 1));
    const lines = [`Halo Dwitama Amanah Wisata, saya ingin berkonsultasi tentang ${svc.name.toLowerCase()}.`];
    if (pl.dest.value.trim()) lines.push(`Tujuan: ${pl.dest.value.trim()}`);
    if (pl.date.value) lines.push(`Tanggal berangkat: ${fmtLongDate(pl.date.value)}`);
    lines.push(`Jumlah orang: ${pax}`);
    if (pl.note.value.trim()) lines.push(`Catatan: ${pl.note.value.trim()}`);
    const text = lines.join("\n");
    const bubble = $("#plPreview");
    if (bubble.textContent !== text) { bubble.textContent = text; bubble.classList.add("flash"); setTimeout(() => bubble.classList.remove("flash"), 220); }
    $("#plSend").href = `https://wa.me/${c.num}?text=${encodeURIComponent(text)}`;
    $("#plSendTo").textContent = `Dikirim ke WhatsApp ${c.label} · ${c.show}`;
  }
  Object.values(pl).forEach(el => el.addEventListener("input", updatePlanner));
  $("#plMinus").addEventListener("click", () => { pl.pax.value = Math.max(1, (parseInt(pl.pax.value, 10) || 1) - 1); updatePlanner(); });
  $("#plPlus").addEventListener("click", () => { pl.pax.value = Math.min(99, (parseInt(pl.pax.value, 10) || 1) + 1); updatePlanner(); });
  $("#plannerForm").addEventListener("submit", e => e.preventDefault());
  $$(".service-ask").forEach(btn => btn.addEventListener("click", () => {
    pl.service.value = btn.dataset.service; updatePlanner();
    $("#kontak").scrollIntoView({ behavior: "smooth" });
    setTimeout(() => pl.dest.focus({ preventScroll: true }), 500);
  }));

  /* ---------- Navigasi, progres scroll, hero ---------- */
  const nav = $("#mainNav"), menuBtn = $("#menuToggle");
  menuBtn.addEventListener("click", () => { const o = nav.classList.toggle("open"); menuBtn.setAttribute("aria-expanded", String(o)); });
  $$("#mainNav a").forEach(a => a.addEventListener("click", () => { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }));

  const progress = $("#progress");
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - innerHeight;
      progress.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
      ticking = false;
    });
  }, { passive: true });

  if ("IntersectionObserver" in window) {
    const links = new Map($$("[data-nav]").map(a => [a.dataset.nav, a]));
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      links.forEach((a, id) => a.classList.toggle("active", id === en.target.id));
    }), { rootMargin: "-40% 0px -55% 0px" });
    ["beranda", "layanan", "portofolio", "tentang", "kontak"].forEach(id => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  const hero = $(".hero");
  if (matchMedia("(hover:hover) and (pointer:fine)").matches && !matchMedia("(prefers-reduced-motion:reduce)").matches) {
    hero.addEventListener("pointermove", e => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      hero.style.setProperty("--px", (x * 2 - 1).toFixed(3));
      hero.style.setProperty("--py", (y * 2 - 1).toFixed(3));
      hero.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
      hero.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
    });
    hero.addEventListener("pointerleave", () => ["--px", "--py", "--gx", "--gy"].forEach(v => hero.style.removeProperty(v)));
  }

  $("#year").textContent = new Date().getFullYear();

  /* ---------- Mulai ---------- */
  (async function init() {
    updatePlanner();
    try { await openDB(); } catch { memoryMode = true; }
    let migrated = 0;
    if (!memoryMode) { try { migrated = await migrateLegacy(); } catch {} }
    try {
      projects = (await storage.all()).filter(r => r && r.photo instanceof Blob).map(hydrate).sort(byNewest);
    } catch { memoryMode = true; projects = []; }
    let admin = false;
    try { admin = localStorage.getItem(ADMIN_KEY) === "1"; } catch {}
    setAdmin(admin);
    render(); updateStatus();
    if (migrated) toast(`${migrated} portofolio lama dipindahkan ke penyimpanan baru.`, { duration: 5000 });
    if (!memoryMode && projects.length) requestPersistence().then(updateStatus);
  })();
})();
