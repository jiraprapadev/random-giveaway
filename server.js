import http from "node:http";
import crypto from "node:crypto";
import path from "node:path";
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  TikTokLiveConnection,
  WebcastEvent,
  ControlEvent,
} from "tiktok-live-connector";
import { sha256, canonicalList, listText, pickIndex } from "./draw.js";

const PORT = Number(process.env.PORT) || 3000;
const HOST = "127.0.0.1"; // เปิดเฉพาะในเครื่องตัวเอง
const DIR = path.dirname(fileURLToPath(import.meta.url));
const MAX_IGN = 32;
const PLACEHOLDERS = new Set([
  "ign",
  "ชื่อในเกม",
  "ชื่อ",
  "name",
  "ingame",
  "in game name",
  "ชื่อเกม",
]);

// ---------- สถานะ ----------
const S = {
  live: { username: "", status: "offline", error: "" }, // offline | connecting | online
  phase: "idle", // idle -> open -> closed -> revealed
  keyword: "!join",
  openedAt: null,
  closesAt: null,
  closedAt: null,
  seed: null,
  commitHash: null,
  listHash: null,
  entries: new Map(), // uniqueId -> { uniqueId, nickname, ign, at }
  ignOwner: new Map(), // ign (normalized) -> uniqueId
  frozen: [], // รายชื่อที่เรียงแล้วตอนปิดรับ
  winners: [],
  removed: [],
  log: [],
  testMode: false,
  proofFile: null,
  // total = จำนวนรางวัลทั้งหมด (null = ไม่จำกัด), order 'desc' = จับรางวัลเล็กก่อน นับถอยลงไปหารางวัลที่ 1
  prizes: { total: null, order: "desc" },
  lastDraw: null, // ข้อมูลให้ overlay เล่นแอนิเมชัน
};
let conn = null;
let closeTimer = null;

const normIgn = (s) => s.normalize("NFKC").toLowerCase();
const now = () => new Date().toISOString();

function addLog(type, text) {
  S.log.unshift({ at: now(), type, text });
  S.log.length = Math.min(S.log.length, 80);
}

// "!join Ruby_01", "!JOIN (Ruby_01)", "!join   ruby 01" ใช้ได้, "!joinRuby" ใช้ไม่ได้
function parseJoin(comment) {
  const t = String(comment || "").trim();
  const kw = S.keyword.toLowerCase();
  if (!t.toLowerCase().startsWith(kw)) return null;
  const rest = t.slice(kw.length);
  if (rest && !/^\s/.test(rest)) return null;
  const ign = rest
    .trim()
    .replace(/^[(\[<{]\s*/, "")
    .replace(/\s*[)\]>}]$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!ign) return { error: "ไม่ได้ใส่ชื่อในเกม" };
  if ([...ign].length > MAX_IGN)
    return { error: `ชื่อยาวเกิน ${MAX_IGN} ตัวอักษร` };
  if (PLACEHOLDERS.has(normIgn(ign)))
    return { error: `พิมพ์ "${ign}" ตามตัวอย่าง ไม่ใช่ชื่อในเกมจริง` };
  return { ign };
}

// แชทล่าสุดทุกข้อความ ใช้ตรวจว่าแชทเข้ามาถึงเครื่องจริงไหม
const chatFeed = [];
let chatCount = 0,
  lastChatAt = null;
function noteChat(user, comment, result) {
  chatCount++;
  lastChatAt = now();
  chatFeed.unshift({
    at: lastChatAt,
    uniqueId: user.uniqueId,
    comment: String(comment ?? "").slice(0, 120),
    result,
  });
  chatFeed.length = Math.min(chatFeed.length, 30);
}

// ข้อความที่มีคำสั่งอยู่แต่พิมพ์ผิดรูปแบบ เช่น "!joinName", "! join Name", "อยากได้ !join Name"
function nearMiss(comment) {
  const t = String(comment || "")
    .toLowerCase()
    .replace(/\s+/g, "");
  const kw = S.keyword.toLowerCase().replace(/\s+/g, "");
  return t.includes(kw) || t.includes(kw.replace(/^!/, "") + "");
}

