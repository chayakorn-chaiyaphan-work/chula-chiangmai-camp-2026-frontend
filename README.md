# Chula Chiang Mai Camp 26 — Frontend (LINE LIFF)

เว็บแอปในค่ายแนะแนวการศึกษาจุฬาฯ-เชียงใหม่ ครั้งที่ 26 · เปิดผ่าน LINE (LIFF) บนมือถือ · คุยกับ backend Go Fiber (monolith)

- ดีไซน์: Figma `85V7Ra2mQ2BDjmvlebkceN` หน้า “v2 · แยกตาม Role”
- สเปก: [`docs/design/`](docs/design) — `openapi.yaml` (สัญญา API), `FRONTEND_HANDOFF.md`, `SCREEN_FEATURES.md`, `API_REFERENCE.md`
- กติกาสำหรับ AI agent / คนเขียนโค้ด: [`AGENTS.md`](AGENTS.md)

## Stack

React 19 · TypeScript (strict) · Vite · React Router 7 · TanStack Query 5 · `@line/liff` · lucide-react · Vitest

## Roles → shell

| role | เงื่อนไข (`/me`) | เส้นทาง | แท็บล่าง |
|---|---|---|---|
| ลูกค่าย | `user.role = participant` | `/home` … | หน้าหลัก · กิจกรรมพิเศษ · อันดับ · กลุ่ม · ฉัน (+ ปุ่มฉุกเฉิน) |
| พี่กลุ่ม | staff ไม่มีฝ่าย ACTIVITY | `/staff` … | หน้าหลัก · ตาราง · น้องในกลุ่ม · รายชื่อ · ฉัน |
| พี่กิจกรรม | staff มีฝ่าย ACTIVITY | `/staff` … | หน้าหลัก · ตาราง · กิจกรรมพิเศษ · รายชื่อ · ฉัน |
| admin | `user.role = admin` | `/admin` … | หน้าหลัก · ตาราง · ทุกกลุ่ม · จัดการ |

`src/auth/role.ts` ตัดสิน role · `RoleGuard` พาคนที่เข้าผิดหน้าไปหน้าหลักของตัวเอง · ซ่อนเมนูเป็นแค่ UX — สิทธิ์จริงตรวจที่ backend

## โครงโค้ด

```
src/api/        client (envelope {data, meta.serverTime}), endpoints, errors (ข้อความไทย), schema.d.ts (gen จาก openapi)
src/auth/       SessionProvider (LIFF → POST /auth/line → cookie), role, guards
src/layouts/    Shell (แท็บตาม role, ปุ่มฉุกเฉิน, แถบ “ดูในมุมมอง”), Page
src/components/ ui.tsx — ชิ้นส่วนตาม Figma
src/lib/        time (เวลาเซิร์ฟเวอร์), code (รหัส CC-/ST-), score (ช่องคะแนน), format
src/pages/      link · participant · staff · shared (ใช้ร่วม staff/admin) · admin
```

สร้าง type ใหม่หลังแก้ `docs/design/openapi.yaml`: `npm run api:types`

## Run กับ mock (ไม่ต้องมี backend)

```powershell
npm ci
Copy-Item .env.example .env.local        # แล้วแก้ VITE_BACKEND_PROXY_TARGET=http://127.0.0.1:8787
npm run mock                              # terminal 1 — mock API (ข้อมูลตัวอย่าง ชื่อสมมติทั้งหมด)
npm run dev                               # terminal 2 — http://localhost:5173
```

สลับ role: เปิด `http://localhost:5173/api/__mock/role/<role>` แล้วกลับไป `/`
role ที่มี: `participant` · `unlinked` (ยังไม่ยืนยันรหัส → หน้า 0.2) · `mentor` · `activity` · `admin`
หรือเริ่มด้วย `$env:MOCK_ROLE="admin"; npm run mock`

mock เก็บข้อมูลในหน่วยความจำ รีสตาร์ตแล้วกลับค่าเริ่มต้น · ตอน “ดูในมุมมอง” mock จะปฏิเสธการแก้ (`READ_ONLY_IMPERSONATION`) เหมือน backend จริง

## Environment

```env
VITE_LIFF_ID=1234567890-AbCdEfGh
VITE_API_BASE_URL=/api
VITE_BACKEND_PROXY_TARGET=http://localhost:8080
```

ค่า `VITE_*` เปิดเผยในเบราว์เซอร์ — ห้ามใส่ channel secret, access token, JWT secret หรือรหัสฐานข้อมูล

## กติกาสำคัญ (สรุปจาก AGENTS.md)

- session อยู่ใน cookie `camp_session` (HttpOnly) เท่านั้น — ไม่เก็บ token/ข้อมูลส่วนตัวใน localStorage, URL หรือ log
- เวลาใช้ของเซิร์ฟเวอร์ (`serverNow()`) · การเปิด/ปิดกิจกรรมและการประกาศผลคณะ ตัดสินที่ backend — frontend แค่ refetch เมื่อถึงเวลา
- รายชื่อไม่แสดงเบอร์ · เบอร์และข้อมูลสุขภาพอยู่ในหน้ารายละเอียดเท่านั้น (backend บันทึก log การเปิดดู)
- คะแนนพิมพ์ตัวเลขเอง (ติดลบ = หัก, ว่าง = ไม่ให้) · ปรับคะแนนรวมส่ง `expectedTotal` และรับมือ `409 TOTAL_CHANGED`
- เช็คชื่อ: น้อง `CC-XXXXX` / staff `ST-XXXXX` · สแกน QR ใช้ `liff.scanCodeV2` (ใช้ได้เฉพาะในแอป LINE — นอก LINE ให้พิมพ์รหัส) · nginx เปิด `camera=(self)` แล้ว

## LINE setup

1. LIFF app ขนาด `Full`, scope `openid profile`, Endpoint `https://YOUR_FRONTEND_HOST/`
2. ผูก LINE Login channel กับ OA ของค่าย
3. ใส่ LIFF ID ตอน build (`VITE_LIFF_ID`)
4. เว็บเซิร์ฟเวอร์ต้องตอบ `index.html` ทุก path (nginx.conf ในนี้ทำแล้ว)

### Rich menu (สำหรับลูกค่าย)

รูป [`public/rich-menu.png`](public/rich-menu.png) 2500 × 1686 แบ่ง 3 × 2 → `/home` `/special` `/scoreboard` `/group` `/me` `/emergency`
(staff/admin ที่กดจะถูกพาไปหน้าหลักของตัวเองอัตโนมัติ) · แก้หน้าตาที่ `rich-menu.html`, `src/rich-menu.tsx`, `src/styles/rich-menu.css`

```powershell
$env:LINE_CHANNEL_ACCESS_TOKEN = "..."   # อ่านจาก environment เท่านั้น ไม่เก็บใน repo
$env:LINE_LIFF_ID = "..."
npm run rich-menu:publish
```

## Checks

```powershell
npm run lint
npm test
npm run build
```

## Deploy (container)

```powershell
docker build --build-arg VITE_LIFF_ID="YOUR_LIFF_ID" --build-arg VITE_API_BASE_URL="https://api.camp.example.org" -t chula-camp-frontend .
docker run --rm -p 5173:8080 chula-camp-frontend
```

container ฟังพอร์ต 8080 · ถ้าใช้ S3 + CloudFront ให้ตั้ง fallback 403/404 → `/index.html`
