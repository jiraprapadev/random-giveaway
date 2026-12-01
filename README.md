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