function handleChat(user, comment) {
  const result = judgeChat(user, comment);
  noteChat(user, comment, result);
  broadcast();
}

// ตัดสินข้อความหนึ่งข้อความ แล้วคืนป้ายผลลัพธ์สำหรับกล่อง "แชทที่เข้ามา"
// ok: true = นับ/อัปเดตสิทธิ์ (สีเขียว), false = ไม่นับ (สีส้ม), ไม่มีป้าย = แชทธรรมดา
function judgeChat(user, comment) {
  const parsed = parseJoin(comment);
  const uniqueId = user.uniqueId;
  if (!parsed) {
    if (S.phase === "open" && nearMiss(comment)) {
      return {
        ok: false,
        text: `ไม่นับ: ต้องขึ้นต้นด้วย ${S.keyword} แล้วเว้นวรรค 1 ครั้ง`,
      };
    }
    return null;
  }
  if (S.phase !== "open") {
    addLog("reject", `@${uniqueId} พิมพ์ ${S.keyword} แต่ยังไม่ได้เปิดรับชื่อ`);
    return {
      ok: false,
      text:
        S.phase === "idle" || S.phase === "revealed"
          ? 'ไม่นับ: ยังไม่ได้กด "เปิดรับชื่อ"'
          : "ไม่นับ: ปิดรับชื่อแล้ว",
    };
  }
  if (parsed.error) {
    addLog("reject", `@${uniqueId}: ${parsed.error}`);
    return { ok: false, text: `ไม่นับ: ${parsed.error}` };
  }
  const key = normIgn(parsed.ign);
  const owner = S.ignOwner.get(key);
  if (owner && owner !== uniqueId) {
    addLog("reject", `@${uniqueId}: ชื่อ "${parsed.ign}" มี @${owner} ใช้แล้ว`);
    return { ok: false, text: `ไม่นับ: ชื่อนี้ @${owner} ใช้แล้ว` };
  }
  const prev = S.entries.get(uniqueId);
  if (prev) {
    if (normIgn(prev.ign) === key)
      return { ok: null, text: "ซ้ำ: เข้าร่วมแล้ว ไม่เพิ่มสิทธิ์" }; // 1 บัญชี = 1 สิทธิ์
    S.ignOwner.delete(normIgn(prev.ign));
    const old = prev.ign;
    prev.ign = parsed.ign;
    S.ignOwner.set(key, uniqueId);
    addLog("update", `@${uniqueId} เปลี่ยนชื่อเป็น ${parsed.ign}`);
    return { ok: true, text: `เปลี่ยนชื่อจาก ${old}` };
  }
  S.entries.set(uniqueId, {
    uniqueId,
    nickname: user.nickname || uniqueId,
    ign: parsed.ign,
    at: now(),
  });
  S.ignOwner.set(key, uniqueId);
  addLog("join", `@${uniqueId} เข้าร่วมด้วยชื่อ ${parsed.ign}`);
  return { ok: true, text: `เข้าร่วมแล้ว: ${parsed.ign}` };
}

// ---------- ขั้นตอนการสุ่ม ----------
function openEntries({ keyword, minutes }) {
  if (S.phase === "open" || S.phase === "closed")
    throw new Error("มีรอบที่ยังไม่จบอยู่");
  const kw = String(keyword || "!join").trim();
  if (!kw || /\s/.test(kw)) throw new Error("คำสั่งต้องเป็นคำเดียว เช่น !join");
  Object.assign(S, {
    phase: "open",
    keyword: kw,
    openedAt: now(),
    closedAt: null,
    seed: crypto.randomBytes(32).toString("hex"),
    listHash: null,
    frozen: [],
    winners: [],
    removed: [],
    log: [],
    testMode: false,
    proofFile: null,
    lastDraw: null,
    entries: new Map(),
    ignOwner: new Map(),
  });
  S.commitHash = sha256(S.seed); // ประกาศ hash ก่อนมีใครเข้าร่วม ห้ามเปลี่ยน seed ทีหลัง
  clearTimeout(closeTimer);
  const m = Number(minutes);
  S.closesAt = m > 0 ? new Date(Date.now() + m * 60000).toISOString() : null;
  if (S.closesAt)
    closeTimer = setTimeout(() => {
      try {
        closeEntries(true);
        broadcast();
      } catch {}
    }, m * 60000);
  addLog("info", `เปิดรับชื่อ คำสั่ง ${kw}`);
}

