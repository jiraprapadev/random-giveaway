// overlay โมจิหิมะ: ตัวละครทั้งหมดวาดบน canvas ผืนเดียว (ลื่นกว่าการใช้ element ทีละตัวมาก)
const M = window.Monsters;
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- ตั้งค่า ----------
const WINNER_SHOW_MS = 25000; // การ์ดผู้ชนะค้างบนจอกี่มิลลิวินาที
const INTRO_SECONDS = 3; // นับถอยหลังก่อนเริ่มสุ่ม
const MAX_VISIBLE = 60; // ตัวละครบนจอสูงสุด ที่เหลือแสดงเป็น "+N"
const FIELD_TOP = 0.64,
  FIELD_BOTTOM = 0.96; // แถบที่ตัวละครเดิน (สัดส่วนความสูงจอ วัดที่เท้า)
const CHAR_SIZE = 0.1; // ขนาดตัวละคร (สัดส่วนของด้านที่สั้นกว่าของจอ)
const ELIMINATE_ON_GRAND = true; // รางวัลใหญ่ใช้โหมดคัดออก รางวัลอื่นใช้สปอตไลต์
const SPR = 192; // ความละเอียดสไปรต์ต่อเฟรม
const SPR_WIN = 384; // ความละเอียดตอนผู้ชนะขยายตัวใหญ่
const FEET = 128 / 148; // ตำแหน่งเท้าในภาพสไปรต์ (สัดส่วนจากด้านบน)

let state = null,
  seenDraw = null,
  playing = false,
  playToken = 0,
  hideTimer = null;
const chars = new Map(); // uniqueId -> ตัวละครบนจอ
let dying = []; // ตัวที่กำลังหายไป
let puffs = []; // ควันหิมะ
const assigned = new Map(),
  usedVariants = new Set();
let spot = null,
  dimAll = false,
  litChar = null,
  winChar = null;

// ---------- canvas ----------
const cvs = $("field"),
  g = cvs.getContext("2d");
let DPR = 1,
  W = innerWidth,
  H = innerHeight;
function resize() {
  DPR = Math.min(2, devicePixelRatio || 1);
  W = innerWidth;
  H = innerHeight;
  cvs.width = Math.round(W * DPR);
  cvs.height = Math.round(H * DPR);
  for (const c of chars.values()) c.tag = null;
}
addEventListener("resize", resize);
resize();
const vmin = () => Math.min(W, H) / 100;
const size = () => Math.min(W, H) * CHAR_SIZE;
const rand = (a, b) => a + Math.random() * (b - a);
const randX = () => rand(size() * 0.6, W - size() * 0.6);
const randY = () => rand(H * FIELD_TOP, H * FIELD_BOTTOM);
const easeOutBack = (t) =>
  1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
const easeInOut = (t) =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

// ---------- แจกแบบตัวละคร: คนเดิมได้แบบเดิม และพยายามไม่ให้ซ้ำกันในรอบเดียว ----------
const hashOf = (s) => {
  let h = 2166136261;
  for (const ch of String(s))
    h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
};
function variantFor(uniqueId) {
  if (assigned.has(uniqueId)) return assigned.get(uniqueId);
  let v = hashOf(uniqueId) % M.COUNT;
  if (usedVariants.size < M.COUNT)
    while (usedVariants.has(v)) v = (v + 1) % M.COUNT;
  assigned.set(uniqueId, v);
  usedVariants.add(v);
  return v;
}

