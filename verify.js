// ใช้ตรวจไฟล์ผลลัพธ์: node verify.js results/<ไฟล์>.json
import { readFile } from "node:fs/promises";
import { sha256, canonicalList, listText, drawWinners } from "./draw.js";

const file = process.argv[2];
if (!file) {
  console.log("วิธีใช้: node verify.js results/<ไฟล์>.json");
  process.exit(1);
}
const proof = JSON.parse(await readFile(file, "utf8"));
let ok = true;
const check = (label, pass) => {
  console.log(`${pass ? "✔" : "✘"} ${label}`);
  if (!pass) ok = false;
};

check(
  "seed ตรงกับ hash ที่ประกาศก่อนเปิดรับชื่อ",
  sha256(proof.seed) === proof.commitHash,
);
const sorted = canonicalList(proof.entries);
check(
  "รายชื่อผู้เข้าร่วมตรงกับ listHash",
  sha256(listText(sorted)) === proof.listHash,
);
// ลำดับการจับ (round) คือสิ่งที่สุ่ม ส่วนเลขรางวัล (prize) เป็นแค่ป้ายที่ตั้งไว้ก่อนจับ
const { total, order } = proof.prizes || {};
const prizeOf = (round) =>
  total && order === "desc" ? total - round + 1 : round;
const { winners } = drawWinners(
  proof.seed,
  proof.entries,
  proof.winners.length,
);
const same =
  winners.length === proof.winners.length &&
  winners.every(
    (w, i) =>
      w.uniqueId === proof.winners[i].uniqueId &&
      w.round === proof.winners[i].round &&
      (proof.winners[i].prize == null ||
        proof.winners[i].prize === prizeOf(w.round)),
  );
check(`ผู้ชนะทั้ง ${proof.winners.length} รางวัลคำนวณซ้ำได้ผลเดิม`, same);
winners.forEach((w) => {
  const prize = prizeOf(w.round);
  console.log(
    `   จับครั้งที่ ${w.round} -> รางวัลที่ ${prize}: ${w.ign} (@${w.uniqueId})`,
  );
});
if (proof.removed?.length) {
  console.log(
    `\nหมายเหตุ: มีการนำออก ${proof.removed.length} รายการระหว่างเปิดรับชื่อ`,
  );
  proof.removed.forEach((r) =>
    console.log(`   @${r.uniqueId} (${r.ign}) เหตุผล: ${r.reason || "-"}`),
  );
}
if (proof.testMode)
  console.log("\nหมายเหตุ: รอบนี้มีรายชื่อทดสอบที่เพิ่มด้วยมือ");
console.log(ok ? "\nผลการสุ่มถูกต้อง" : "\nตรวจไม่ผ่าน ไฟล์อาจถูกแก้ไข");
process.exit(ok ? 0 : 2);