function closeEntries(auto = false) {
  if (S.phase !== "open") throw new Error("ยังไม่ได้เปิดรับชื่อ");
  if (!auto && S.entries.size === 0)
    throw new Error(
      'ยังไม่มีใครเข้าร่วม รอต่อได้เลย หรือกด "เริ่มรอบใหม่" เพื่อยกเลิกรอบนี้',
    );
  clearTimeout(closeTimer);
  S.phase = "closed";
  S.closedAt = now();
  S.closesAt = null;
  S.frozen = canonicalList([...S.entries.values()]);
  S.listHash = sha256(listText(S.frozen));
  addLog("info", `ปิดรับชื่อ ผู้เข้าร่วม ${S.frozen.length} คน`);
}

// รอบที่ r (1, 2, 3...) แปลงเป็นเลขรางวัลที่จะประกาศ
function prizeFor(round) {
  const { total, order } = S.prizes;
  return total && order === "desc" ? total - round + 1 : round;
}

function setPrizes({ total, order }) {
  if (S.winners.length)
    throw new Error("เริ่มจับรางวัลไปแล้ว เปลี่ยนจำนวนรางวัลไม่ได้");
  const t = total === "" || total == null ? null : Math.floor(Number(total));
  if (t !== null && !(t >= 1 && t <= 500))
    throw new Error("จำนวนรางวัลต้องอยู่ระหว่าง 1 ถึง 500");
  S.prizes = { total: t, order: order === "asc" ? "asc" : "desc" };
}

function drawNext() {
  if (S.phase !== "closed") throw new Error("ต้องปิดรับชื่อก่อนจับรางวัล");
  const { total } = S.prizes;
  if (total && S.winners.length >= total)
    throw new Error(`จับครบ ${total} รางวัลแล้ว`);
  if (total && !S.winners.length && S.frozen.length < total) {
    throw new Error(
      `มีผู้เข้าร่วม ${S.frozen.length} คน น้อยกว่าจำนวนรางวัล ${total} รางวัล ให้ลดจำนวนรางวัลเหลือไม่เกิน ${S.frozen.length} ก่อน`,
    );
  }
  // คนที่ได้รางวัลแล้วถูกนำออกจากโถอัตโนมัติ ไม่ต้องลบเอง
  const taken = new Set(S.winners.map((w) => w.uniqueId));
  const pool = S.frozen.filter((e) => !taken.has(e.uniqueId));
  if (!pool.length) throw new Error("ไม่มีรายชื่อเหลือในโถแล้ว");
  const round = S.winners.length + 1;
  const prize = prizeFor(round);
  const pick = pool[pickIndex(S.seed, S.listHash, round, pool.length)];
  const entry = S.entries.get(pick.uniqueId);
  const winner = {
    round,
    prize,
    uniqueId: pick.uniqueId,
    ign: pick.ign,
    nickname: entry?.nickname || pick.uniqueId,
    at: now(),
  };
  S.winners.push(winner);
  // รายชื่อที่หมุนผ่านบนจอเป็นแค่เอฟเฟกต์ ผลถูกตัดสินไปแล้วข้างบน
  const reel = pool
    .map((e) => e.ign)
    .sort(() => Math.random() - 0.5)
    .slice(0, 40);
  const isLast = !!total && round === total;
  S.lastDraw = {
    id: crypto.randomUUID(),
    round,
    prize,
    total,
    isLast,
    isGrand: prize === 1 && !!total,
    winner,
    reel,
    poolSize: pool.length,
  };
  addLog("win", `รางวัลที่ ${prize}: ${winner.ign} (@${winner.uniqueId})`);
}

