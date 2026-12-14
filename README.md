# Private Debt & Slip Ledger (กฤตยะ ปั๋นแก้ว)

โปรเจกต์ React + Vite สำหรับใช้งานส่วนตัว รองรับมือถือ ไอแพด และคอมพิวเตอร์

## วิธีรันบนเครื่อง
```bash
npm install
npm run dev
```

## วิธี Deploy ใช้งานทุกแพตฟอร์ม (มือถือ / ไอแพด / คอม)
1. อัปโหลดโฟลเดอร์นี้ขึ้น GitHub (ตั้งเป็น Private Repository) แล้วเชื่อมต่อกับ Vercel หรือ Netlify
2. หน้าเว็บตั้งค่า `<meta name="robots" content="noindex, nofollow" />` เพื่อไม่ให้ Search Engine เก็บดัชนี
3. บนมือถือ iOS / Android สามารถกด "เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)" เพื่อใช้งานแบบแอปเต็มหน้าจอ
4. หากต้องการซิงค์ข้อมูลอัตโนมัติระหว่างคอมและมือถือ ให้สร้าง Firebase Realtime Database แล้วนำ URL (`https://<project>.firebaseio.com/krittaya-ledger.json`) ไปใส่ในเมนู **ซิงค์/ตั้งค่า**

## รหัสผ่าน Admin เริ่มต้น
- รหัสเริ่มต้น: `000000` (สามารถเปลี่ยนรหัสผ่านใหม่ได้ในเมนู **ซิงค์/ตั้งค่า**)
