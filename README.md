# สุ่มแจกของจากแชท TikTok LIVE (!join ชื่อในเกม)

## ติดตั้งและเปิดใช้
1. ติดตั้ง Node.js 20 ขึ้นไป
2. ในโฟลเดอร์นี้ รัน `npm install` แล้ว `npm start`
3. เปิด http://localhost:3000 เป็นแผงควบคุม
4. ใส่ http://localhost:3000/overlay ใน OBS (Browser source 1080x1080) หรือ LIVE Studio (Add source > Link)

## ลำดับการใช้
เชื่อมต่อ LIVE > เปิดรับชื่อ (โชว์รหัสยืนยันบนจอ) > ปิดรับชื่อ > จับรางวัล > เปิดเผยผลและบันทึกไฟล์

## ตรวจผลย้อนหลัง
`npm run verify -- results/<ไฟล์>.json` หรือส่งไฟล์ JSON ให้คนอื่นตรวจด้วย verify.js

## จำลองแชท LIVE
เปิด `npm start` ไว้ แล้วรัน `node simulate.js` (ปรับความเร็วได้ด้วย `DELAY_MS=300 node simulate.js`)
ระบบจะส่งข้อความหลายรูปแบบเข้ามาเหมือนผู้ชมพิมพ์จริง ดูผลที่แผงควบคุมและ overlay
การจำลองใช้ได้เฉพาะตอนไม่ได้เชื่อมต่อ LIVE

## Overlay แบบที่ 2: โมจิหิมะ
- `http://localhost:3000/overlay` = ตู้กาชา, `http://localhost:3000/overlay-monsters` = โมจิหิมะ
- ใส่ลิงก์ไหนใน OBS / LIVE Studio ก็ได้ ใช้แผงควบคุมเดียวกัน
- ดูตัวละครทั้ง 56 แบบได้ที่ `http://localhost:3000/monsters`
- ตั้งค่าเพิ่มเติมได้ที่ต้นสคริปต์ใน overlay-monsters.html เช่น MAX_VISIBLE, ELIMINATE_ON_GRAND
- เปิดหน้า overlay-monsters ทิ้งไว้ใน OBS ก่อนเริ่ม LIVE สักครู่ ระบบจะเตรียมตัวละครทั้ง 64 แบบล่วงหน้า
  (การ์ดมุมซ้ายบนขึ้น "เตรียมตัวละคร xx%" ระหว่างนั้น) พอครบแล้วคนเข้าพร้อมกันเยอะ ๆ ก็ไม่กระตุก
- OBS: เปิด "Use hardware acceleration in browser sources" (Settings > Advanced) และตั้ง FPS ของ Browser source เป็น 30 หรือ 60