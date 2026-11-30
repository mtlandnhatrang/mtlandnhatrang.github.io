/* =====================================================================
   tin-dang.js – Đọc tin bất động sản từ Google Sheet "Tin đăng MT LAND"
   Dùng chung cho index.html, danh-sach.html, chi-tiet.html
   ---------------------------------------------------------------------
   • Sửa tin: mở Google Sheet, sửa dòng tương ứng → ~5 phút sau web cập nhật
     (thêm ?lam-moi=1 vào cuối link web để xem ngay bản mới nhất)
   • Ảnh tin: tải lên thư mục anh-tin/ trên GitHub, đặt tên MÃTIN-SỐ.jpg
     ví dụ MT031-1.jpg, MT031-2.jpg … rồi điền "Số ảnh" = 2 trong Sheet
   ===================================================================== */
(function () {
  const SHEET_ID = "1EQug5oPsKeRN2TkUGJVzzZSQBiSYKC2Hq-WN9yCZn4A";
  const SHEET_NAME = "Tin";
  const CSV_URL = "https://docs.google.com/spreadsheets/d/" + SHEET_ID +
                  "/gviz/tq?tqx=out:csv&sheet=" + encodeURIComponent(SHEET_NAME);
  const IMG_DIR = "anh-tin/";
  const EXTS = ["jpg", "jpeg", "JPG", "JPEG", "png", "webp"];
  const CACHE_KEY = "mtland_tin_v1";
  const TTL = 5 * 60 * 1000; // 5 phút

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    const rows = []; let row = [], f = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(f); rows.push(row); row = []; f = "";
      } else f += c;
    }
    if (f !== "" || row.length) { row.push(f); rows.push(row); }
    return rows;
  }

  /* ---------- Tiện ích ---------- */
  const key = s => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
                    .replace(/đ/g, "d").replace(/[^a-z0-9]/g, "");
  // Số kiểu Việt Nam: "1.200" = 1200 ; "3,2" = 3.2 ; "1.234,5" = 1234.5
  function num(s) {
    s = String(s == null ? "" : s).trim().replace(/\s/g, "");
    if (!s) return null;
    if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
    else if (s.includes(",")) s = s.replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const n = parseFloat(s.replace(/[^\d.\-]/g, ""));
    return isFinite(n) ? n : null;
  }
  const vn = (n, d = 1) => n.toLocaleString("vi-VN", { maximumFractionDigits: d });
  function parseDate(s) {
    s = (s || "").trim(); if (!s) return 0;
    let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]).getTime();
    const t = Date.parse(s); return isNaN(t) ? 0 : t;
  }
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shortArea = a => (a || "").replace(/^(TP\.|Thành phố|Huyện|Thị xã)\s*/i, "");

  /* ---------- Dòng Sheet → tin ---------- */
  function build(rows) {
    if (!rows.length) return [];
    const head = rows[0].map(key);
    const col = name => head.findIndex(h => h.startsWith(name));
    const C = {
      code: col("matin"), show: col("hientrenweb"), label: col("nhan"), t: col("tieude"),
      type: col("loaihinh"), area: col("huyen"), ward: col("phuong"), price: col("gia"),
      size: col("dientich"), ngang: col("ngang"), dai: col("dai"), huong: col("huong"),
      duong: col("duongvao"), loaidat: col("loaidat"), phaply: col("phaply"), pn: col("phongngu"),
      wc: col("wc"), tang: col("sotang"), diennuoc: col("diennuoc"), quyhoach: col("quyhoach"),
      desc: col("mota"), img: col("soanh"), date: col("ngaycapnhat"), video: col("linkvideo")
    };
    const g = (r, k) => (C[k] >= 0 && r[C[k]] != null ? String(r[C[k]]).trim() : "");
    const out = [];
    rows.slice(1).forEach((r, i) => {
      const code = g(r, "code").toUpperCase();
      const title = g(r, "t");
      if (!code || !title) return;                         // dòng trống
      if (key(g(r, "show")) === "khong") return;           // đang ẩn
      const v = num(g(r, "price")), s = num(g(r, "size"));
      const pn = num(g(r, "pn")), wc = num(g(r, "wc"));
      const ngang = num(g(r, "ngang")), dai = num(g(r, "dai"));
      const lab = key(g(r, "label"));
      const sold = lab === "daban", hot = lab === "hot";
      const type = g(r, "type"), area = g(r, "area"), ward = g(r, "ward");
      const phaply = g(r, "phaply"), huong = g(r, "huong"), loaidat = g(r, "loaidat");
      const garden = /vuon|nongnghiep/.test(key(type));
      let ppm = "";
      if (pn) ppm = pn + "PN" + (wc ? " · " + wc + "WC" : "");
      else if (v && s && !garden) ppm = vn(v * 1000 / s, v * 1000 / s < 10 ? 1 : 0) + " tr/m²";
      else if (garden && loaidat) ppm = loaidat.length > 24 ? loaidat.slice(0, 22) + "…" : loaidat;
      const date = parseDate(g(r, "date"));
      out.push({
        code, t: title, type, area, ward, v, s, sold, hot,
        p: v == null ? "Liên hệ" : (v < 1 ? vn(v * 1000, 0) + " triệu" : vn(v, 2) + " tỷ"),
        a: s ? vn(s, 1) + " m²" : "",
        ppm, huong, phaply, loaidat,
        legal: phaply || "",
        mt: ngang ? vn(ngang, 1) + " m" : "", dai: dai ? vn(dai, 1) + " m" : "",
        duong: g(r, "duong"), pn: pn || 0, wc: wc || 0, tang: g(r, "tang"),
        dienNuoc: g(r, "diennuoc"), quyhoach: g(r, "quyhoach"),
        desc: g(r, "desc").split(/\n+/).map(x => x.trim()).filter(Boolean),
        img: Math.max(0, Math.min(30, Math.round(num(g(r, "img")) || 0))),
        date, dateText: date ? new Date(date).toLocaleDateString("vi-VN") : "",
        video: g(r, "video"),
        loc: [ward, shortArea(area)].filter(Boolean).join(", "),
        dir: [huong, ngang ? "Ngang " + vn(ngang, 1) + "m" : g(r, "duong")].filter(Boolean).join(" · "),
        lb: [sold ? "sold" : hot ? "hot" : "new", phaply || "Pháp lý rõ"],
        order: i
      });
    });
    // Tin đã bán xuống cuối; còn lại: mới cập nhật trước, rồi theo thứ tự dòng
    out.sort((a, b) => (a.sold - b.sold) || (b.date - a.date) || (a.order - b.order));
    out.forEach((x, i) => x.order = i);
    return out;
  }

  /* ---------- Tải dữ liệu ---------- */
  async function load() {
    const fresh = /[?&]lam-moi=1/.test(location.search);
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(CACHE_KEY)); } catch (e) {}
    if (!fresh && cached && Date.now() - cached.t < TTL) return cached.items;
    try {
      const r = await fetch(CSV_URL + "&_=" + Math.floor(Date.now() / 60000), { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const text = await r.text();
      if (/^\s*</.test(text)) throw new Error("Sheet chưa chia sẻ công khai");
      const items = build(parseCSV(text));
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), items })); } catch (e) {}
      return items;
    } catch (e) {
      console.warn("Không đọc được Google Sheet:", e);
      return cached ? cached.items : null; // null = lỗi, trang tự hiện thông báo
    }
  }

  /* ---------- Ảnh ---------- */
  function candidates(code, n, w) {
    const raw = EXTS.map(e => IMG_DIR + code + "-" + n + "." + e);
    const isLocal = /^(localhost|127\.|\[::1\])/.test(location.hostname) || location.protocol === "file:";
    if (isLocal || !w) return raw;
    const prox = raw.map(p => "https://wsrv.nl/?url=" + encodeURIComponent(new URL(p, location.href).href) +
                              "&w=" + w + "&q=72&output=webp");
    return prox.concat(raw);
  }
  // Ảnh có sẵn đường dẫn dự phòng: lỗi đuôi .jpg thì thử .jpeg, .png, .webp…
  function img(code, n, w, alt, cls) {
    const list = candidates(code, n, w);
    return '<img class="' + (cls || "cover-img") + '" src="' + list[0] + '" data-c="' + esc(list.join("|")) +
           '" data-i="0" alt="' + esc(alt) + '" loading="lazy" decoding="async" onerror="TIN.next(this)">';
  }
  function next(el) {
    const list = (el.getAttribute("data-c") || "").split("|");
    const i = +el.getAttribute("data-i") + 1;
    if (i < list.length) { el.setAttribute("data-i", i); el.src = list[i]; }
    else { const p = el.parentElement; el.remove(); if (p) p.classList.remove("has-img"); }
  }
  // Ảnh đại diện cho thẻ tin (ảnh số 1) – trả về [lớp CSS, HTML]
  function cover(x, w) {
    return x.img > 0 ? img(x.code, 1, w || 800, x.t) : "";
  }

  window.TIN = { load, cover, img, next, esc, num, CSV_URL, SHEET_ID, _parse: parseCSV, _build: build, CACHE_KEY };
})();
