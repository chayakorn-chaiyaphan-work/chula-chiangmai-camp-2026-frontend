# AGENTS.md — CUCM 26 Frontend

> ไฟล์นี้เป็นคำสั่งสำหรับ AI coding agent (Claude Code, Codex, Cursor ฯลฯ) ที่ทำงานใน repo **`chula-chiangmai-camp-2026-frontend`**
> วางไว้ที่ root ของ repo แล้วเปลี่ยนชื่อไฟล์เป็น `AGENTS.md` (ถ้าใช้ Claude Code ตั้งชื่อเป็น `CLAUDE.md` ได้)
> วางไฟล์อ้างอิงไว้ที่ `docs/design/`: `FRONTEND_HANDOFF.md`, `SCREEN_FEATURES.md`, `openapi.yaml` (และ `BACKEND_HANDOFF.md` ถ้าต้องดูกฎฝั่ง server)

---

## 1. บริบท

- แอป **LINE LIFF** สำหรับค่ายจุฬาฯ-เชียงใหม่ ครั้งที่ 26 ใช้บนมือถือเป็นหลัก (ออกแบบที่ 390×844)
- 4 role แต่ละ role มี **shell และแท็บล่างของตัวเอง**: ลูกค่าย, พี่กลุ่ม, พี่กิจกรรม, Admin
- Stack ที่มีอยู่แล้ว: React 19 + TypeScript + Vite 8, React Router 7, **TanStack Query 5**, React Hook Form + Zod, `@line/liff`, `lucide-react`, CSS เขียนเอง (`src/styles/global.css`), Vitest + Testing Library
- Backend: Go Fiber **monolith** ตัวเดียว เรียกผ่าน `/api/*` ด้วย cookie `camp_session` (HttpOnly)
- ดีไซน์ใหม่ใน Figma: https://www.figma.com/design/85V7Ra2mQ2BDjmvlebkceN/Chula-Chiangmai — หน้า **"v2 · แยกตาม Role"** (ถ้ามี Figma MCP ให้ใช้ดู node ตามเลขใน `FRONTEND_HANDOFF.md`)

## 2. แหล่งความจริง

ลำดับความสำคัญเมื่อข้อมูลขัดกัน:
1. **คำสั่งจากคนในแชต**
2. `docs/design/openapi.yaml` — shape ของ API (ห้ามเดา field เอง)
3. `docs/design/FRONTEND_HANDOFF.md` — route ↔ หน้าจอ ↔ API, design tokens, คอมโพเนนต์, พฤติกรรมสำคัญ
4. `docs/design/SCREEN_FEATURES.md` — แต่ละหน้าแสดงอะไร ทำอะไรได้ กดแล้วไปไหน กฎของหน้า
5. Figma — หน้าตา ระยะ สี (ข้อมูลในภาพเป็น**ข้อมูลสมมติ** ห้าม hardcode ลงโค้ด)
6. โค้ดที่มีอยู่ — **ทำตาม convention เดิม** (โครง `src/`, `api/client.ts`, `components/ui.tsx`, `SessionProvider`, รูปแบบ test)

ถ้าแหล่งข้อมูลขัดกันหรือขาด ให้ **หยุดถาม** ไม่เดาเอง

## 3. เริ่มงาน

```powershell
npm ci
Copy-Item .env.example .env.local     # ตั้ง VITE_LIFF_ID, VITE_API_BASE_URL=/api
npm run dev                            # http://localhost:5173
npm run build; npm run lint; npm test  # ต้องผ่านก่อนส่งงานทุกครั้ง
```

- ยังไม่มี backend ใหม่ → ใช้ mock: `node tools/mock-api.mjs` (port 8787) และตั้ง `VITE_BACKEND_PROXY_TARGET=http://127.0.0.1:8787` ใน `.env.local`
- **ขยาย mock ให้ตรง `openapi.yaml`** ทุกครั้งที่ทำ endpoint ใหม่ (ห่อ `{ data, meta: { serverTime } }`) และทำให้สลับ role ได้ เช่น `?as=participant|mentor|activity|admin` หรือ env `MOCK_ROLE` เพื่อทดสอบแต่ละ shell
- ก่อนแก้: รัน build/lint/test ของเดิม ถ้าไม่ผ่านอยู่แล้วให้รายงาน ไม่ต้องแก้เอง

## 4. กฎที่ห้ามละเมิด

