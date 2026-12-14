# Frontend Handoff — CUCM 26 (LINE LIFF)

เอกสารนี้สรุปงานออกแบบใน Figma ให้ทีม frontend ทำต่อใน repo `chula-chiangmai-camp-2026-frontend` (React 19 + Vite + TanStack Query + LIFF)

- **Figma:** https://www.figma.com/design/85V7Ra2mQ2BDjmvlebkceN/Chula-Chiangmai — หน้า **"v2 · แยกตาม Role"** (เปิด Prototype ได้ 4 flow: ลูกค่าย / พี่กลุ่ม / พี่กิจกรรม / Admin)
- **สัญญา API:** `openapi.yaml` (ไฟล์คู่กัน), รายละเอียดฝั่ง backend ใน `BACKEND_HANDOFF.md`, หน้าที่และฟีเจอร์ของแต่ละหน้าใน `SCREEN_FEATURES.md`
- ลิงก์หน้าจอในเอกสารนี้ใช้รูปแบบ `node-id` เช่น `11-165` → `https://www.figma.com/design/85V7Ra2mQ2BDjmvlebkceN/Chula-Chiangmai?node-id=11-165`

---

## 1. สิ่งที่เปลี่ยนจากโค้ดปัจจุบัน (สรุปสั้น)

| เรื่อง | โค้ดตอนนี้ | ตามดีไซน์ใหม่ |
|---|---|---|
| ภาษา UI | English-first | **ภาษาไทย** ทั้งแอป |
| เข้าใช้ครั้งแรก | `RegistrationPage` + `RegistrationGuard` (กรอกข้อมูลเอง) | **ลบฟอร์มลงทะเบียน** → หน้า **ผูกบัญชีด้วยรหัสประจำตัว** (`/link`) ข้อมูลนำเข้าโดย admin |
| Buddy | `BuddyPage`, `AdminBuddyPage`, `/buddy/me` | **ลบทิ้งทั้งหมด** (หน้า, route, rich menu, types, endpoints) |
| แก้ข้อมูลตัวเอง | Profile แก้ได้ | **ดูอย่างเดียว** ทุก role (admin เป็นคนแก้) |
| เมนู | ลูกค่าย 5 แท็บ + Admin sidebar | **4 shell แยกตาม role** แต่ละอันมีแท็บล่างของตัวเอง (ข้อ 3) |
| ตาราง | ลูกค่ายเห็น `/activities` | **ลูกค่ายไม่เห็นตารางกิจกรรมหลัก** เห็นเฉพาะกิจกรรมพิเศษที่เปิดแล้ว |
| ฉุกเฉิน | ไม่มี | ปุ่ม **ฉุกเฉิน** มุมขวาบนทุกหน้าของ **ลูกค่ายเท่านั้น** → `tel:` เบอร์พี่กลุ่ม |
| Admin | Desktop sidebar | **Mobile-first** เหมือน role อื่น (แท็บล่าง 4 แท็บ + หน้า "จัดการ") |
| แผนที่ | — | **ไม่มี** ในเวอร์ชันนี้ |

---

## 2. Design tokens

ค่าจาก Figma variable collection **"CUCM 26 · Theme"** — ใส่แทนสีเดิมใน `src/styles/global.css`

```css
:root {
  /* primitives */
  --olive-900: #3A4128; --olive-700: #505A38; --olive-500: #7D8558;
  --cream: #FEFBE4; --mint-100: #F0F3CF; --mint-300: #DCE5B0;
  --pink-100: #FFD1E2; --pink-300: #F2AEBC; --pink-500: #E4A0B4; --pink-700: #B5577A;
  --gold: #F3E6A8; --sand-200: #E6E2C6; --taupe-700: #6B6650; --red-600: #C8463D; --white: #FFFFFF;

  /* semantic (ใช้ตัวนี้ในคอมโพเนนต์) */
  --bg-canvas: var(--cream);
  --bg-surface: var(--white);
  --bg-subtle: var(--mint-100);
  --bg-accent-soft: var(--pink-100);
  --bg-placeholder: var(--mint-300);
  --action-primary: var(--olive-700);
  --action-primary-muted: var(--olive-500);
  --accent-default: var(--pink-300);
  --accent-text: var(--pink-700);
  --text-primary: var(--olive-900);
  --text-muted: var(--taupe-700);
  --text-on-dark: var(--cream);
  --text-on-dark-muted: var(--mint-300);
  --border-default: var(--sand-200);
  --status-danger: var(--red-600);

  --radius-card: 16px; --radius-field: 12px; --radius-chip: 999px;
  --font-heading: "Mali", system-ui, sans-serif;     /* หัวข้อหน้า, ตัวเลขใหญ่ */
  --font-body: "Anuphan", system-ui, sans-serif;     /* เนื้อหาทั้งหมด */
  --font-script: "Sacramento", cursive;              /* โลโก้ตัวเขียนเท่านั้น */
}
```