async function reveal() {
  if (S.phase !== "closed") throw new Error("ต้องปิดรับชื่อก่อน");
  S.phase = "revealed";
  const proof = {
    tool: "tiktok-join-giveaway 1.0",
    live: S.live.username,
    keyword: S.keyword,
    openedAt: S.openedAt,
    closedAt: S.closedAt,
    revealedAt: now(),
    commitHash: S.commitHash,
    seed: S.seed,
    listHash: S.listHash,
    prizes: S.prizes,
    entries: S.frozen,
    winners: S.winners.map(({ round, prize, uniqueId, ign }) => ({
      round,
      prize,
      uniqueId,
      ign,
    })),
    removed: S.removed,
    testMode: S.testMode,
    algorithm:
      "เรียงรายชื่อตาม uniqueId -> listHash = SHA256(uniqueId\\tign ต่อบรรทัด) -> รางวัลที่ r: HMAC-SHA256(seed, listHash:r:counter) 48 บิตแรก + rejection sampling",
  };
  await mkdir(path.join(DIR, "results"), { recursive: true });
  const name = `giveaway-${S.closedAt.replace(/[:.]/g, "-")}.json`;
  await writeFile(
    path.join(DIR, "results", name),
    JSON.stringify(proof, null, 2),
  );
  S.proofFile = `results/${name}`;
  addLog("info", `เปิดเผย seed แล้ว บันทึกไฟล์ ${S.proofFile}`);
}

async function saveCancelled() {
  const record = {
    tool: "tiktok-join-giveaway 1.0",
    status: "cancelled",
    live: S.live.username,
    keyword: S.keyword,
    openedAt: S.openedAt,
    closedAt: S.closedAt,
    cancelledAt: now(),
    commitHash: S.commitHash,
    seed: S.seed,
    entries: canonicalList([...S.entries.values()]),
    removed: S.removed,
    testMode: S.testMode,
  };
  await mkdir(path.join(DIR, "results"), { recursive: true });
  const name = `cancelled-${record.cancelledAt.replace(/[:.]/g, "-")}.json`;
  await writeFile(
    path.join(DIR, "results", name),
    JSON.stringify(record, null, 2),
  );
  console.log(`ยกเลิกรอบ บันทึกไว้ที่ results/${name}`);
}

function removeEntry({ uniqueId, reason }) {
  if (S.phase !== "open") throw new Error("นำออกได้เฉพาะตอนเปิดรับชื่อ");
  const e = S.entries.get(uniqueId);
  if (!e) throw new Error("ไม่พบรายชื่อนี้");
  S.entries.delete(uniqueId);
  S.ignOwner.delete(normIgn(e.ign));
  S.removed.push({
    uniqueId,
    ign: e.ign,
    reason: String(reason || "").slice(0, 100),
    at: now(),
  });
  addLog("remove", `นำ @${uniqueId} ออก${reason ? `: ${reason}` : ""}`);
}

function testAdd({ uniqueId, ign }) {
  if (S.live.status === "online")
    throw new Error("ปิดการเพิ่มชื่อทดสอบระหว่างต่อ LIVE จริง");
  if (S.phase !== "open") throw new Error("เปิดรับชื่อก่อน");
  const id =
    String(uniqueId || "")
      .trim()
      .replace(/^@/, "") || `test_${S.entries.size + 1}`;
  S.testMode = true;
  handleChat({ uniqueId: id, nickname: id }, `${S.keyword} ${ign || id}`);
}

// จำลองข้อความแชทดิบ เหมือนผู้ชมพิมพ์เองทุกตัวอักษร
function testChat({ uniqueId, nickname, comment }) {
  if (S.live.status === "online")
    throw new Error("ปิดการจำลองแชทระหว่างต่อ LIVE จริง");
  const id = String(uniqueId || "")
    .trim()
    .replace(/^@/, "");
  if (!id) throw new Error("ต้องมีชื่อบัญชี");
  if (S.phase === "open") S.testMode = true;
  handleChat({ uniqueId: id, nickname: nickname || id }, String(comment ?? ""));
}

