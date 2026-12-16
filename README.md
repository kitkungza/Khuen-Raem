# คืนแรม (`khuen-raem`) — Chapter 1 Web Demo

เกมสยองขวัญแนวเฝ้ากล้องวงจรปิด (Spot-the-Anomaly) ผสม Point-and-Click เดินส่องไฟฉายและมินิเกมซ่อมตู้ไฟ/กล้องวงจรปิด ณ อาคาร 6 วิทยาลัยอาชีวศึกษา

---

## การติดตั้งและเปิดเล่นบนเครื่อง (Local Setup)

1. ติดตั้ง Dependencies:
   ```powershell
   npm install
   ```
2. เปิดเซิร์ฟเวอร์ทดสอบ:
   ```powershell
   npm run dev
   ```
   * โหมดเล่นปกติ: `http://localhost:5173`
   * โหมดทีมงาน (วางจุด Hitbox บนภาพจริง / ข้ามเวลา / ทดสอบภารกิจ): `http://localhost:5173/?dev=1`
3. รัน Unit Tests และ Build:
   ```powershell
   npm test
   npm run build
   ```

---

## การใส่ไฟล์รูปถ่ายจริง วิดีโอ และเสียง
ดูรายชื่อไฟล์และโครงสร้างโฟลเดอร์ `public/assets/` ได้ที่ [docs/ASSET_GUIDE.md](docs/ASSET_GUIDE.md)

### แนวทางคุมขนาดไฟล์สำหรับ GitHub (แนะนำตั้งเป็น Private Repo)
* **รูปภาพ (`public/assets/cameras/`, `public/assets/field/`):** แนะนำย่อเป็น `.jpg` หรือ `.webp` ขนาด `1280×720` หรือ `1920×1080` (~200–500 KB/รูป)
* **วิดีโอ (`public/assets/videos/*.mp4`):** ควรบีบอัดไฟล์ที่นำลงเกมให้ไม่เกิน **25 MB/คลิป** (และห้ามเกิน 100 MB ตามขีดจำกัดไฟล์เดี่ยวของ GitHub)
* **ไฟล์เสียง (`public/assets/audio/*.mp3`):** ใช้ `.mp3` หรือ `.ogg` เพื่อความเบาและโหลดไวบนเบราว์เซอร์

---

## แนวทางทำงานร่วมกันบน GitHub (สำหรับทีม 2 คน)
1. กด `git pull` ทุกครั้งก่อนเริ่มทำงาน
2. แบ่งโซนไฟล์เพื่อลด Conflict:
   * **สายสื่อและข้อมูลฉาก:** `public/assets/` และ `src/data/` (`cameras.ts`, `anomalies.ts`, `missions.ts`)
   * **สายระบบและหน้าจอ UI:** `src/engine/` และ `src/components/`
3. ตัวอย่างการอัปโหลดงาน:
   ```powershell
   git add .
   git commit -m "feat: add building 6 camera photos"
   git push
   ```