- ฟอนต์จาก Google Fonts: `Mali` (600, 700), `Anuphan` (400, 500, 600, 700), `Sacramento`
- ขนาดอ้างอิง: หัวข้อหน้า 24/Mali SemiBold · หัวการ์ด 16–18 · เนื้อหา 15 · คำอธิบาย 12–13 · line-height 145%
- กรอบหน้าจอใน Figma คือ 390×844 (iPhone 14) ระยะขอบซ้ายขวา 20px ระยะห่างระหว่างการ์ด 12px
- โลโก้/แบนเนอร์: `theme/cucm26-logo.png`, `theme/cucm26-banner.jpg` (ในโฟลเดอร์โปรเจกต์)
- ไอคอน: ใช้ **lucide-react** ชื่อเดียวกับใน Figma (house, calendar, sparkles, trophy, users, user, clipboard-check, settings, bell, phone, search, clock, circle-check, hourglass, triangle-alert, file-spreadsheet, navigation, chevron-right, plus, camera, image-plus)

## 3. คอมโพเนนต์หลัก (หน้า Components v2 ใน Figma)

| Figma | ใช้ทำอะไร | หมายเหตุ |
|---|---|---|
| Status Bar | — | ไม่ต้องทำ (ของ OS) |
| **Top Bar** (`Title`, `Show SOS`) | หัวข้อหน้า + ปุ่มฉุกเฉิน | `Show SOS` = true **เฉพาะลูกค่าย**; หน้าย่อยควรมีปุ่มย้อนกลับ (ใน prototype ใช้กดหัวข้อแทน) |
| **Tab Item v2** (Active/Default) | แท็บล่าง | ไอคอน + ป้าย, active มีพื้นชมพูอ่อน |
| **Status Badge** | ป้ายสถานะ | ใช้กับสถานะในค่าย / หลักฐาน / กิจกรรม |
| Button (Primary / Secondary) | ปุ่มหลัก | สูง ~52px, เต็มความกว้าง |
| Chip / Filter chip | ตัวกรอง, ตัวเลือก | active = พื้น olive ตัวอักษร cream; แบบ dropdown มี chevron ลง; แถวตัวกรองเลื่อนแนวนอนได้ |
| Segmented control | สลับมุมมอง | เช่น ลูกค่าย \| Staff, รวมทั้งค่าย \| น้อง \| Staff |
| Toggle | เปิด/ปิด | 46×26 |
| List card + row | รายการ | การ์ดขาว ขอบ `--border-default` แถวคั่นด้วยเส้นล่าง 1px |
| Stat tile | ตัวเลขสรุป | ตัวเลข Mali 20–24 |
| Field | ช่องกรอก | focus = ขอบ olive 1.5px |
| Note | กล่องข้อความแนะนำ | พื้น mint หรือชมพูอ่อน + ไอคอน |

## 4. Shell และแท็บตาม role

ตัดสิน role จาก `GET /me` (ดู `openapi.yaml` → `Me`):

```ts
type AppRole = "participant" | "mentor" | "activity" | "admin";
function resolveRole(me: Me): AppRole {
  if (me.user.role === "admin") return "admin";
  if (me.user.role === "participant") return "participant";
  const depts = me.staff?.departments ?? [];
  if (depts.includes("ACTIVITY")) return "activity";   // ถ้าอยู่ทั้ง GROUP + ACTIVITY ให้ใช้ activity shell + เพิ่มแท็บ "น้องในกลุ่ม" (ยังรอยืนยัน)
  return "mentor";                                       // GROUP และฝ่ายอื่น ๆ
}
```