// ---------- TikTok LIVE ----------
// รับได้ทั้ง "name", "@name", "https://www.tiktok.com/@name" และ "https://www.tiktok.com/@name/live?..."
function cleanUsername(input) {
  const t = String(input || "").trim();
  const m = t.match(/tiktok\.com\/@([^/?#\s]+)/i);
  return (m ? m[1] : t).replace(/^@/, "").trim();
}

async function connectLive(username) {
  const u = cleanUsername(username);
  if (!u) throw new Error("ใส่ชื่อผู้ใช้ TikTok ก่อน");
  if (conn) {
    try {
      conn.disconnect();
    } catch {}
  }
  S.live = { username: u, status: "connecting", error: "" };
  broadcast();
  // processInitialData: false ไม่นับแชทเก่าที่เกิดก่อนเชื่อมต่อ
  conn = new TikTokLiveConnection(u, { processInitialData: false });
  conn.on(WebcastEvent.CHAT, (d) => {
    if (!d?.user?.uniqueId) return;
    if (process.env.DEBUG_CHAT)
      console.log(`[แชท] @${d.user.uniqueId}: ${d.comment}`);
    handleChat(d.user, d.comment);
  });
  conn.on(ControlEvent.DISCONNECTED, () => {
    S.live.status = "offline";
    addLog("info", "หลุดจาก LIVE");
    broadcast();
  });
  conn.on(WebcastEvent.STREAM_END, () => {
    S.live.status = "offline";
    addLog("info", "LIVE จบแล้ว");
    broadcast();
  });
  try {
    await conn.connect();
    S.live.status = "online";
    S.live.connectedAt = now();
    addLog("info", `เชื่อมต่อ LIVE ของ @${u} แล้ว`);
    console.log(`เชื่อมต่อ LIVE ของ @${u} แล้ว รอแชท...`);
  } catch (err) {
    S.live.status = "offline";
    S.live.error =
      err?.constructor?.name === "UserOfflineError"
        ? `@${u} ยังไม่ได้ LIVE`
        : `เชื่อมต่อไม่สำเร็จ: ${err?.message || err}`;
    conn = null;
  }
}

// ---------- ส่งสถานะให้หน้าเว็บ ----------
const clients = new Set();
let pending = null;
function snapshot() {
  const entries = [...S.entries.values()].sort((a, b) =>
    a.at < b.at ? 1 : -1,
  );
  return {
    live: S.live,
    phase: S.phase,
    keyword: S.keyword,
    chat: { count: chatCount, lastAt: lastChatAt, feed: chatFeed },
    openedAt: S.openedAt,
    closesAt: S.closesAt,
    closedAt: S.closedAt,
    commitHash: S.commitHash,
    listHash: S.listHash,
    seed: S.phase === "revealed" ? S.seed : null,
    count: S.phase === "open" ? entries.length : S.frozen.length,
    entries,
    winners: S.winners,
    removed: S.removed,
    log: S.log,
    testMode: S.testMode,
    proofFile: S.proofFile,
    lastDraw: S.lastDraw,
    prizes: S.prizes,
    nextPrize:
      S.prizes.total && S.winners.length >= S.prizes.total
        ? null
        : prizeFor(S.winners.length + 1),
    remaining:
      S.phase === "closed" || S.phase === "revealed"
        ? S.frozen.length - S.winners.length
        : null,
  };
}
function broadcast() {
  if (pending) return;
  pending = setTimeout(() => {
    pending = null;
    const msg = `data: ${JSON.stringify(snapshot())}\n\n`;
    for (const res of clients) res.write(msg);
  }, 120);
}

// ---------- HTTP ----------
const ACTIONS = {
  "/api/connect": (b) => connectLive(b.username),
  "/api/disconnect": () => {
    if (conn) conn.disconnect();
    conn = null;
    S.live.status = "offline";
  },
  "/api/open": openEntries,
  "/api/close": () => closeEntries(false),
  "/api/draw": drawNext,
  "/api/prizes": setPrizes,
  "/api/reveal": reveal,
  "/api/remove": removeEntry,
  "/api/test-add": testAdd,
  "/api/test-chat": testChat,
  "/api/reset": async () => {
    if (S.phase === "closed" && S.winners.length)
      throw new Error(
        "จับรางวัลไปแล้ว กดเปิดเผยผลก่อน เพื่อเก็บหลักฐานของรอบนี้",
      );
    // ยกเลิกรอบที่มีผู้เข้าร่วมแต่ยังไม่ได้จับ: บันทึกไว้เป็นหลักฐานว่ารอบนี้ถูกยกเลิก
    if ((S.phase === "open" || S.phase === "closed") && S.entries.size)
      await saveCancelled();
    clearTimeout(closeTimer);
    Object.assign(S, {
      phase: "idle",
      entries: new Map(),
      ignOwner: new Map(),
      frozen: [],
      winners: [],
      removed: [],
      log: [],
      lastDraw: null,
      commitHash: null,
      listHash: null,
      seed: null,
      closesAt: null,
      proofFile: null,
    });
  },
};
const PAGES = {
  "/": "panel.html",
  "/overlay": "overlay.html", // overlay ตู้กาชา
  "/overlay-monsters": "overlay-monsters.html", // overlay โมจิหิมะ
  "/monsters": "monsters.html", // แกลเลอรีดูตัวละครทั้งหมด
  "/monsters.js": "monsters.js",
  "/overlay-monsters.js": "overlay-monsters.js",
};
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === "/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }
  if (req.method === "POST" && ACTIONS[url.pathname]) {
    // header นี้บังคับให้เว็บอื่นยิงคำสั่งเข้ามาไม่ได้ (เบราว์เซอร์จะติด CORS preflight)
    if (req.headers["x-giveaway"] !== "1") {
      res.writeHead(403);
      return res.end();
    }
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 10000) break;
    }
    try {
      await ACTIONS[url.pathname](body ? JSON.parse(body) : {});
      broadcast();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end('{"ok":true}');
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }
  const page = PAGES[url.pathname];
  if (page) {
    try {
      const body = await readFile(path.join(DIR, "public", page));
      res.writeHead(200, {
        "Content-Type": TYPES[path.extname(page)] || "application/octet-stream",
      });
      return res.end(body);
    } catch {
      // ไฟล์หาย: แจ้งในหน้าเว็บและในหน้าต่าง terminal แทนที่จะให้เซิร์ฟเวอร์ล่ม
      console.error(
        `ไม่พบไฟล์ public/${page} ให้วางไฟล์นี้ไว้ในโฟลเดอร์ public`,
      );
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end(
        `ไม่พบไฟล์ public/${page}\nให้วางไฟล์นี้ไว้ในโฟลเดอร์ public แล้วรีเฟรชหน้านี้`,
      );
    }
  }
  res.writeHead(404);
  res.end();
});