**ความปลอดภัย**
- ห้ามเก็บ token / LINE user ID / ข้อมูลส่วนตัวใน `localStorage`, `sessionStorage`, URL หรือ console log — session อยู่ใน cookie HttpOnly เท่านั้น (ตาม README เดิม)
- ห้ามใส่ secret ใด ๆ ใน `VITE_*`
- การซ่อนปุ่มตาม role **เป็นแค่ UX** — backend ตรวจสิทธิ์จริง; ห้ามเขียนโค้ดที่ถือว่าหน้าเว็บเป็นตัวกันสิทธิ์
- รายการรายชื่อ (directory) **ห้ามแสดงเบอร์/ผู้ติดต่อฉุกเฉิน** — แสดงเฉพาะหน้ารายละเอียด (backend ก็ไม่ส่งมาในรายการอยู่แล้ว ห้ามไปดึงรายละเอียดทีละคนมาโชว์ในรายการ)
- ระหว่าง "ดูในมุมมองของ role" (`me.impersonating` ไม่ใช่ null) ต้องแสดงแถบบนสุดตลอด และปิดปุ่มที่เป็นการแก้ไขทั้งหมด

**เวลา**
- อ่าน `meta.serverTime` จากทุก response ใน `api/client.ts` → เก็บ offset → ใช้ `serverNow()` ทุกที่ที่แสดง/คำนวณเวลา (นับถอยหลัง, "อีก 25 นาที", ปิดรับ)
- **ห้ามใช้นาฬิกาเครื่องตัดสินว่าเปิด/ปิด/ประกาศแล้วหรือยัง** — แสดงตามสถานะที่ backend ส่งมา แล้ว refetch เมื่อถึงเวลา

**ข้อมูลและสถานะ**
- ใช้ TanStack Query กับทุก request; ตั้ง query key เป็นระบบ (`['me']`, `['special-activities', role]`, `['presence', filters]` …) และ invalidate หลัง mutation ที่เกี่ยวข้อง
- รีเฟรช: กิจกรรมพิเศษ, คิวหลักฐาน, สถานะในค่าย, dashboard → `refetchInterval: 30_000` + `refetchOnWindowFocus`
- ผลคณะ: แสดงตาม `status` จาก `GET /me/faculty-results` เท่านั้น; ถ้า `pending` และมี `revealAt` ให้ตั้ง timer (ตาม server time) ไป refetch
- ฟอร์มที่ต้องยืนยันก่อนบันทึก (ให้คะแนน, ปรับคะแนน, ปิดค่าย) ต้องมีขั้นยืนยันตามดีไซน์
- แปล `error.code` เป็นข้อความไทยในที่เดียว (map กลาง) ตามรายการใน `FRONTEND_HANDOFF.md` / openapi

**UI**
- UI **ภาษาไทยทั้งหมด**; ใช้ design tokens ใน `FRONTEND_HANDOFF.md` ข้อ 2 (CSS variables) ห้ามใส่สี hex ตรง ๆ ในคอมโพเนนต์
- ฟอนต์: Mali (หัวข้อ/ตัวเลขใหญ่), Anuphan (เนื้อหา), Sacramento (โลโก้เท่านั้น)
- ไอคอนจาก `lucide-react` ตามชื่อใน Figma
- Mobile-first; ปุ่ม/แถวที่กดได้สูงอย่างน้อย 44px; มี `aria-label` ให้ปุ่มไอคอน; สีตัวอักษรต้องอ่านออกบนพื้น (contrast)
- ทุกหน้าต้องมีสถานะ loading / empty / error (ใช้ของใน `components/ui.tsx`)
- ปุ่ม **ฉุกเฉิน** แสดงเฉพาะลูกค่าย (และเฉพาะเมื่อ `me.features.emergencyButton`)

## 5. ลำดับงาน (milestones)

ทำทีละ milestone; จบแต่ละอัน `npm run build && npm run lint && npm test` ต้องผ่าน และเปิดดูบน viewport 390px