| ลูกค่าย (`/`) | พี่กลุ่ม (`/staff`) | พี่กิจกรรม (`/staff`) | Admin (`/admin`) |
|---|---|---|---|
| หน้าหลัก `/home` | หน้าหลัก `/staff` | หน้าหลัก `/staff` | หน้าหลัก `/admin` |
| กิจกรรมพิเศษ `/special` | ตาราง `/staff/schedule` | ตาราง `/staff/schedule` | ตาราง `/admin/schedule` |
| อันดับ `/scoreboard` | น้องในกลุ่ม `/staff/my-group` | กิจกรรมพิเศษ `/staff/special` | ทุกกลุ่ม `/admin/groups` |
| กลุ่ม `/group` | รายชื่อ `/staff/directory` | รายชื่อ `/staff/directory` | จัดการ `/admin/manage` |
| ฉัน `/me` | ฉัน `/staff/me` | ฉัน `/staff/me` | |

**Guards**
- ยังไม่มี session → LIFF login (เหมือนเดิม)
- `participant` ที่ `me.linked === false` → บังคับไป `/link` (แทน `RegistrationGuard`)
- route `/staff/*` ต้องเป็น staff/admin, `/admin/*` ต้องเป็น admin — **backend ตรวจซ้ำทุกครั้ง** อย่าพึ่ง guard ฝั่งหน้าเว็บ
- route `/staff/special*` ต้องมีฝ่าย `ACTIVITY` หรือเป็น admin

## 5. แผนผังหน้าจอ ↔ route ↔ API

### 5.0 เริ่มต้น (Section 0)
| Figma | node | Route | API |
|---|---|---|---|
| 0.1 Splash | 11-81 | (ระหว่างโหลด LIFF/session) | `POST /auth/line`, `GET /me` |
| 0.2 ยืนยันตัวตน (กรอกรหัส) | 15-974 | `/link` | `POST /link/preview` |
| 0.3 ยืนยันว่าใช่ตัวเอง | 15-997 | `/link/confirm` | `POST /link/confirm` |
| 0.4 ไม่พบข้อมูล | 15-1028 | `/link` (error state) | 404 `CODE_NOT_FOUND`, 429 `TOO_MANY_ATTEMPTS` |

- ช่องรหัส: ตัวพิมพ์ใหญ่อัตโนมัติ รูปแบบ `CC-XXXXX` ไม่มี O/0/I/1/L
- 429 → แสดงข้อความให้รอ (เวลาที่เหลือจาก `retryAfterSeconds`)

### 5.1 ลูกค่าย (Section 1)
| Figma | node | Route | API |
|---|---|---|---|
| 1.1b หน้าหลัก (ยังไม่ประกาศคณะ) | 69-2128 | `/home` | `GET /me/faculty-results` → `status: "pending"` |
| 1.1 หน้าหลัก (ประกาศคณะแล้ว) | 11-165 | `/home` | `GET /me/faculty-results` → `status: "revealed"`, `GET /groups/me`, `GET /scoreboard`, `GET /special-activities`, `GET /announcements` |
| 1.2 กิจกรรมพิเศษ | 11-274 | `/special` | `GET /special-activities` (แบ่ง "เปิดอยู่ตอนนี้" / "ปิดรับแล้ว") |
| 1.3 ส่งหลักฐาน | 11-383 | `/special/:id/submit` | `POST /special-activities/{id}/submissions` (multipart) |
| 1.4 กลุ่มของฉัน | 12-226 | `/group` | `GET /groups/me` |
| 1.5 ข้อมูลเพื่อน | 47-1159 | `/group/friends/:userId` | `GET /groups/me/members/{userId}` |
| 1.6 ฉัน (อ่านอย่างเดียว + รหัส + QR) | 12-427 | `/me` | `GET /me` |
| 1.7 ฉุกเฉิน (bottom sheet) | 12-532 | overlay | เบอร์พี่กลุ่มจาก `GET /groups/me` |
| 1.8 อันดับกลุ่ม | 50-1019 | `/scoreboard` | `GET /scoreboard` (ถ้า `visible: false` แสดงสถานะ "ซ่อนอันดับ") |