// ---------- ตัวละคร ----------
function spawn(entry, animate) {
  const v = variantFor(entry.uniqueId);
  const c = {
    id: entry.uniqueId,
    ign: entry.ign,
    v,
    kind: M.variant(v).kind,
    x: randX(),
    y: randY(),
    tx: 0,
    ty: 0,
    speed: rand(0.045, 0.085),
    pause: rand(0, 1500),
    dir: Math.random() < 0.5 ? -1 : 1,
    mode: "idle",
    start: performance.now(),
    sheets: {},
    fixed: false,
    dropT0: animate && !reduce ? performance.now() : null,
    alpha: 1,
    dim: false,
    tag: null,
    win: null,
  };
  c.tx = c.x;
  c.ty = c.y;
  for (const m of ["idle", "walk"])
    M.sheetCanvas(v, m, SPR).then((cv) => {
      c.sheets[m] = cv;
    });
  chars.set(c.id, c);
  return c;
}
function setMode(c, mode) {
  if (c.mode === mode) return;
  c.mode = mode;
  c.start = performance.now();
  if (!c.sheets[mode])
    M.sheetCanvas(c.v, mode, SPR).then((cv) => {
      c.sheets[mode] = cv;
    });
}
function removeChar(c, poof) {
  if (chars.get(c.id) === c) chars.delete(c.id);
  if (reduce) return;
  c.dieT0 = performance.now();
  c.poof = poof;
  dying.push(c);
  if (poof) puffAt(c.x, c.y - size() * 0.35, 7);
}
function puffAt(x, y, n) {
  if (reduce) return;
  const t0 = performance.now();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    puffs.push({
      x,
      y,
      dx: Math.cos(a) * 4 * vmin(),
      dy: (Math.sin(a) * 2 - 1) * vmin(),
      t0,
    });
  }
}

