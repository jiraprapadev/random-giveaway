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

async function main() {
  const open = await post("/api/open", { keyword: "!join", minutes: 0 });
  if (!open.ok)
    console.log("เปิดรับชื่อไม่ได้:", open.error, "(ใช้รอบที่เปิดอยู่ต่อ)");
  for (const [uniqueId, comment, note] of SCRIPT) {
    const r = await post("/api/test-chat", { uniqueId, comment });
    console.log(
      `@${uniqueId.padEnd(12)} ${JSON.stringify(comment).padEnd(52)} ${note}${r.ok ? "" : "  ! " + r.error}`,
    );
    await sleep(DELAY);
  }
  console.log('\nเสร็จแล้ว ดูผลที่ช่อง "บันทึกเหตุการณ์" ในแผงควบคุม');
}
// เทียบแบบนี้ถึงจะใช้ได้บน Windows (C:\...) และในโฟลเดอร์ที่มีช่องว่างหรือภาษาไทย
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