### 5.2 พี่กลุ่ม (Section 2)
| Figma | node | Route | API |
|---|---|---|---|
| 2.1 หน้าหลัก | 13-397 | `/staff` | `GET /staff/home` |
| 2.2 ตารางกิจกรรม | 13-502 | `/staff/schedule?day=2` | `GET /schedule` |
| 2.3 น้องในกลุ่ม | 13-612 | `/staff/my-group` | `GET /staff/my-group/participants` |
| 2.4 ข้อมูลน้อง (อ่านอย่างเดียว) | 13-733 | `/staff/participants/:id` | `GET /directory/participants/{id}` |
| 2.5 สถานะในค่าย · ลูกค่าย | 52-1126 | `/staff/status?type=participant` | `GET /presence?type=participant&groupId&status&q` |
| 2.6 สถานะในค่าย · Staff | 52-1265 | `/staff/status?type=staff` | `GET /presence?type=staff&department&status&q` |
| 2.7 รายชื่อ · น้อง | 53-1211 | `/staff/directory?view=participant` | `GET /directory?type=participant&tags=...` |
| 2.8 รายชื่อ · Staff | 53-1352 | `/staff/directory?view=staff` | `GET /directory?type=staff&department=...` |
| 2.9 รายชื่อ · รวมทั้งค่าย | 54-1314 | `/staff/directory` | `GET /directory?type=all` (+ `mealSummary`) |
| 2.10 ข้อมูล Staff | 54-1432 | `/staff/staff/:id` | `GET /directory/staff/{id}` |
| 2.11 ฉัน (staff) — มีรหัส staff + QR สำหรับเช็คชื่อ | 74-2262 | `/staff/me` | `GET /me` (`staff.staffCode`) |

### 5.3 พี่กิจกรรม (Section 3)
| Figma | node | Route | API |
|---|---|---|---|
| 3.3 หน้าหลัก | 74-2348 | `/staff` | `GET /staff/home` (มี `special` summary) |
| 3.4 ตาราง | 74-2481 | `/staff/schedule` | `GET /schedule` |
| 3.1 กิจกรรมพิเศษ (สร้าง / เปิด-ปิด) | 47-1257 | `/staff/special` | `GET /staff/special-activities`, `POST /staff/special-activities/{id}/open\|close` |
| 3.2 สร้างกิจกรรมพิเศษ | 59-1388 | `/staff/special/new`, `/staff/special/:id/edit` | `POST` / `PATCH /staff/special-activities` |
| 3.5 รายชื่อ | 74-2623 | `/staff/directory` | เหมือน 2.9 |
| 3.6 ฉัน | 74-2808 | `/staff/me` | `GET /me` |

