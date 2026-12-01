// อัลกอริทึมสุ่ม ใช้ร่วมกันทั้งตอนจับรางวัล (server.js) และตอนตรวจสอบ (verify.js)
import crypto from 'node:crypto';

export const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

// เรียงรายชื่อแบบตายตัว (ตาม TikTok uniqueId) เพื่อให้ลำดับการเข้าร่วมไม่มีผลกับโอกาส
export function canonicalList(entries) {
  return [...entries]
    .map(({ uniqueId, ign }) => ({ uniqueId, ign }))
    .sort((a, b) => (a.uniqueId < b.uniqueId ? -1 : a.uniqueId > b.uniqueId ? 1 : 0));
}

export const listText = (sorted) => sorted.map((e) => `${e.uniqueId}\t${e.ign}`).join('\n');

// เลือก index 0..n-1 อย่างเท่ากันทุกคน: HMAC-SHA256(seed, listHash:round:counter)
// ใช้ rejection sampling ตัดเศษทิ้ง จึงไม่มี modulo bias
export function pickIndex(seedHex, listHash, round, n) {
  if (n < 1) throw new Error('ไม่มีผู้เข้าร่วม');
  const RANGE = 2 ** 48;
  const limit = Math.floor(RANGE / n) * n;
  const key = Buffer.from(seedHex, 'hex');
  for (let counter = 0; ; counter++) {
    const h = crypto.createHmac('sha256', key).update(`${listHash}:${round}:${counter}`).digest();
    const x = h.readUIntBE(0, 6);
    if (x < limit) return x % n;
  }
}

// จับรางวัลที่ 1..count ต่อเนื่องกัน คนที่ได้แล้วจะถูกนำออกจากโถ
export function drawWinners(seedHex, entries, count) {
  const sorted = canonicalList(entries);
  const listHash = sha256(listText(sorted));
  const pool = sorted.slice();
  const winners = [];
  for (let round = 1; round <= count && pool.length; round++) {
    const i = pickIndex(seedHex, listHash, round, pool.length);
    winners.push({ round, ...pool.splice(i, 1)[0] });
  }
  return { listHash, winners };
}