| # | งาน | ต้องผ่านอะไร |
|---|---|---|
| F0 | **พื้นฐาน**: design tokens + ฟอนต์ใน `global.css`; คอมโพเนนต์ (TopBar, TabBar, Chip/FilterRow, Segmented, Toggle, ListCard/Row, StatTile, Field, Note, StatusBadge, BottomSheet); `client.ts` อ่าน `meta.serverTime` + `serverNow()`; error-code map ภาษาไทย; สร้าง types จาก `openapi.yaml` (เช่น `openapi-typescript`) แทน `api/types.ts` ที่ไม่ตรงแล้ว | snapshot/unit test คอมโพเนนต์หลัก; test `serverNow()` ด้วย offset |
| F1 | **Role & shells**: `resolveRole(me)`; 4 shell พร้อมแท็บล่าง; guards (`/link` สำหรับลูกค่ายที่ `linked=false`, `/staff/*`, `/staff/special*` ต้องมีฝ่าย ACTIVITY, `/admin/*`); แถบ view-as | test guard แต่ละ role; ลูกค่ายไม่เห็นเมนู staff/admin |
| F2 | **ลบของเก่า**: `RegistrationPage` + `RegistrationGuard`, `BuddyPage`, `AdminBuddyPage`, endpoints/types buddy & register, `AdminShell` แบบ sidebar เดิม; อัปเดต `rich-menu.html` + `tools/publish-rich-menu.mjs` (`/home`, `/special`, `/scoreboard`, `/group`, `/me`) | ไม่มี import ค้าง; route เก่า → 404 |
| F3 | **เริ่มต้น** 0.1–0.4 (`/link`, `/link/confirm`) | รูปแบบรหัส `CC-XXXXX` ตัวพิมพ์ใหญ่อัตโนมัติ; 404/409/429 แสดงข้อความถูก (429 มีเวลาที่ต้องรอ) |
| F4 | **ลูกค่าย** 1.1/1.1b, 1.2, 1.3, 1.4, 1.5, 1.6 (QR จาก `camperCode`), 1.7, 1.8 | การ์ดผลคณะ 2 สถานะ; ส่งหลักฐาน multipart (รูป/ข้อความตาม `evidenceTypes`) ส่งซ้ำไม่ได้; อันดับซ่อนได้ |
| F5 | **พี่กลุ่ม** 2.1–2.11 | ตัวกรอง directory/presence ใส่ใน URL query (แชร์ลิงก์ได้, back แล้วไม่หาย); รายการไม่มีเบอร์ |
| F6 | **พี่กิจกรรม** 3.1–3.6 | ฟอร์ม 3.2: ชั่วโมง+นาที → `durationMinutes`, แสดงเวลาปิดรับตัวอย่าง, ปุ่ม "เก็บไว้" vs "เปิดทันที"; สวิตช์เปิด/ปิดมี optimistic update + rollback |
| F7 | **Admin ระหว่างค่าย**: 4.10 (ปุ่มลัด), 4.1 (ค้นหา), 4.2–4.3, 4.4/4.4b (เช็คชื่อน้อง/staff + สแกน QR), 4.5–4.6, 4.7–4.9, 4.31, 4.29–4.30 | ให้คะแนน = **พิมพ์ตัวเลขอย่างเดียว** (ลบ = หัก, ว่าง = ไม่ส่ง); ปรับคะแนนส่ง `expectedTotal` และจัดการ 409 `TOTAL_CHANGED`; หมายเหตุบังคับเมื่อออกชั่วคราว/ออกจากค่าย; `scoresLocked` ปิดทุกช่อง |
| F8 | **Admin ข้อมูล/ระบบ**: 4.11–4.28 (ตาราง, ทุกกลุ่ม, กิจกรรม, ประกาศ, คนและกลุ่ม, นำเข้า Excel, บัญชี, รายชื่อแก้ไขได้, แก้ข้อมูลน้อง, รายงาน, view-as, log, ตั้งค่า, ปิดค่าย) | นำเข้า: preview → แสดงแถวที่มีปัญหา → commit; ปิดค่ายต้องพิมพ์ "ปิดค่าย26" ตรงตัวปุ่มจึงกดได้ |
| F9 | **เก็บงาน**: prototype ครบทุก link ตาม Figma, ปุ่มย้อนกลับใน TopBar ของหน้าย่อย, a11y pass, README อัปเดต | ไม่มี console error; Lighthouse mobile ไม่มี a11y error ร้ายแรง |

## 6. Test ที่ต้องมี

- Guard/สิทธิ์: render แต่ละ shell ด้วย `me` ของแต่ละ role → เห็นเฉพาะแท็บ/ปุ่มที่ควรเห็น
- เวลา: mock `serverTime` ให้ต่างจากนาฬิกาเครื่อง → นับถอยหลังต้องใช้เวลาเซิร์ฟเวอร์
- ฟอร์มสำคัญ (ให้คะแนน, ปรับคะแนน, แก้สถานะ, สร้างกิจกรรมพิเศษ, ส่งหลักฐาน, link รหัส): validation + payload ที่ส่งตรง openapi + จัดการ error code
- ใช้ mock fetch/MSW ตาม openapi; ห้ามยิง network จริงใน test
- ห้ามปิด/ข้าม test เพื่อให้ผ่าน

## 7. การส่งงาน

- 1 milestone = 1 branch/PR (เช่น `feat/f4-participant`), commit ย่อยอ่านเข้าใจได้
- PR: หน้า/route ที่ทำ (อ้างเลขหน้า Figma), screenshot 390px, API ที่ใช้, สิ่งที่ยังไม่ทำ/คำถาม
- ถ้าพบว่า openapi ไม่พอสำหรับหน้าจอ ให้เขียนข้อเสนอใน PR และแจ้งทีม backend — ห้ามแก้ shape เองแล้วทำ mock ให้ผ่าน

## 8. Checklist หน้าจอ (ติ๊กเมื่อเสร็จ + มี test)