### 5.4 Admin (Section 4)
| Figma | node | Route | API |
|---|---|---|---|
| 4.10 หน้าหลัก (ปุ่มลัด: เช็คชื่อ น้อง/staff / อัปเดตสถานะ / ให้คะแนน / ประกาศ) | 65-1400 | `/admin` | `GET /admin/dashboard` |
| 4.11 ตาราง (แก้ไขได้) | 65-1519 | `/admin/schedule` | `GET /admin/activities` |
| 4.12 ทุกกลุ่ม | 65-1631 | `/admin/groups` | `GET /admin/groups` |
| 4.1 จัดการ (ค้นหา + 3 หมวด) | 14-714 | `/admin/manage` | `GET /admin/search?q=` |
| 4.2 คิวตรวจหลักฐาน | 14-876 | `/admin/evidence` | `GET /admin/submissions?status=pending` |
| 4.3 ตรวจหลักฐาน | 14-992 | `/admin/evidence/:id` | `GET /admin/submissions/{id}`, `POST .../approve\|reject\|allow-resubmit` |
| 4.4 เช็คชื่อ · ลูกค่าย | 45-1348 | `/admin/checkin` | `POST /admin/checkins`, `GET /admin/checkin-rounds/current` |
| 4.4b เช็คชื่อ · Staff | 174-2502 | `/admin/checkin?type=staff` | `POST /admin/checkins` (รหัส `ST-`), `GET /admin/checkin-rounds/{id}/missing?type=staff` |
| 4.5 สถานะในค่าย (แก้ไขได้) | 52-1415 | `/admin/status` | `GET /presence` |
| 4.6 แก้ไขสถานะ (sheet) | 52-1561 | overlay | `POST /admin/presence` |
| 4.7 ให้คะแนนกลุ่ม | 64-1267 | `/admin/scores/new` | `GET /admin/groups` |
| 4.8 ยืนยันการให้คะแนน | 64-1391 | `/admin/scores/confirm` | `POST /admin/score-batches` |
| 4.9 ประวัติคะแนน | 64-1442 | `/admin/scores/history` | `GET /admin/scores`, `POST /admin/scores/{id}/reverse`, `PATCH /admin/settings` |
| 4.31 ปรับคะแนนกลุ่มโดยตรง (แก้คะแนนที่ให้ผิด ไม่ผูกกิจกรรม) | 79-2452 | `/admin/scores/adjust?groupId=` | `POST /admin/groups/{id}/score-adjustments` |
| 4.29 ผลคณะของน้อง | 69-2228 | `/admin/faculty` | `GET /admin/faculty-results`, `PUT /admin/faculty-reveal`, `POST /admin/faculty-reveal/now` |
| 4.30 แก้ผลคณะรายคน | 69-2363 | `/admin/faculty/:participantId` | `PUT /admin/faculty-results/{participantId}` |
| 4.13 จัดการกิจกรรม (พิเศษของทุกคน) | 65-1724 | `/admin/activities?tab=special` | `GET /admin/special-activities`, `POST .../extend`, `DELETE` |
| 4.14 เพิ่ม/แก้กิจกรรมหลัก | 65-1840 | `/admin/activities/main/:id` | `POST/PATCH/DELETE /admin/activities` |
| 4.15 ประกาศ | 65-1946 | `/admin/announcements` | `GET /admin/announcements` |
| 4.16 เขียนประกาศ | 65-2025 | `/admin/announcements/new` | `POST /admin/announcements` |
| 4.17 คนและกลุ่ม | 66-1626 | `/admin/people` | `GET /admin/groups` |
| 4.18 รายละเอียดกลุ่ม | 66-1741 | `/admin/groups/:id` | `GET /admin/groups/{id}`, `PUT .../mentor`, `POST /admin/participants/{id}/move` |
| 4.19 นำเข้าข้อมูล (Excel) | 66-1838 | `/admin/import` | `POST /admin/imports/preview`, `POST /admin/imports/{id}/commit` |
| 4.20 บัญชีและสิทธิ์ | 66-1957 | `/admin/accounts` | `GET /admin/users` |
| 4.21 แก้ไขบัญชี | 66-2072 | `/admin/accounts/:userId` | `PATCH /admin/users/{id}`, `POST .../unlink-line` |
| 4.22 รายชื่อทั้งค่าย (แก้ไขได้) | 66-2174 | `/admin/directory` | `GET /directory` |
| 4.23 แก้ไขข้อมูลน้อง | 66-2363 | `/admin/participants/:id/edit` | `GET/PATCH /admin/participants/{id}`, `POST .../regenerate-code` |
| 4.24 รายงานและส่งออก | 66-2488 | `/admin/reports` | `GET /admin/reports/{type}?format=xlsx` |
| 4.25 ดูในมุมมองของ role | 67-1943 | `/admin/view-as` | `POST /admin/view-as`, `DELETE /admin/view-as` |
| 4.26 บันทึก (log) | 67-2024 | `/admin/audit` | `GET /admin/audit` |
| 4.27 ตั้งค่าค่าย | 67-2137 | `/admin/settings` | `GET/PATCH /admin/settings` |
| 4.28 ปิดค่าย | 67-2253 | `/admin/close` | `POST /admin/camp/close` |

## 6. พฤติกรรมสำคัญที่ต้องทำให้ตรง

**เวลา (ห้ามใช้นาฬิกาเครื่องตัดสิน)**
- ทุก response มี `meta.serverTime` → เก็บ `offset = serverTime - Date.now()` ใน context แล้วใช้ `now() = Date.now() + offset` สำหรับนับถอยหลัง/แสดง "อีก 25 นาที"
- `client.ts` ตอนนี้คืนแค่ `payload.data` → ต้องอ่าน `payload.meta?.serverTime` ด้วย

