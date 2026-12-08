// จำลองแชท LIVE: รัน npm start ไว้ก่อน แล้วรัน node simulate.js
// ส่งข้อความดิบหลายรูปแบบเข้าระบบ แล้วดูผลที่แผงควบคุมและ overlay
// ปรับความเร็วได้: node simulate.js 300   (หน่วงข้อความละ 300 มิลลิวินาที ใช้ได้ทั้ง Windows และ Mac)
import { pathToFileURL } from "node:url";
const BASE = process.env.BASE || `http://localhost:${process.env.PORT || 3000}`;
const DELAY = Number(process.argv[2]) || Number(process.env.DELAY_MS) || 700;
const post = async (path, body = {}) => {
  const r = await fetch(BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Giveaway": "1" },
    body: JSON.stringify(body),
  });
  return r.json();
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const SCRIPT = [
  ["ploy_gaming", "!join PloyZa", "พิมพ์ถูกปกติ"],
  ["kaito.th", "!JOIN (KaitoX)", "ตัวใหญ่ + ใส่วงเล็บ"],
  ["mintty88", "!join", "ลืมใส่ชื่อ"],
  ["bambam_", "!joinBamBam", "ไม่เว้นวรรค"],
  ["bambam_", "!join BamBam", "พิมพ์ใหม่ให้ถูก"],
  ["newbie01", "!join (IGN)", "ก๊อปตัวอย่างไปทั้งดุ้น"],
  ["ploy_gaming", "!join PloyZa", "พิมพ์ซ้ำชื่อเดิม"],
  ["ploy_gaming", "!join PloyZa_TH", "เปลี่ยนชื่อกลางทาง"],
  ["kaito_clone", "!join kaitox", "บัญชีอื่นใช้ชื่อเดียวกับ KaitoX"],
  ["tony.st", "อยากได้ครับ !join TonyTH", "มีข้อความนำหน้า"],
  ["mamuang.w", "!join มะม่วงหวาน", "ชื่อภาษาไทย"],
  ["sky_r", "!join    Sky   Rider   99", "เว้นวรรคเยอะ"],
  [
    "longname",
    "!join " + "DragonSlayerSupremeMaster_Official_2026",
    "ชื่อยาวเกิน 32 ตัว",
  ],
  ["ruby_x", "! join Ruby", "เว้นวรรคหลัง !"],
  ["spam_king", "!join SpamKing", "สแปม 1"],
  ["spam_king", "!join SpamKing", "สแปม 2"],
  ["spam_king", "!join SpamKing", "สแปม 3"],
  ["fire.boy", "!join 🔥FireBoy🔥", "มีอีโมจิ"],
  ["chat_only", "ไลฟ์สนุกมากครับ", "แชทธรรมดา"],
];

// แชทที่เข้ามาก่อนกด "เปิดรับชื่อ": ระบบจะแสดงในกล่อง "แชทที่เข้ามา" แต่ยังไม่นับ
export const BEFORE_OPEN = [
  ["early_bird", "สวัสดีครับ มาแล้ว", "ทักทายก่อนเริ่ม"],
  ["early_bird", "!join EarlyBird", "พิมพ์ !join ก่อนเปิดรับ (ไม่นับ)"],
  ["nong_fah", "เริ่มแจกยังคะ", "ถามในแชท"],
];

async function send(list) {
  for (const [uniqueId, comment, note] of list) {
    const r = await post("/api/test-chat", { uniqueId, comment });
    console.log(
      `@${uniqueId.padEnd(12)} ${JSON.stringify(comment).padEnd(52)} ${note}${r.ok ? "" : "  ! " + r.error}`,
    );
    await sleep(DELAY);
  }
}

async function main() {
  const st = await fetchPhase();
  if (st === "idle" || st === "revealed") {
    console.log("-- แชทก่อนเปิดรับชื่อ --");
    await send(BEFORE_OPEN);
    const open = await post("/api/open", { keyword: "!join", minutes: 0 });
    if (!open.ok) console.log("เปิดรับชื่อไม่ได้:", open.error);
    else console.log("\n-- เปิดรับชื่อแล้ว --");
    await sleep(DELAY);
  } else if (st !== "open") {
    console.log(
      'รอบนี้ปิดรับชื่อไปแล้ว กด "เปิดเผยผล" หรือ "เริ่มรอบใหม่" ในแผงควบคุมก่อน แล้วรันใหม่',
    );
    return;
  }
  await send(SCRIPT);
  console.log(
    '\nเสร็จแล้ว ดูผลที่กล่อง "แชทที่เข้ามา" และ "บันทึกเหตุการณ์" ในแผงควบคุม',
  );
}

// อ่านสถานะรอบปัจจุบันจากเซิร์ฟเวอร์ (ข้อความแรกของ /events)
async function fetchPhase() {
  const ctrl = new AbortController();
  try {
    const res = await fetch(BASE + "/events", { signal: ctrl.signal });
    const reader = res.body.getReader();
    let buf = "";
    while (!buf.includes("\n\n")) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += new TextDecoder().decode(value);
    }
    return JSON.parse(buf.slice(buf.indexOf("data: ") + 6, buf.indexOf("\n\n")))
      .phase;
  } catch {
    console.log("ติดต่อเซิร์ฟเวอร์ไม่ได้ ให้รัน npm start ไว้ก่อน");
    process.exit(1);
  } finally {
    ctrl.abort();
  }
}
// เทียบแบบนี้ถึงจะใช้ได้บน Windows (C:\...) และในโฟลเดอร์ที่มีช่องว่างหรือภาษาไทย
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