- [ ] F0 tokens/ฟอนต์/คอมโพเนนต์ · `serverNow()` · error map · generated types
- [ ] F1 `resolveRole` · 4 shells · guards · แถบ view-as
- [ ] F2 ลบ Registration/Buddy/sidebar เดิม · Rich Menu ใหม่
- [ ] 0.1 Splash · 0.2 กรอกรหัส · 0.3 ยืนยัน · 0.4 ไม่พบ
- [ ] 1.1 / 1.1b หน้าหลัก + การ์ดผลคณะ · 1.2 กิจกรรมพิเศษ · 1.3 ส่งหลักฐาน · 1.4 กลุ่ม · 1.5 ข้อมูลเพื่อน · 1.6 ฉัน + QR · 1.7 ฉุกเฉิน · 1.8 อันดับ
- [ ] 2.1 หน้าหลัก · 2.2 ตาราง · 2.3 น้องในกลุ่ม · 2.4 ข้อมูลน้อง · 2.5/2.6 สถานะในค่าย · 2.7/2.8/2.9 รายชื่อ · 2.10 ข้อมูล staff · 2.11 ฉัน + QR staff
- [ ] 3.1 กิจกรรมพิเศษ · 3.2 สร้าง/แก้ · 3.3 หน้าหลัก · 3.4 ตาราง · 3.5 รายชื่อ · 3.6 ฉัน
- [ ] 4.10 หน้าหลัก · 4.11 ตาราง · 4.12 ทุกกลุ่ม · 4.1 จัดการ + ค้นหา
- [ ] 4.2 คิวตรวจ · 4.3 ตรวจหลักฐาน · 4.4 / 4.4b เช็คชื่อน้อง / staff · 4.5 / 4.6 สถานะ
- [ ] 4.7 ให้คะแนน · 4.8 ยืนยัน · 4.9 ประวัติ (+ ซ่อนอันดับ / ล็อก) · 4.31 ปรับคะแนนโดยตรง
- [ ] 4.29 ผลคณะ · 4.30 แก้ผลคณะรายคน
- [ ] 4.13 จัดการกิจกรรม · 4.14 กิจกรรมหลัก · 4.15 ประกาศ · 4.16 เขียนประกาศ
- [ ] 4.17 คนและกลุ่ม · 4.18 รายละเอียดกลุ่ม · 4.19 นำเข้า Excel · 4.20 บัญชี · 4.21 แก้ไขบัญชี · 4.22 รายชื่อ · 4.23 แก้ข้อมูลน้อง · 4.24 รายงาน
- [ ] 4.25 ดูในมุมมอง role · 4.26 log · 4.27 ตั้งค่า · 4.28 ปิดค่าย

## 9. เรื่องที่ยังไม่ได้ตัดสินใจ — ห้ามเดา

| เรื่อง | ทำไปก่อนแบบนี้ |
|---|---|
| พี่ที่อยู่ทั้งฝ่ายกลุ่มและฝ่ายกิจกรรม ใช้แท็บไหน | ใช้ shell พี่กิจกรรม; แยก logic ไว้ใน `resolveRole` ที่เดียวให้เปลี่ยนง่าย |
| staff ผูก LINE ครั้งแรกด้วยวิธีไหน | ทำ `/link` ให้รับรหัส `ST-` ได้ แต่ซ่อนไว้หลัง flag |
| ผลคณะ: มีรายละเอียดเพิ่ม / พี่กลุ่มเห็นไหม | แสดงแค่ชื่อคณะ 3 คณะ เฉพาะลูกค่าย |
| ลูกค่ายที่ประกาศแล้วแต่ไม่มีผล | แสดงการ์ด note "ติดต่อพี่กลุ่ม" |
| ข้อความหน้า 1.6 เรื่องใครเห็นข้อมูลสุขภาพ | ใช้ข้อความกลาง ๆ "ข้อมูลสุขภาพเห็นได้เฉพาะพี่ทีมงานที่ดูแลความปลอดภัย" จนกว่าจะยืนยัน |
| ปิดรับกิจกรรมพิเศษตามเวลาที่กำหนด | ยังไม่ทำ (มีแค่ ชั่วโมง + นาที) |

เรื่องอื่นที่ไม่ชัด: ถามใน PR และเลือกทางที่แสดงข้อมูล **น้อยกว่า**

## 10. Definition of Done

- ทุกหน้าใน checklist ตรง Figma ที่ 390px และใช้ API ตาม `openapi.yaml`
- `npm run build`, `npm run lint`, `npm test` ผ่าน; ไม่มี console error/warning ของ React
- ไม่มีโค้ด Buddy / Registration ค้าง; Rich Menu ชี้ route ใหม่
- mock (`tools/mock-api.mjs`) ครอบคลุมทุก endpoint ที่หน้าเว็บใช้ และสลับ role ได้
- README อัปเดต: role/shell, วิธีรัน mock แต่ละ role, env ที่ใช้