**การรีเฟรชข้อมูล (TanStack Query)**
- กิจกรรมพิเศษ, คิวหลักฐาน, สถานะในค่าย, dashboard: `refetchInterval: 30_000` + `refetchOnWindowFocus: true`
- ผลคณะ (`/me/faculty-results`): ตอน `status: "pending"` ถ้ามี `revealAt` ให้ตั้ง timer ไปรีเฟรชตอนถึงเวลา (ตาม server time) — **ห้ามซ่อน/โชว์เองฝั่งหน้าเว็บ** backend จะไม่ส่งผลมาจนกว่าจะถึงเวลา
- หลัง mutation ให้ invalidate query ที่เกี่ยวข้อง (เช่น ให้คะแนน → `scoreboard`, `admin/scores`, `admin/groups`)

**การ์ดผลคณะ (1.1 / 1.1b)** — อยู่ใต้คำทักทาย บนสุดของหน้าหลัก
- `pending` → การ์ดพื้น mint ไอคอน hourglass ข้อความ "ทีมจัดค่ายจะเปิดให้ดูในวันประกาศผล รอติดตามนะ" + ช่อง ??? 3 ช่อง
- `revealed` → ป้าย "ประกาศแล้ว" + คณะที่ 1–3 เรียงตามลำดับ + "ประกาศโดยทีมจัดค่าย · {revealedAt}"
- `revealed` แต่น้องไม่มีผล (`results: null`) → ข้อความ "ติดต่อพี่กลุ่ม" (ดีไซน์ยังไม่มี — ใช้การ์ด note)

**กิจกรรมพิเศษ**
- ลูกค่าย: แสดงเฉพาะที่ backend ส่งมา (open + closed) แยกส่วน "เปิดอยู่ตอนนี้" / "ปิดรับแล้ว"; ปุ่มส่งหลักฐานโชว์เมื่อ `status: open` และกลุ่มยังไม่ส่ง (`mySubmission == null` หรือ `canResubmit`)
- หลักฐานมีแค่ **รูปภาพ / ข้อความ** (ไม่มีวิดีโอ) ตาม `evidenceTypes` ของกิจกรรม
- ฟอร์มสร้าง (3.2): ระยะเวลาปิดรับเป็น **ชั่วโมง + นาที** → ส่งเป็น `durationMinutes`; ใต้ช่องแสดง "ถ้าเปิดตอน HH:MM จะปิดรับเวลา HH:MM"; ปุ่ม "บันทึกเก็บไว้ (ยังไม่เปิด)" = `status: draft`, "บันทึกและเปิดให้น้องเห็นทันที" = สร้างแล้วเรียก `/open`

**ให้คะแนน (4.7)** — **พิมพ์ตัวเลขอย่างเดียว** (ไม่มีปุ่ม +/−)
- ช่องรับจำนวนเต็ม อนุญาตเครื่องหมายลบ (หักคะแนน) เว้นว่าง = ไม่ส่งกลุ่มนั้น
- ปุ่ม "ตรวจสอบก่อนบันทึก (N กลุ่ม)" นับเฉพาะช่องที่ไม่ว่างและไม่ใช่ 0 → 4.8 สรุป → `POST /admin/score-batches`
- ถ้า `scoresLocked` ให้ปิดทุกช่องและแสดงเหตุผล

**ปรับคะแนนกลุ่มโดยตรง (4.31)** — สำหรับแก้คะแนนที่ให้ผิด ไม่ต้องเลือกกิจกรรม
- เข้าได้จากปุ่ม "ปรับคะแนนรวมของกลุ่มโดยตรง" ใน 4.9 และ chip "ปรับคะแนน" ใน 4.18
- เลือกกลุ่ม → แสดงคะแนนรวมตอนนี้ → พิมพ์ **คะแนนรวมใหม่** (หรือสลับเป็นพิมพ์จำนวน +/-) → แสดงส่วนต่างที่จะบันทึก → **เหตุผลต้องกรอก**
- ส่ง `expectedTotal` (คะแนนรวมที่เห็นตอนเปิดหน้า) ไปด้วย ถ้า backend ตอบ `409 TOTAL_CHANGED` ให้โหลดคะแนนใหม่แล้วให้ยืนยันอีกครั้ง