// ป้ายชื่อ: วัดขนาดครั้งเดียวแล้วเก็บไว้
function tagOf(c, lit) {
  const fs = 1.75 * vmin();
  if (!c.tag || c.tag.fs !== fs || c.tag.ign !== c.ign) {
    g.font = `500 ${fs}px Mitr, "Noto Sans Thai", Tahoma, sans-serif`;
    let text = c.ign;
    const max = 16 * vmin();
    if (g.measureText(text).width > max) {
      while (text.length > 1 && g.measureText(text + "…").width > max)
        text = text.slice(0, -1);
      text += "…";
    }
    c.tag = {
      fs,
      ign: c.ign,
      text,
      w: g.measureText(text).width + 2 * vmin(),
      h: fs * 1.5,
    };
  }
  return c.tag;
}
function roundRect(x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawChar(c, now, opts = {}) {
  let x = c.x,
    y = c.y,
    sc = 1,
    alpha = c.alpha * (c.dim ? 0.35 : 1);
  if (c.dropT0) {
    const p = Math.min(1, (now - c.dropT0) / 700);
    y -= (1 - easeOutBack(p)) * H * 0.8;
    if (p >= 1) {
      c.dropT0 = null;
      puffAt(c.x, c.y, 6);
    }
  }
  if (c.win) {
    const p = easeInOut(Math.min(1, (now - c.win.t0) / 1000));
    x = c.win.fx + (c.win.tx - c.win.fx) * p;
    y = c.win.fy + (c.win.ty - c.win.fy) * p;
    sc = 1 + (c.win.scale - 1) * p;
  }
  if (c.dieT0) {
    const p = (now - c.dieT0) / (c.poof ? 450 : 400);
    if (c.poof) {
      sc *=
        p < 0.4
          ? 1 + (p / 0.4) * 0.25
          : Math.max(0.2, 1.25 - ((p - 0.4) / 0.6) * 1.05);
      alpha *= p < 0.4 ? 1 : Math.max(0, 1 - (p - 0.4) / 0.6);
    } else alpha *= Math.max(0, 1 - p);
  }
  const s = size() * sc;
  const useHi = !!(c.win && c.sheets.cheerHi && c.mode === "cheer");
  const sm = useHi ? "cheer" : c.sheets[c.mode] ? c.mode : "idle"; // ท่าของภาพที่มีอยู่จริง
  const sheet = useHi ? c.sheets.cheerHi : c.sheets[sm];
  if (sheet && alpha > 0) {
    const px = useHi ? SPR_WIN : SPR;
    const fr = Math.floor((now - c.start) / M.FRAME_MS[sm]) % M.FRAMES[sm];
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    if (c.dir < 0) g.scale(-1, 1);
    g.drawImage(sheet, fr * px, 0, px, px, -s / 2, -s * FEET, s, s);
    g.restore();
  }
  if (!c.win && alpha > 0) {
    const t = tagOf(c),
      top = y - s * (c.kind === "tree" ? 0.86 : 0.7) - t.h;
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = opts.lit ? "#FF6FA3" : "rgba(43,30,58,.72)";
    roundRect(x - t.w / 2, top, t.w, t.h, 0.8 * vmin());
    g.fill();
    g.fillStyle = "#fff";
    g.font = `500 ${t.fs}px Mitr, "Noto Sans Thai", Tahoma, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(t.text, x, top + t.h / 2 + t.fs * 0.05);
    g.restore();
  }
}

// ---------- ลูปเดียว: ขยับ + วาดทุกตัว ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(64, now - last);
  last = now;
  const k = Math.min(W, H) / 1080;
  if (!playing && !reduce) {
    for (const c of chars.values()) {
      if (c.fixed || c.dropT0) continue;
      if (c.pause > 0) {
        c.pause -= dt;
        if (c.pause <= 0) {
          c.tx = randX();
          c.ty = randY();
          setMode(c, "walk");
        }
        continue;
      }
      const dx = c.tx - c.x,
        dy = c.ty - c.y,
        dist = Math.hypot(dx, dy),
        step = c.speed * dt * k;
      if (dist <= step) {
        c.x = c.tx;
        c.y = c.ty;
        c.pause = rand(800, 3200);
        setMode(c, "idle");
      } else {
        c.x += (dx / dist) * step;
        c.y += (dy / dist) * step;
        if (Math.abs(dx) > 1) c.dir = dx > 0 ? 1 : -1;
      }
    }
  }
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.clearRect(0, 0, W, H);
  dying = dying.filter((c) => now - c.dieT0 < (c.poof ? 450 : 400));
  const list = [...chars.values(), ...dying].sort((a, b) => a.y - b.y);
  for (const c of list) if (c !== litChar && c !== winChar) drawChar(c, now);
  if (spot) {
    const r = size() * 0.95;
    const grad = g.createRadialGradient(
      spot.x,
      spot.y,
      r,
      spot.x,
      spot.y,
      r * 1.35,
    );
    grad.addColorStop(0, "rgba(16,12,32,0)");
    grad.addColorStop(1, "rgba(16,12,32,.62)");
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
  } else if (dimAll) {
    g.fillStyle = "rgba(16,12,32,.5)";
    g.fillRect(0, 0, W, H);
  }
  if (litChar) drawChar(litChar, now, { lit: true });
  if (winChar) drawChar(winChar, now);
  puffs = puffs.filter((p) => now - p.t0 < 550);
  for (const p of puffs) {
    const t = (now - p.t0) / 550;
    g.globalAlpha = 0.95 * (1 - t);
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(
      p.x + p.dx * t,
      p.y + p.dy * t,
      1.2 * vmin() * (0.6 + 0.7 * t),
      0,
      Math.PI * 2,
    );
    g.fill();
  }
  g.globalAlpha = 1;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
let preload = { done: 0, total: 1 };
M.preloadAll(SPR, (d, t) => {
  preload = { done: d, total: t };
  if (d === t || d % 8 === 0) state && renderStatus();
});
document.fonts &&
  document.fonts.ready.then(() => {
    for (const c of chars.values()) c.tag = null;
  });

// ---------- ซิงก์ตัวละครกับสถานะจากเซิร์ฟเวอร์ ----------
function pool(s) {
  const won = new Set(s.winners.map((w) => w.uniqueId));
  return s.entries.filter((e) => !won.has(e.uniqueId)); // ล่าสุดอยู่ก่อน
}
function syncField(animate) {
  const s = state;
  const active = s.phase === "open" || s.phase === "closed";
  const list = active ? pool(s) : [];
  [...list].reverse().forEach((e) => variantFor(e.uniqueId)); // แจกแบบตามลำดับการเข้าร่วม
  const show = list.slice(0, MAX_VISIBLE);
  const want = new Map(show.map((e) => [e.uniqueId, e]));
  for (const c of [...chars.values()])
    if (!want.has(c.id)) removeChar(c, false);
  for (const e of show) {
    const c = chars.get(e.uniqueId);
    if (!c) spawn(e, animate);
    else if (c.ign !== e.ign) c.ign = e.ign;
  }
  const hidden = list.length - show.length;
  $("more").hidden = hidden <= 0;
  $("more").textContent = `+${hidden} ตัว`;
}

function renderStatus() {
  const s = state;
  const active = s.phase === "open" || s.phase === "closed";
  $("status").classList.toggle("gone", !active || playing);
  if (!active || playing) return;
  if (s.phase === "open") {
    $("how").textContent = "พิมพ์ในแชทว่า";
    $("cmd").innerHTML = `<span class="kw">${esc(s.keyword)}</span> ชื่อในเกม`;
    $("timer").textContent = s.closesAt ? fmtLeft(s.closesAt) : "";
  } else {
    $("how").textContent = "ปิดรับชื่อแล้ว";
    $("cmd").textContent = "รอลุ้นกันนะ!";
    $("timer").textContent = "";
  }
  $("count").textContent = pool(s).length;
  $("proof").innerHTML =
    (s.commitHash
      ? `รหัสยืนยัน <code>${esc(s.commitHash.slice(0, 16))}</code>`
      : "") +
    (s.testMode ? ' <span class="test">โหมดทดสอบ</span>' : "") +
    (preload.done < preload.total
      ? ` เตรียมตัวละคร ${Math.floor((preload.done / preload.total) * 100)}%`
      : "");
}
function fmtLeft(iso) {
  const ms = new Date(iso) - Date.now();
  if (ms <= 0) return "กำลังปิดรับ";
  const sec = Math.ceil(ms / 1000);
  return `เหลือ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

function spotlight(c) {
  litChar = c || null;
  spot = c ? { x: c.x, y: c.y - size() * 0.45 } : null;
}

// ---------- คอนเฟตติ ----------
const COLORS = [
  "#FF6FA3",
  "#7EE0C3",
  "#8EC9FF",
  "#FFD66B",
  "#C9A7FF",
  "#FF9E7A",
];
const ccv = $("confetti"),
  cx = ccv.getContext("2d");
let parts = [],
  raf = null;
function confetti(grand) {
  if (reduce) return;
  const d = Math.min(2, devicePixelRatio || 1);
  ccv.width = innerWidth * d;
  ccv.height = innerHeight * d;
  const n = grand ? 220 : 120,
    ox = innerWidth / 2,
    oy = innerHeight * 0.32;
  const pal = grand
    ? ["#FFE08A", "#F3B33D", "#FFFFFF", "#FF6FA3", "#FFD66B"]
    : COLORS.concat("#FFFFFF");
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2,
      v = 6 + Math.random() * (grand ? 14 : 10);
    parts.push({
      x: ox,
      y: oy,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 6,
      s: 6 + Math.random() * 9,
      r: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.4,
      c: pal[i % pal.length],
      shape: i % 3,
      life: 0,
    });
  }
  if (!raf) raf = requestAnimationFrame(tickConfetti);
}
function tickConfetti() {
  const d = Math.min(2, devicePixelRatio || 1);
  cx.setTransform(d, 0, 0, d, 0, 0);
  cx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => p.life < 220 && p.y < innerHeight + 40);
  for (const p of parts) {
    p.life++;
    p.vy += 0.32;
    p.vx *= 0.985;
    p.x += p.vx;
    p.y += p.vy;
    p.r += p.vr;
    cx.save();
    cx.translate(p.x, p.y);
    cx.rotate(p.r);
    cx.fillStyle = p.c;
    cx.globalAlpha = Math.min(1, (220 - p.life) / 40);
    if (p.shape === 0) cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    else if (p.shape === 1) {
      cx.beginPath();
      cx.arc(0, 0, p.s / 3, 0, Math.PI * 2);
      cx.fill();
    } else {
      cx.beginPath();
      for (let k = 0; k < 5; k++) {
        const ang = (k * 4 * Math.PI) / 5;
        cx.lineTo((Math.cos(ang) * p.s) / 2, (Math.sin(ang) * p.s) / 2);
      }
      cx.fill();
    }
    cx.restore();
  }
  raf = parts.length
    ? requestAnimationFrame(tickConfetti)
    : (cx.clearRect(0, 0, innerWidth, innerHeight), null);
}

// ---------- ลำดับการจับรางวัล ----------
function bigText(text) {
  const b = $("big");
  b.hidden = false;
  b.textContent = text;
  b.classList.remove("pop");
  void b.offsetWidth;
  b.classList.add("pop");
}

async function playDraw(d) {
  const token = ++playToken;
  const alive = () => token === playToken;
  clearTimeout(hideTimer);
  playing = true;
  renderStatus();
  const prize = d.prize ?? d.round,
    grand = !!d.isGrand;
  $("reveal").classList.add("gone");
  $("reveal").classList.remove("show");
  parts = [];

  // เคลียร์ผู้ชนะรอบก่อนที่ยังค้างบนจอ และทุกคนที่ได้รางวัลไปแล้ว
  const won = new Set(
    state.winners
      .map((w) => w.uniqueId)
      .filter((id) => id !== d.winner.uniqueId),
  );
  if (winChar && winChar.id !== d.winner.uniqueId) {
    removeChar(winChar, false);
  }
  winChar = null;
  spotlight(null);
  dimAll = false;
  for (const c of [...chars.values()]) if (won.has(c.id)) removeChar(c, false);

  // ผู้ชนะต้องอยู่บนจอเสมอ ถ้าถูกซ่อนอยู่ใน "+N" ให้สลับเข้ามา
  let win = chars.get(d.winner.uniqueId);
  if (!win) {
    const others = [...chars.values()];
    if (others.length >= MAX_VISIBLE)
      removeChar(others[Math.floor(Math.random() * others.length)], false);
    win = spawn({ uniqueId: d.winner.uniqueId, ign: d.winner.ign }, false);
  }
  win.win = null;
  M.sheetCanvas(win.v, "cheer", SPR_WIN).then((cv) => {
    win.sheets.cheerHi = cv;
  }); // เตรียมภาพความละเอียดสูงไว้ล่วงหน้า
  for (const c of chars.values()) {
    c.fixed = true;
    c.dim = false;
    setMode(c, "idle");
  }

  $("bTag").textContent = grand ? "รางวัลใหญ่!" : `รางวัลที่ ${prize}`;
  $("bTag").className = "ptag" + (grand ? " gold" : "");
  $("bText").textContent = "กำลังจะเริ่มสุ่ม";
  $("banner").classList.remove("gone");
  dimAll = true;

  if (!reduce) {
    await wait(500);
    if (!alive()) return;
    for (let n = INTRO_SECONDS; n > 0; n--) {
      bigText(String(n));
      await wait(1000);
      if (!alive()) return;
    }
    $("big").hidden = true;
    const list = [...chars.values()];
    if (grand && ELIMINATE_ON_GRAND && list.length > 2)
      await eliminate(d, win, alive);
    else await sweep(win, list, alive);
    if (!alive()) return;
  }
  showWinner(d, win, prize, grand, alive);
}

// รางวัลทั่วไป: สปอตไลต์กระโดดไปมา ช้าลงเรื่อย ๆ แล้วหยุดที่ผู้ชนะ (เป็นแค่เอฟเฟกต์ ผลถูกเลือกที่เซิร์ฟเวอร์แล้ว)
async function sweep(win, list, alive) {
  $("bText").textContent = "กำลังสุ่ม...";
  const hops = list.length > 1 ? 26 : 1;
  let prev = null;
  for (let i = 0; i < hops; i++) {
    let c =
      i === hops - 1 ? win : list[Math.floor(Math.random() * list.length)];
    if (c === prev && list.length > 1 && i !== hops - 1)
      c = list[(list.indexOf(c) + 1) % list.length];
    prev = c;
    spotlight(c);
    const p = i / hops;
    await wait(70 + p * p * p * 650);
    if (!alive()) return;
  }
  await wait(500);
}

// รางวัลใหญ่: คัดออกทีละกลุ่มจนเหลือคนเดียว
async function eliminate(d, win, alive) {
  const hiddenCount = Math.max(0, d.poolSize - chars.size);
  if (hiddenCount > 0) {
    $("bText").textContent = `คัดออก ${hiddenCount} ตัวที่อยู่นอกจอ`;
    $("more").textContent = "+0 ตัว";
    await wait(1200);
    $("more").hidden = true;
  }
  dimAll = false;
  let others = [...chars.values()].filter((c) => c !== win);
  while (others.length) {
    const remain = others.length + 1;
    $("bText").textContent = `เหลือ ${remain} ตัว`;
    if (remain === 2) {
      // สองตัวสุดท้าย ลุ้นนานหน่อย
      for (let i = 0; i < 8; i++) {
        spotlight(i % 2 ? win : others[0]);
        await wait(260 + i * 40);
        if (!alive()) return;
      }
      spotlight(null);
    }
    const kk =
      remain > 14 ? Math.ceil(others.length * 0.4) : remain > 5 ? 2 : 1;
    const out = others.sort(() => Math.random() - 0.5).slice(0, kk);
    out.forEach((c, i) =>
      setTimeout(() => alive() && removeChar(c, true), i * 70),
    );
    others = others.filter((c) => !out.includes(c));
    await wait(remain > 14 ? 1100 : remain > 5 ? 1300 : 1700);
    if (!alive()) return;
  }
  $("bText").textContent = "เหลือตัวสุดท้าย!";
  spotlight(win);
  await wait(900);
}

function showWinner(d, win, prize, grand, alive) {
  for (const c of chars.values()) if (c !== win) c.dim = true;
  spotlight(null);
  dimAll = false;
  winChar = win;
  win.dir = 1;
  win.win = {
    fx: win.x,
    fy: win.y,
    tx: W / 2,
    ty: H * 0.9,
    scale: 2.6,
    t0: performance.now(),
  };
  setMode(win, "cheer");
  $("bText").textContent = "ยินดีด้วย!";
  $("cTag").textContent = grand ? "👑 รางวัลใหญ่" : `รางวัลที่ ${prize}`;
  $("cTag").className = "ptag" + (grand ? " gold" : "");
  $("card").classList.toggle("gold", grand);
  $("rays").style.display = grand ? "" : "none";
  $("cLabel").textContent = grand ? "ผู้ได้รับรางวัลใหญ่" : "ผู้ได้รับรางวัล";
  $("cWho").textContent = `@${d.winner.uniqueId}`;
  $("cPool").textContent =
    `จากผู้เข้าร่วม ${d.poolSize} คน` +
    (d.total ? ` (จับครั้งที่ ${d.round} จาก ${d.total})` : "");
  $("reveal").classList.remove("gone");
  $("reveal").classList.add("show");
  fit($("cName"), d.winner.ign, 8.4, 3.4);
  confetti(grand);
  if (grand) setTimeout(() => alive() && confetti(true), 700);
  hideTimer = setTimeout(() => {
    if (alive()) finishDraw();
  }, WINNER_SHOW_MS);
}

function finishDraw() {
  $("reveal").classList.add("gone");
  $("reveal").classList.remove("show");
  $("banner").classList.add("gone");
  $("big").hidden = true;
  if (winChar) {
    const w = winChar;
    winChar = null;
    w.x = w.win.tx;
    w.y = w.win.ty;
    w.win = null;
    removeChar(w, true);
  }
  spotlight(null);
  dimAll = false;
  for (const c of chars.values()) {
    c.fixed = false;
    c.dim = false;
    c.pause = rand(200, 1500);
  }
  playing = false;
  syncField(true); // ตัวที่ถูกคัดออกตอนรางวัลใหญ่ แต่ยังไม่ได้รางวัล จะหล่นกลับมา
  renderStatus();
}

function fit(el, text, max, min) {
  el.textContent = text;
  let s = max;
  el.style.fontSize = s + "vmin";
  while (el.scrollWidth > el.clientWidth && s > min) {
    s -= 0.2;
    el.style.fontSize = s + "vmin";
  }
}

// ---------- รับสถานะ ----------
function onState(s) {
  const firstLoad = !state;
  state = s;
  if (s.phase === "idle") {
    playToken++;
    playing = false;
    clearTimeout(hideTimer);
    ["reveal", "banner"].forEach((id) => $(id).classList.add("gone"));
    $("big").hidden = true;
    spotlight(null);
    dimAll = false;
    winChar = null;
    chars.clear();
    dying = [];
    assigned.clear();
    usedVariants.clear();
    seenDraw = null;
  }
  if (s.lastDraw && s.lastDraw.id !== seenDraw) {
    seenDraw = s.lastDraw.id;
    if (!firstLoad) {
      playDraw(s.lastDraw);
      return;
    } // เปิดหน้าใหม่ ไม่เล่นรอบเก่าซ้ำ
  }
  if (!playing) syncField(!firstLoad);
  renderStatus();
}

const ev = new EventSource("/events");
ev.onmessage = (m) => onState(JSON.parse(m.data));
setInterval(
  () =>
    state &&
    state.phase === "open" &&
    state.closesAt &&
    !playing &&
    ($("timer").textContent = fmtLeft(state.closesAt)),
  500,
);