// กันเซิร์ฟเวอร์ล่มจาก error ที่ไม่ได้คาดไว้ระหว่าง LIVE
process.on("uncaughtException", (err) =>
  console.error("เกิดข้อผิดพลาด (เซิร์ฟเวอร์ยังทำงานต่อ):", err.message),
);
process.on("unhandledRejection", (err) =>
  console.error(
    "เกิดข้อผิดพลาด (เซิร์ฟเวอร์ยังทำงานต่อ):",
    err?.message || err,
  ),
);

setInterval(() => {
  for (const res of clients) res.write(": ping\n\n");
}, 20000);
// ตรวจว่าไฟล์หน้าเว็บครบตั้งแต่ตอนเริ่ม
const missing = [];
for (const f of new Set(Object.values(PAGES))) {
  try {
    await access(path.join(DIR, "public", f));
  } catch {
    missing.push(f);
  }
}
if (missing.length) {
  console.warn("\n⚠ ไฟล์ในโฟลเดอร์ public ไม่ครบ:");
  missing.forEach((f) => console.warn(`   - public/${f}`));
  console.warn("  หน้าที่ใช้ไฟล์เหล่านี้จะเปิดไม่ได้ จนกว่าจะวางไฟล์ให้ครบ\n");
}

server.listen(PORT, HOST, () => {
  console.log(`แผงควบคุม: http://localhost:${PORT}`);
  console.log(`Overlay ตู้กาชา: http://localhost:${PORT}/overlay`);
  console.log(`Overlay โมจิหิมะ: http://localhost:${PORT}/overlay-monsters`);
  console.log(`แกลเลอรีตัวละคร: http://localhost:${PORT}/monsters`);
});