**สถานะในค่าย**
- ตัวกรอง: ลูกค่าย → กลุ่ม + สถานะ (ทั้งหมด / อยู่ในค่าย / ออกชั่วคราว / ออกจากค่ายแล้ว / ยังไม่มา); Staff → ฝ่าย + สถานะ
- การ์ดตัวเลขด้านบนเป็นสรุปจาก `GET /presence` (`summary`)
- staff ดูอย่างเดียว (ไม่มีปุ่มแก้ไข); admin กด "แก้ไข" → sheet 4.6 — "ออกชั่วคราว" และ "ออกจากค่ายแล้ว" **ต้องมีหมายเหตุ**

**รายชื่อ (directory)**
- รายการ **ไม่แสดงเบอร์** — เบอร์และผู้ติดต่อฉุกเฉินอยู่ในหน้ารายละเอียดเท่านั้น (เปิดหน้ารายละเอียด = backend บันทึก log)
- ตัวกรอง (tags): `halal`, `vegetarian`, `seafood_allergy`, `nut_allergy`, `food_allergy`, `medical_condition`, `drug_allergy` + `department` (staff)
- staff ไม่เห็นรหัสประจำตัวน้อง

**เช็คชื่อ (4.4 / 4.4b)** — เช็คทั้งลูกค่ายและ **staff** ในหน้าเดียว สลับด้วย segmented ลูกค่าย | Staff; staff แสดง QR + รหัส `ST-XXXXX` ในหน้า "ฉัน" (2.11 / 3.6) ให้ admin สแกน; เช็คสำเร็จแล้วสถานะในค่ายเป็น "อยู่ในค่าย" อัตโนมัติ

**ดูในมุมมองของ role (4.25)** — ระหว่างดู ให้แสดงแถบชมพูเข้มบนสุด "กำลังดูแบบ: {ชื่อ} ({role}) · ออก" และปิดปุ่มที่เป็นการแก้ไขทั้งหมด (backend ก็จะปฏิเสธ `403 READ_ONLY_IMPERSONATION`)

**ข้อความ error** — ใช้ `error.code` จาก backend แปลเป็นไทยในที่เดียว (เช่น `CODE_NOT_FOUND`, `TOO_MANY_ATTEMPTS`, `ACTIVITY_CLOSED`, `ALREADY_SUBMITTED`, `SCORES_LOCKED`, `NOTE_REQUIRED`, `FORBIDDEN`)

## 7. ลำดับงานที่แนะนำ

1. Tokens + ฟอนต์ + คอมโพเนนต์พื้นฐาน (ข้อ 2–3) และอ่าน `meta.serverTime` ใน `client.ts`
2. ลบ Registration / Buddy, ทำ `/link` (0.2–0.4) และ guard ใหม่
3. Shell 4 แบบ + `resolveRole`
4. ลูกค่าย (1.x) — ใช้ mock ได้ก่อน (`tools/mock-api.mjs` ต้องเพิ่ม route ตาม `openapi.yaml`)
5. พี่กลุ่ม / พี่กิจกรรม (2.x, 3.x)
6. Admin (4.x) — เริ่มจาก 4.10, 4.4, 4.5/4.6, 4.7–4.9 ที่ใช้บ่อยระหว่างค่าย
7. อัปเดต Rich Menu (`rich-menu.html`, `tools/publish-rich-menu.mjs`) — เอา `/buddy` ออก, ลูกค่ายใช้ `/home`, `/special`, `/scoreboard`, `/group`, `/me`

## 8. ข้อมูลตัวอย่างใน Figma

ชื่อคน ชื่อกลุ่ม คณะ วันที่ เบอร์โทร และคอลัมน์ Excel ใน Figma เป็น**ข้อมูลสมมติ** ใช้ดูเลย์เอาต์เท่านั้น

## 9. ยังรอยืนยัน (อาจกระทบ UI)

- พี่ที่อยู่ทั้งฝ่ายกลุ่มและฝ่ายกิจกรรม ใช้แท็บแบบไหน
- ผลคณะ: ต้องแสดงรายละเอียดเพิ่ม (วัน เวลา สถานที่) ไหม / พี่กลุ่มเห็นผลของน้องไหม / ซ่อนผลกลับได้ไหม
- กิจกรรมพิเศษ: ต้องมี "ปิดรับตามเวลาที่กำหนด" ไหม / พี่กิจแก้กิจกรรมของคนอื่นได้ไหม
- ฝ่ายสวัสดิการ/พยาบาลเห็นหน้ารายชื่อไหม
- เช็คชื่อกี่รอบต่อวัน
