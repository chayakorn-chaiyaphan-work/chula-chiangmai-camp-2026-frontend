const { chromium } = require("playwright"),
  { spawn, spawnSync } = require("child_process"),
  assert = require("node:assert/strict");
// Suites mutate mock state and install route overrides. Give each a fresh server.
const suites = ["roles", "admin", "smoke", "extended", "rounds", "reset", "images", "refresh"];
if (!process.env.QA_SUITE) {
  for (const suite of suites) {
    const result = spawnSync(process.execPath, [__filename], {
      env: { ...process.env, QA_SUITE: suite }, stdio: "inherit", windowsHide: true,
    });
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
  process.exit(0);
}
assert(suites.includes(process.env.QA_SUITE));
process.env.MOCK_PORT = "8795";
const mock = spawn(process.execPath, ["tools/mock-api.mjs"], {
  windowsHide: true,
  stdio: ["ignore", "ignore", "inherit"],
});
process.env.VITE_BACKEND_PROXY_TARGET = "http://127.0.0.1:8795";
process.env.VITE_API_BASE_URL = "/api";
process.env.VITE_LIFF_ID = "";
const base = "http://127.0.0.1:5192";
(async () => {
  let vite, browser;
  try {
    vite = await (
      await import("vite")
    ).createServer({
      server: { host: "127.0.0.1", port: 5192, strictPort: true },
      logLevel: "error",
    });
    await vite.listen();
    await new Promise((resolve) => setTimeout(resolve, 350));
    assert.equal(mock.exitCode, null, "Mock server failed to start");
    browser = await chromium.launch({
      headless: true,
      executablePath: process.env.CHROMIUM_PATH,
    });
    for (const width of [1440, 375]) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        isMobile: width < 600,
        hasTouch: width < 600,
      });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      const faults = [];
      page.on("pageerror", (e) => faults.push(e.message));
      await context.addInitScript(() => {
        window.EventSource = class {
          constructor() {
            window.events = this;
          }
          close() {}
        };
      });
      await context.route("**/*", (r) =>
        r.request().url().startsWith(base) ||
        r.request().url().startsWith("blob:")
          ? r.continue()
          : r.abort(),
      );
      const role = async (value) =>
        context.addCookies([{ name: "mock_role", value, url: base }]);
      const go = async (path) => {
        console.log(width, path);
        await page.goto(base + path, { waitUntil: "domcontentloaded" });
        await page.waitForSelector("h1", { timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(175);
        const w = await page.evaluate(
          () => document.documentElement.scrollWidth,
        );
        assert(w <= width + 1, path + " overflow " + w);
      };
      const body = () => page.locator("body").innerText();
      await role("admin");

      const check = async (...patterns) => {
        const text = await body();
        for (const p of patterns)
          assert(
            text.includes(p),
            page.url() + " missing " + p + " " + text.slice(-150),
          );
      };
      if (process.env.QA_SUITE === "refresh") {
        await role("participant");
        await go("/home");
        await page.waitForLoadState("networkidle");
        const paths = [];
        page.on("request", req => paths.push(new URL(req.url()).pathname));
        const refreshed = page.waitForResponse("**/api/groups/me");
        await page.evaluate(() => window.events.onmessage({ data: "scores" }));
        await refreshed;
        assert(!paths.some(path => ["/api/special-activities", "/api/me/faculty-results", "/api/announcements"].includes(path)));
        await role("mentor");
        await go("/staff/directory");
        await page.waitForLoadState("networkidle");
        paths.length = 0;
        const searched = page.waitForResponse("**/api/directory*");
        await page.locator("input").first().pressSequentially("abcdef", { delay: 65 });
        await searched;
        assert.equal(paths.filter(path => path === "/api/directory").length, 1);
      }
      if (process.env.QA_SUITE === "roles") {
        const click = async (label) =>
          page.getByText(label, { exact: true }).last().click();
        const view = async (path, ...words) => {
          await go(path);
          await check(...words);
        };
        const field = page.locator("input").first();
        const fake = (path, data) =>
          page.route("**/api" + path, (r) => r.fulfill({ json: { data } }));

        // TC1–19 onboarding and session transitions
        await role("unlinked");
        await view("/", "ยืนยันตัวตนครั้งแรก", "หารหัสไม่เจอ");
        assert.equal(await page.locator('a[href="https://line.me/R/oaMessage/%40944zwqfc/"]').count(), 1);
        const validate = page.locator("button[type=submit]");
        for (const code of ["", "NO01", "N000"]) {
          await field.fill(code);
          assert(await validate.isDisabled());
        }
        for (const code of ["N999", "N998", "N997"]) {
          await field.fill(code);
          await validate.click();
          await page.getByText("ลองอีกครั้ง", { exact: true }).waitFor();
        }
        for (const code of ["n001", " N001 "]) {
          await field.fill(code);
          assert.equal(await field.inputValue(), "N001");
          await validate.click();
          await click("ไม่ใช่ กรอกใหม่");
        }
        await field.fill("N001");
        await validate.click();
        await click("ใช่ ฉันเอง เริ่มใช้งาน");
        await page.waitForURL(base + "/home");
        await role("participant");
        await view(
          "/home",
          "???",
          "คะแนน",
          "พี่กลุ่ม",
          "กิจกรรมพิเศษ",
          "ประกาศ",
        );
        assert((await page.locator("a[href^='tel:']").count()) > 0);
        await page
          .locator("a[href='/scoreboard']")
          .filter({ hasText: "ดูอันดับทั้งหมด" })
          .first()
          .click();
        await page.waitForURL(base + "/scoreboard");
        await page.goBack();
        await page.waitForURL(base + "/home");
        await fake("/me/faculty-results", {
          status: "revealed",
          results: { faculty1: "QA-A", faculty2: "QA-B", faculty3: "QA-C" },
        });
        await view("/home", "QA-A", "QA-B", "QA-C");
        await fake("/me/faculty-results", {status:"revealed",results:{faculty1:"QA-updated"}});
        await page.evaluate(() => window.events.onmessage());
        await page.getByText("คณะQA-updated", {exact:true}).waitFor();
        await page.route("**/api/me", async r => {
          const res = await r.fetch();
          const json = await res.json();
          json.data.features.specialActivities = false;
          await r.fulfill({json});
        });
        for (const url of ["/special","/special/blocked/submit"]) {
          await go(url);
          await page.waitForURL(base + "/home");
          assert.equal(await page.locator("a[href='/special']").count(), 0);
        }
        await page.unroute("**/api/me");
        await view("/special", "เปิดอยู่", "ปิดรับ");
        for (const [status, prior] of [
          ["open", "pending"],
          ["open", "rejected"],
          ["closed", null],
        ]) {
          await fake("/special-activities/blocked", {
            id: "blocked",
            title: "QA",
            status,
            mySubmission: prior ? { status: prior, canResubmit: false } : null,
          });
          await view(
            "/special/blocked/submit",
            prior ? "ส่งหลักฐานกิจกรรมนี้แล้ว" : "กิจกรรมนี้ปิดรับแล้ว",
          );
          assert.equal(await page.locator("input[type=file]").count(), 0);
        }
        await view("/scoreboard", "อันดับกลุ่ม", "กลุ่มของน้อง");
        await fake("/scoreboard", {
          visible: true,
          entries: [1, 2].map((i) => ({
            group: { id: "g" + i, name: "Tie" + i },
            totalScore: 555,
            rank: 1,
          })),
        });
        await page.evaluate(() => window.events.onmessage());
        await page.getByText(/Tie1/).first().waitFor();
        await check("Tie2", "555");
        await fake("/scoreboard", { visible: false, entries: [] });
        await page.evaluate(() => window.events.onmessage());
        await page.getByText("ซ่อนอันดับอยู่", { exact: true }).waitFor();
        await page.unroute("**/api/scoreboard");
        await view("/group", "เพื่อนในกลุ่ม", "พี่กลุ่ม");
        await page.locator("a[href*='/group/friends/']").first().click();
        await page.waitForURL("**/group/friends/*");
        await page.waitForTimeout(350);
        assert(!page.url().endsWith("/undefined"));
        assert(!/เบอร์ฉุกเฉิน|แพ้ยา|โรคประจำตัว/.test(await body()));
        await view("/me", "N001", "QR", "ข้อมูลส่วนตัว");
        assert.equal(await page.locator("input").count(), 0);
        for (const r of ["participant", "mentor", "activity", "staff"]) {
          await role(r);
          await go("/admin");
          assert(!page.url().includes("/admin"));
        }
        await role("mentor");
        await view("/staff", "น้องในกลุ่ม", "ต้องระวัง", "กิจกรรมถัดไป", "กิจกรรมพิเศษของกลุ่ม");
        assert(!(await body()).includes("undefined"));
        await fake("/staff/home", {nextActivity:{name:"QA-next", startsAt:"2026-12-25T20:00:00Z", endsAt:"2026-12-25T21:00:00Z"}});
        await view("/staff","QA-next");
        assert.equal(await page.locator("a[href='/staff/schedule?date=2026-12-26']").count(),1);
        await page.unroute("**/api/staff/home");
        const at = (min) => new Date(Date.now() + min * 60000).toISOString();
        await fake(
          "/schedule",
          [-3, 6, 1440].map((m, i) => ({
            name: "Reminder" + i,
            id: "r" + i,
            startsAt: at(m),
            endsAt: at(m + 8),
            campDay: i === 2 ? 2 : 1,
            status: "published",
          })),
        );
        await view(
          "/staff/schedule",
          "วันที่ 1",
          "วันที่ 2",
          "ฝ่ายของฉัน",
          "กำลังจัด",
          "เริ่มในอีก",
        );
        await click("ปิดเตือน");
        assert(!(await body()).includes("เริ่มในอีก"));
        await page.unroute("**/api/schedule");
        await role("admin");
        await fake("/special-activities", []);
        await fake("/admin/activities", [
          ["mini", "25", "10:15", "draft"],
          ["test", "20", "09:25", "published"],
          ["reg", "25", "08:45", "draft"],
        ].map(([name, day, time, status]) => ({
          id: name, name, campDay: 0, status,
          startsAt: `2026-12-${day}T${time}:00+07:00`,
          endsAt: `2026-12-${day}T11:00:00+07:00`,
          responsibleDepartments: [],
        })));
        for (const path of ["/admin/schedule", "/admin/activities"]) {
          await view(path, "20 ธ.ค.", "25 ธ.ค.");
          const times = page.locator(".timeline-time");
          await page.locator(".schedule-days button").filter({ hasText: "20 ธ.ค." }).click();
          await times.filter({hasText:"09:25"}).waitFor();
          assert.deepEqual(await times.allTextContents(), ["09:25"]);
          await page.locator(".schedule-days button").filter({ hasText: "25 ธ.ค." }).click();
          await times.filter({hasText:"08:45"}).waitFor();
          assert.deepEqual(await times.allTextContents(), ["08:45", "10:15"]);
          await page.locator(".schedule-card").first().click();
          await page.getByRole("dialog").waitFor();
        }
        await view("/admin/activities/main/reg", "วันที่ของค่าย");
        assert.equal(await page.locator('input[type="date"]').inputValue(), "2026-12-25");
        assert(!(await body()).includes("วันที่ไม่ตรง"));
        await page.unroute("**/api/admin/activities");
        await page.unroute("**/api/special-activities");
        await role("mentor");
        await view("/staff/my-group", "คนในกลุ่ม", "ต้องระวัง", "น้องมายด์");
        await check("พี่พิม", "พี่เมฆ", "พี่กลุ่มคนอื่น (2)");
        assert(!(await body()).includes("พี่มิ้นท์"));
        assert(!(await body()).includes("พี่บอส"));
        await page.locator('a[href*="/staff/my-group/staff/s11"]').first().click();
        await page.getByText("ข้อมูล Staff", { exact: true }).first().waitFor();
        await page.locator('nav a[href="/staff/scoreboard"]').click();
        await page.getByText("กลุ่มของเรา", { exact: true }).waitFor();
        await view("/staff/my-group", "น้องมายด์");
        await field.fill("เจได");
        await page.waitForTimeout(450);
        await check("เจได");
        assert(!(await body()).includes("มายด์"));
        await field.fill("");
        await click("ต้องระวัง");
        await page.waitForURL("**/staff/my-group?attention=1");
        await page.getByText("พี่กลุ่มคนอื่น", { exact: false }).waitFor({ state: "hidden" });
        await page.getByText("แพ้ยา", { exact: true }).first().waitFor();
        assert(!(await body()).includes("พี่กลุ่มคนอื่น"));
        await view(
          "/staff/participants/p1",
          "ดูได้อย่างเดียว",
          "สุขภาพ",
          "ฉุกเฉิน",
        );
        assert((await page.locator("a[href^='tel:']").count()) > 0);
        await view("/staff/status", "ลูกค่าย", "อยู่ในค่าย", "ยังไม่มา");
        await click("Staff");
        await field.fill("มิ้นท์");
        await page.waitForTimeout(450);
        await check("มิ้นท์");
        await view(
          "/staff/directory",
          "รวมทั้งค่าย",
          "อาหารต่อมื้อ",
          "มังสวิรัติ",
        );
        await page
          .getByText(/อิสลาม/)
          .first()
          .click();
        await click("ล้างตัวกรอง");
        await click("Staff");
        await view("/staff/staff/s2", "ดูได้อย่างเดียว");
        await view("/staff/me", "P002", "พี่กลุ่ม", "QR", "วันที่ผูก LINE");
        await role("activity");
        await view("/staff", "กิจกรรม");
        await page.locator('nav a[href="/staff/scoreboard"]').click();
        await page.getByText("อันดับกลุ่ม", { exact: true }).first().waitFor();
        await view("/staff/special", "ฉบับร่าง", "เปิดอยู่", "ปิดแล้ว");
        await go("/staff/special/new");
        const nums = page.locator("input[type=number]");
        await nums.nth(0).fill("0");
        await nums.nth(1).fill("0");
        await click("รูปภาพ");
        await click("บันทึกและเปิดให้น้องเห็นทันที");
        await check(
          "กรอกชื่อกิจกรรม",
          "กรอกคะแนน",
          "ระยะเวลาต้องมากกว่า 0",
          "เลือกอย่างน้อย",
        );
        await click("รูปภาพ");
        await nums.nth(0).fill("5");
        await nums.nth(1).fill("1");
        const title = "QA activity " + width;
        await field.fill(title);
        await click("บันทึกเก็บไว้ (ยังไม่เปิด)");
        await page.waitForURL(base + "/staff/special");
        await page.getByText(title, { exact: true }).first().waitFor();
        const mission = page.locator("section.card").filter({ hasText: title });
        await mission.getByText("แก้ไข", { exact: true }).click();
        await page.getByText(/โบนัสส่งไว/).first().waitFor();
        await field.fill(title + " edited");
        await click("บันทึกเก็บไว้ (ยังไม่เปิด)");
        await mission.getByText("ลบ", { exact: true }).click();
        await click("ลบกิจกรรม");
        await mission.waitFor({ state: "detached" });
        await view("/staff/schedule", "ฝ่ายของฉัน");
        await view("/staff/directory", "รวมทั้งค่าย");
        await view("/staff/me", "QR");
        await role("admin");
      }
      if (process.env.QA_SUITE === "admin") {
        const click = async (label) =>
          page.getByText(label, { exact: true }).last().click();
        const view = async (path, ...words) => {
          await go(path);
          await check(...words);
        };
        const field = page.locator("input:visible").first();
        const disabled = async (label) =>
          assert(
            await page.getByText(label, { exact: true }).last().isDisabled(),
            label,
          );
        await role("admin");
        {
          const button = name => page.getByRole("button",{name,exact:true}).last();
          const tap=async name=>button(name).click();
          const groupName="QA-"+width;
          await go("/admin/people/g1");
          await tap("ลบกลุ่ม");
          await page.getByText(/กรุณาย้ายลูกค่าย/).waitFor();
          assert.equal(await button("ยืนยันลบกลุ่ม").count(),0);
          await tap("ยกเลิก");
          await go("/admin/people");
          await tap("+ เพิ่มกลุ่ม");
          const modal=page.getByRole("dialog");
          await modal.locator("input").first().fill(groupName);
          await modal.locator("input").last().fill(groupName);
          await tap("เพิ่มกลุ่ม");
          await modal.waitFor({state:"hidden"});
          await page.getByText(groupName,{exact:true}).first().click();
          await tap("ลบกลุ่ม");
          await tap("ยกเลิก");
          await tap("ลบกลุ่ม");
          await tap("ยืนยันลบกลุ่ม");
          await page.waitForURL("**/admin/people");
          await page.getByText(groupName,{exact:true}).first().waitFor({state:"hidden"});
          await go("/admin/activities/main/new");
          await page.locator("input:is([type=text],:not([type]))").first().fill(groupName);
          await page.locator("input[type=number]").first().fill("0");
          await page.locator("input[type=date]").fill("2026-12-30");
          await page.locator("input[type=time]").first().fill("09:15");
          await page.locator("input[type=time]").last().fill("10:00");
          await tap("บันทึกกิจกรรม");
          await page.locator(".schedule-days button[aria-pressed=true]").filter({hasText:"30 ธ.ค."}).waitFor();
          await page.locator(".schedule-card").filter({hasText:groupName}).first().click();
          await modal.waitFor();
          await page.keyboard.press("Escape");
          await go("/admin/scores/new");
          const score=page.locator(".score-input").first();
          await score.locator("input").fill("17");
          await score.locator("button").click();
          assert.equal(await score.locator("button").getAttribute("aria-pressed"),"true");
          await score.locator("button").click();
          assert.equal(await score.locator("input").inputValue(),"17");
        }
        await view("/admin", "เช็คชื่อ", "กิจกรรมตอนนี้", "เขียนประกาศ");
        assert(!(await body()).includes("undefined"));
        await view("/admin/manage", "สถานะ LINE OA");
        await field.fill("โควตา");
        await check("สถานะ LINE OA");
        await view("/admin/evidence", "รอตรวจ", "อนุมัติ", "ไม่อนุมัติ");
        await go("/admin/evidence/sub1");
        await disabled("ไม่อนุมัติ");
        await page.locator("textarea:visible").last().fill("QA reject");
        assert(
          await page
            .getByText("ไม่อนุมัติ", { exact: true })
            .last()
            .isEnabled(),
        );
        await view("/admin/checkin", "ยังไม่มา");
        await page.getByLabel("รหัสน้อง").fill("N999");
        await page.waitForTimeout(500);
        await disabled("ยืนยันเช็คชื่อเข้า");
        await view(
          "/admin/status",
          "ออกชั่วคราว",
          "ออกจากค่ายแล้ว",
          "อยู่ในค่าย",
        );
        await go("/admin/scores/new");
        const scores = page.locator(".score-input input");
        await scores.first().fill("abc");
        assert(!/abc/.test(await scores.first().inputValue()));
        await scores.first().fill("10");
        await scores.nth(1).fill("15");
        await page.locator(".score-input button").nth(1).click();
        const review = page.getByText(/ตรวจสอบก่อนบันทึก/).last();
        assert(await review.isDisabled());
        await page.locator("select").first().selectOption({ index: 1 });
        await review.click();
        await check("ยืนยันการให้คะแนน", "15", "10");
        await click("กลับไปแก้ไข");
        assert.equal(await scores.first().inputValue(), "10");
        await view(
          "/admin/scores/history",
          "แสดงอันดับให้น้องเห็น",
          "ล็อกคะแนน",
          "ปรับคะแนนรวม",
        );
        await go("/admin/scores/adjust");
        await page.locator("select").first().selectOption({ index: 1 });
        const adjust = page.locator(".score-input input").last();
        await adjust.fill("500");
        await check("จะบันทึกรายการปรับคะแนน");
        await disabled("บันทึกการปรับคะแนน");
        await click("สลับเป็นพิมพ์จำนวน +/-");
        await adjust.fill("5");
        await check("+5 คะแนน");
        await page.locator("textarea").last().fill("QA");
        assert(
          await page
            .getByText("บันทึกการปรับคะแนน", { exact: true })
            .last()
            .isEnabled(),
        );
        await view("/admin/activities", "กิจกรรมหลัก");
        await go("/admin/activities/main/new");
        await disabled("บันทึกกิจกรรม");
        await page
          .locator("input:is([type=text],:not([type]))")
          .first()
          .fill("QA");
        await page.locator("input[type=time]").first().fill("13:00");
        await page.locator("input[type=time]").last().fill("12:00");
        await check("เวลาสิ้นสุด");
        await disabled("บันทึกกิจกรรม");
        await view("/admin/activities/special", "ขยายเวลา", "แก้ไข", "ลบ");
        await view(
          "/admin/announcements/new",
          "เลือกกลุ่ม",
          "เลือกฝ่าย",
          "ปักหมุดไว้บนสุด",
        );
        await disabled("เผยแพร่ประกาศ");
        await view("/admin/people/g1", "แก้ชื่อกลุ่ม", "เปลี่ยน", "ย้ายกลุ่ม");
        await view("/admin/import", "Excel");
        assert((await page.locator("input[type=file]").count()) > 0);
        await view("/admin/accounts", "ยังไม่ผูก LINE", "ระงับ", "Admin");
        await view("/admin/accounts/s2", "ปลดผูก", "ระงับ", "Admin");
        await view("/admin/directory", "รายชื่อ");
        for (const kind of ["staff", "participant"]) {
          const path = "/directory/" + (kind === "staff" ? "staff" : "participants") + "/photo";
          const pictureUrl = "/test-avatar.svg";
          await page.route("**/test-avatar.svg", r => r.fulfill({
            contentType: "image/svg+xml",
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><circle cx="10" cy="10" r="9"/></svg>',
          }));
          await page.route("**/api" + path, r => r.fulfill({
            json: { data: { id: "photo", nickname: "Photo", pictureUrl } },
          }));
          await go("/admin/directory/" + kind + "/photo");
          await page.waitForFunction(() => document.querySelector('img[src="/test-avatar.svg"]')?.naturalWidth > 0);
        }
        await view(
          "/admin/participants/p1/edit",
          "ออกรหัสใหม่",
          "บันทึกข้อมูล",
        );
        await page.route("**/api/admin/audit?*", r => {
          const cursor = new URL(r.request().url()).searchParams.get("cursor");
          const data = cursor === "log99" ? [{ id: "last", action: "OlderLog" }]
            : Array.from({ length: 100 }, (_, i) => ({ id: "log" + i, action: "view" }));
          return r.fulfill({ json: { data } });
        });
        await view("/admin/audit", "เข้าดูข้อมูล", "การแก้ไข");
        await click("โหลดเพิ่มเติม");
        await page.getByText(/OlderLog/).waitFor();
        await page.unroute("**/api/admin/audit?*");
        await click("การแก้ไข");
        await view("/admin/settings", "กิจกรรมพิเศษ", "ปุ่มฉุกเฉิน");
        await page.locator("input[type=date]").last().fill("2001-01-01");
        await check("วันจบค่ายต้องไม่อยู่ก่อนวันเริ่มค่าย");
        await go("/admin/close");
        await page
          .locator("input:is([type=text],:not([type]))")
          .last()
          .fill("wrong");
        await disabled("ปิดค่ายและปิดระบบ");
        await page
          .locator("input:is([type=text],:not([type]))")
          .last()
          .fill("ปิดค่าย26");
        assert(
          await page
            .getByText("ปิดค่ายและปิดระบบ", { exact: true })
            .last()
            .isEnabled(),
        );
        await view("/admin/faculty", "ตั้งเวลา", "ประกาศตอนนี้เลย", "มีผล");
        if (width < 600) {
          for (const [w, h] of [
            [320, 568],
            [844, 390],
            [390, 844],
            [360, 440],
          ]) {
            await page.setViewportSize({ width: w, height: h });
            await page.goto(base + "/admin/announcements/new");
            const input = page.locator("textarea").last();
            await input.fill("ทดสอบ".repeat(80));
            await input.scrollIntoViewIfNeeded();
            assert(
              await input.evaluate(
                (x) => x.getBoundingClientRect().top < innerHeight,
              ),
            );
            assert(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth + 1,
              ),
            );
          }
          await page.setViewportSize({ width, height: 900 });
        }
      }
      if (process.env.QA_SUITE === "smoke") {
        await role("admin");
        await go("/admin/line");
        await check("@demo", "299", "เชื่อมต่อแล้ว");
        {
          const errors = [];
          page.on("response", (res) => {
            if (res.url().includes("/api/") && res.status() >= 400)
              errors.push(
                "API " + res.status() + " " + new URL(res.url()).pathname,
              );
          });
          for (const [r, paths] of Object.entries({
            admin:
              "/admin /admin/manage /admin/checkin /admin/scores/new /admin/scores/adjust /admin/scores/history /admin/people/g1 /admin/participants/p1/edit /admin/import /admin/announcements/new /admin/announcements /admin/reports /admin/activities /admin/activities/main/new /admin/directory /admin/settings /admin/view-as /admin/status /admin/faculty /admin/accounts /admin/audit /admin/close",
            mentor: "/staff /staff/my-group /staff/directory /staff/schedule",
            activity: "/staff /staff/special /staff/evidence",
            participant: "/home /group /scoreboard /special /me /emergency",
          })) {
            await role(r);
            for (const path of paths.split(" ")) {
              await go(path);
              const content = await body();
              if (
                !content.trim() ||
                (path !== "/emergency" && page.url() !== base + path) ||
                /เกิดข้อผิดพลาด|ไม่พบหน้านี้|โหลดข้อมูลไม่ได้/.test(content)
              )
                errors.push(path + ":" + content.slice(-60));
              if (path === "/admin/checkin") {
                await page.getByLabel("รหัสน้อง").fill("N001");
                await page.waitForTimeout(500);
                console.log("checkin", width, (await body()).slice(-110));
              }
              if (path === "/admin/scores/new") {
                const el = page.locator(".score-input").first();
                await el.locator("button").click();
                await el.locator("input").fill("15");
                assert.equal(await el.locator("button").innerText(), "−");
              }
            }
            console.log("completed", width, r);
          }
          assert.deepEqual(errors, []);
        }
        {
          await role("admin");
          const errors = [];
          page.on("response", (res) => {
            if (res.url().includes("/api/") && res.status() >= 400)
              errors.push(new URL(res.url()).pathname + ":" + res.status());
          });
          const click = async (text) =>
            page.getByText(text, { exact: true }).last().click();
          const unique = "ทดสอบ" + width;
          await go("/admin/checkin");
          await page
            .getByLabel("รหัสน้อง")
            .fill(width === 1440 ? "N017" : "N018");
          await page.getByText("ยืนยันเช็คชื่อเข้า").last().click();
          await page.waitForTimeout(400);
          assert.equal(await page.getByLabel("รหัสน้อง").inputValue(), "");
          await page.getByLabel("สแกน QR").click();
          await page.getByText(/สแกนไม่ได้/).waitFor();
          console.log("Check-in and fallback", width);
          await go("/admin/announcements/new");
          await page.getByLabel("หัวข้อ").last().fill(unique);
          await click("บันทึกฉบับร่าง");
          await page.getByText(unique, { exact: true }).waitFor();
          await page
            .getByText(unique, { exact: true })
            .locator("../..")
            .getByText("แก้ไข / เผยแพร่")
            .click();
          await page.locator("textarea").last().fill("ทดสอบด้วยข้อมูลจำลอง");
          await click("เผยแพร่ประกาศ");
          await page.waitForURL(base + "/admin/announcements");
          console.log("Draft and publish", width);
          await go("/admin/reports");
          await page.getByText("ดูในแอป", { exact: true }).first().click();
          await page.getByText("1 รายการ", { exact: true }).waitFor();
          await go("/admin/participants/p1/edit");
          await page.getByLabel("เบอร์ติดต่อ", { exact: true }).fill("abc");
          await page
            .getByText(/กรุณาระบุเบอร์โทร/)
            .first()
            .waitFor();
          assert(
            await page
              .getByText("บันทึกข้อมูล", { exact: true })
              .last()
              .isDisabled(),
          );
          console.log("reports and phone", width, errors);

          assert.deepEqual(errors, []);
          await go("/admin/announcements/new");
          assert(!(await body()).includes("ส่ง LINE"));
          await page.route("**/api/admin/imports/template?*", (r) =>
            r.fulfill({
              status: 200,
              contentType:
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              body: "test-download",
            }),
          );
          await go("/admin/import");
          const [file] = await Promise.all([
            page.waitForEvent("download"),
            page.getByText("ดาวน์โหลด Excel", { exact: true }).last().click(),
          ]);
          assert(file.suggestedFilename().endsWith(".xlsx"));
          console.log("download", width);
          await go("/admin/view-as");
          await page.getByText("เปิดตัวอย่าง", { exact: true }).first().click();
          await page.waitForURL(base + "/home");
          await page.waitForTimeout(400);
          assert.equal(await page.locator('a[href^="tel:"]').count(), 0);
          await page.getByText("ออก", { exact: true }).last().click();
          await page.waitForURL(base + "/admin/view-as");
          console.log("preview", width);
          await role("participant");
          await page.route("**/api/special-activities/qa", (r) =>
            r.fulfill({
              json: {
                data: {
                  id: "qa",
                  title: "QA".repeat(90),
                  status: "open",
                  evidenceTypes: ["TEXT", "IMAGE"],
                  points: 1,
                },
              },
            }),
          );
          await go("/special/qa/submit");
          const send = page.getByText("ส่งหลักฐานของกลุ่ม", { exact: true });
          assert(await send.isDisabled());
          const upload = page.locator("input[type=file]");
          assert.equal(await upload.getAttribute("accept"), "image/*");
          for (const [name, mimeType, size] of [
            ["file.txt", "text/plain", 4],
            ["large.jpg", "image/jpeg", 10485761],
          ]) {
            await upload.setInputFiles({
              name,
              mimeType,
              buffer: Buffer.alloc(size),
            });
            await check("ไม่เกิน 10 MB");
            assert(await send.isDisabled());
          }
          await upload.setInputFiles({
            name: "cam.heic",
            mimeType: "image/heic",
            buffer: Buffer.from("fixture"),
          });
          assert(await send.isEnabled());
          await page.getByLabel("ลบรูปที่ 1").click();
          await page.locator("textarea").fill("retained");
          await page.locator("input[type=file]").setInputFiles({
            name: "test.png",
            mimeType: "image/png",
            buffer: Buffer.from(
              "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDUQAAAAASUVORK5CYII=",
              "base64",
            ),
          });
          await context.setOffline(true);
          await send.click();
          await page.getByText(/เชื่อมต่อไม่ได้/).waitFor();
          assert.equal(await page.locator("textarea").inputValue(), "retained");
          assert(await send.isEnabled());
          await context.setOffline(false);
          console.log("offline retry", width);
          let sent = 0;
          await page.route(
            "**/api/special-activities/qa/submissions",
            async (r) => {
              sent++;
              await r.fulfill({ json: { data: { id: "test" } } });
            },
          );
          await send.dblclick();
          await page.waitForURL(base + "/special");
          assert.equal(sent, 1);
        }
      }
      if (process.env.QA_SUITE === "extended") {
        if (width === 375) {
          await role("unlinked");
          await go("/home");
          await check("ยืนยันตัวตนครั้งแรก");
          const deny = (status, code) => (r) =>
            r.fulfill({ status, json: { error: { code, message: code } } });
          await page.route(
            "**/api/link/preview",
            deny(409, "CODE_ALREADY_LINKED"),
          );
          await page.locator("input").first().fill("N002");
          await page.locator("button[type=submit]").click();
          await page
            .getByText(/รหัสนี้ถูกผูก/)
            .first()
            .waitFor();
          await page.unroute("**/api/link/preview");
          for (const [roleName, code] of [
            ["mentor", "P002"],
            ["activity", "P001"],
            ["admin", "P010"],
          ]) {
            await role(roleName);
            const profile = await (
              await context.request.get(base + "/api/me")
            ).json();
            await role("unlinked");
            await go("/link");
            await page.route("**/api/link/preview", (r) =>
              r.fulfill({
                json: { data: { nickname: roleName, maskedCode: "P**" } },
              }),
            );
            await page.route("**/api/link/confirm", (r) =>
              r.fulfill({ json: profile }),
            );
            await page.locator("input").first().fill(code);
            await page.locator("button[type=submit]").click();
            await page.getByText("ส่งคำขอผูกบัญชี", { exact: true }).click();
            await page.waitForURL(
              base + (roleName === "admin" ? "/admin" : "/staff"),
            );
            await page.unroute("**/api/link/preview");
            await page.unroute("**/api/link/confirm");
          }
          await page.route("**/api/me", deny(403, "SUSPENDED"));
          await go("/home");
          await page.getByText("เข้าสู่ระบบไม่สำเร็จ").waitFor();
          await page.unroute("**/api/me");
          await role("participant");
          await page.route(
            "**/api/groups/me/members/other",
            deny(404, "NOT_FOUND"),
          );
          await go("/group/friends/other");
          assert(!(await body()).includes("น้องต้นกล้า"));
          await page.route("**/api/me", async (r) => {
            await new Promise((resolve) => setTimeout(resolve, 650));
            await r.continue();
          });
          await go("/home");
          await check("น้องต้นกล้า");
          await page.evaluate(() =>
            window.scrollTo(0, document.body.scrollHeight),
          );
          assert(
            await page
              .locator("nav:visible")
              .first()
              .evaluate(
                (x) => x.getBoundingClientRect().bottom <= innerHeight + 1,
              ),
          );
          await page.unroute("**/api/me");
          await role("admin");
          await go("/admin/reports");
          await page.route("**/api/admin/reports/*?format=xlsx", (r) =>
            r.fulfill({
              body: "sample",
              contentType:
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            }),
          );
          const [report] = await Promise.all([
            page.waitForEvent("download"),
            page.getByText("ดาวน์โหลด Excel", { exact: true }).first().click(),
          ]);
          assert(report.suggestedFilename().endsWith(".xlsx"));
          await go("/admin/import");
          const upload = async (name) =>
            page
              .locator("input[type=file]")
              .first()
              .setInputFiles({
                name,
                mimeType: "text/csv",
                buffer: Buffer.from("nickname\nTest"),
              });
          await upload("bad.csv");
          await page
            .getByText(/ดอยสุเทป/)
            .first()
            .waitFor();
          await page.route(
            "**/api/admin/imports/preview",
            deny(422, "VALIDATION_FAILED"),
          );
          await upload("bad.txt");
          await page.waitForTimeout(350);
          assert(!(await body()).includes("ดอยสุเทป"));
          await page.route("**/api/admin/imports/preview", (r) =>
            r.fulfill({
              json: {
                data: {
                  importId: "qa",
                  total: 1,
                  toCreate: 1,
                  toUpdate: 0,
                  errors: [],
                },
              },
            }),
          );
          await page.route("**/api/admin/imports/qa/commit", (r) =>
            r.fulfill({ json: { data: { imported: 1 } } }),
          );
          for (const path of [
            "/admin/import",
            "/admin/import?type=faculty_results",
          ]) {
            await go(path);
            await upload("valid.csv");
            await page.getByText("นำเข้า 1 แถว", { exact: true }).click();
            await page
              .getByText(/นำเข้าแล้ว/)
              .first()
              .waitFor();
          }
        }

        if (width === 375) {
          await role("admin");
          await page.route("**/src/lib/liff.ts*", (r) =>
            r.fulfill({
              contentType: "application/javascript",
              body: 'export async function initLiff(){return {isApiAvailable:()=>true,scanCodeV2:async()=>({value:"N016"})}}',
            }),
          );
          await go("/admin/checkin");
          await page.getByLabel("สแกน QR").click();
          await page.waitForFunction(
            () => document.querySelector("input")?.value === "N016",
            null,
            { timeout: 4000 },
          );
          await page.unroute("**/src/lib/liff.ts*");
          await role("participant");
          await page.route("**/api/special-activities", (r) =>
            r.fulfill({
              json: {
                data: [
                  {
                    id: "reject",
                    title: "QA",
                    status: "open",
                    mySubmission: {
                      status: "rejected",
                      rejectReason: "QA reason",
                      canResubmit: false,
                    },
                  },
                ],
              },
            }),
          );
          await go("/special");
          await check("QA reason");
          await page.unroute("**/api/special-activities");
          await role("admin");
          await go("/admin/announcements/new");
          await page.getByLabel("หัวข้อ").last().fill("Only campers");
          await page.locator("textarea").last().fill("Test");
          await page.getByText("ลูกค่าย", { exact: true }).last().click();
          await page.getByLabel("ปักหมุด", { exact: true }).last().click();
          const req = page.waitForRequest(
            (req) =>
              req.method() === "POST" &&
              req.url().endsWith("/admin/announcements"),
          );
          await page.getByText("เผยแพร่ประกาศ", { exact: true }).last().click();
          const bodySent = (await req).postDataJSON();
          assert(
            bodySent.pinned &&
              bodySent.audience === "participants" &&
              !("sendLine" in bodySent),
          );
        }

        // Destructive flows run once against disposable mock state, after UI checks.
        if (width === 375) {
          const request = async (method, path, data, expected) => {
            const res = await context.request.fetch(base + "/api" + path, {
              method,
              data,
              maxRedirects: 0,
            });
            if (expected) assert.equal(res.status(), expected, path);
            else assert(res.ok(), path + " " + res.status());
            if (!res.ok() || res.status() === 204) return;
            const raw = await res.text();
            return raw ? JSON.parse(raw).data : undefined;
          };
          const get = (path) => request("GET", path),
            post = (path, data = {}, status) =>
              request("POST", path, data, status),
            patch = (path, data) => request("PATCH", path, data);
          await role("activity");
          const special = "/staff/special-activities";
          const draft = await post(special, {
            title: "Temporary",
            details: "demo",
            points: 10,
            durationMinutes: 20,
            evidenceTypes: ["IMAGE"],
          });
          assert.equal(draft.status, "draft");
          await role("participant");
          assert(
            !(await get("/special-activities")).some((x) => x.id === draft.id),
          );
          await role("activity");
          const open = await post(special + "/" + draft.id + "/open");
          assert.equal(open.status, "open");
          await role("admin");
          const managed = "/admin/special-activities/" + draft.id;
          const extended = await post(managed + "/extend", { minutes: 10 });
          assert.equal(
            Date.parse(extended.closesAt) - Date.parse(open.closesAt),
            600000,
          );
          await role("activity");
          assert.equal(
            (await post(special + "/" + draft.id + "/close")).status,
            "closed",
          );
          await role("admin");
          await patch(managed, { title: "Updated" });
          await request("DELETE", managed);
          assert(
            !(await get("/admin/special-activities")).some(
              (x) => x.id === draft.id,
            ),
          );
          const board = async (id) =>
            (await get("/scoreboard")).entries.find((x) => x.group.id === id)
              .totalScore;
          const old = await board("g2");
          await post("/admin/submissions/sub1/approve");
          assert((await board("g2")) > old);
          await post("/admin/submissions/sub1/approve", {}, 409);
          await post("/admin/submissions/sub2/reject", {}, 422);
          assert.equal(
            (await post("/admin/submissions/sub2/reject", { reason: "QA" }))
              .status,
            "rejected",
          );
          // Seed the active round explicitly, independent of other viewport runs.
          const entry = await post("/admin/checkins", { code: "N016" }, 201);
          assert.equal(entry.roundId, (await get("/admin/checkin-rounds/current")).id);
          await post("/admin/checkins", { code: "N016" }, 409);
          const presence = { subjectType: "participant", subjectId: "p1" };
          await post("/admin/presence", {
            ...presence,
            status: "temporarily_out",
            note: "QA",
          });
          await post(
            "/admin/presence",
            { ...presence, status: "left_camp" },
            422,
          );
          await post("/admin/presence", { ...presence, status: "in_camp" });
          const batch = {
            activityId: (await get("/admin/activities"))[0].id,
            entries: [
              { groupId: "g1", points: 17 },
              { groupId: "g2", points: -5 },
            ],
          };
          const initial = await board("g1");
          const entries = await post("/admin/score-batches", batch);
          assert.equal(await board("g1"), initial + 17);
          await post("/admin/scores/" + entries[0].id + "/reverse");
          assert.equal(await board("g1"), initial);
          await patch("/admin/settings", { scoresLocked: true });
          await post("/admin/score-batches", batch, 423);
          await patch("/admin/settings", {
            scoresLocked: false,
            scoreboardVisible: false,
          });
          await role("participant");
          assert.equal((await get("/scoreboard")).visible, false);
          await role("admin");
          const activities = "/admin/activities";
          const item = await post(activities, {
            name: "QA",
            campDay: 1,
            status: "published",
            startsAt: new Date().toISOString(),
          });
          const detail = activities + "/" + item.id;
          assert.equal(
            (await patch(detail, { name: "edited" })).name,
            "edited",
          );
          await request("DELETE", detail);
          assert(!(await get(activities)).some((x) => x.id === item.id));
          await post("/admin/participants/p1/move", { groupId: "g3" });
          await request("PUT", "/admin/groups/g3/mentor", { userId: "s2" });
          await patch("/admin/groups/g3", { name: "QA group" });
          const detailGroup = await get("/admin/groups/g3");
          assert(JSON.stringify(detailGroup).includes("QA group"));
          await patch("/admin/users/s2", {
            departments: ["GROUP"],
            role: "admin",
          });
          await post("/admin/users/s2/unlink-line");
          await patch("/admin/users/s2", { suspended: true });
          const account = (await get("/admin/users")).find(
            (x) => x.id === "s2",
          );
          assert(
            account.suspended &&
              !account.lineLinked &&
              account.role === "admin",
          );
          await patch("/admin/participants/p1", { nickname: "QA" });
          assert.notEqual(
            (await post("/admin/participants/p1/regenerate-code")).camperCode,
            "N001",
          );
          await request("PUT", "/admin/faculty-results/p1", {
            faculty1: "A",
            faculty2: "B",
            faculty3: "C",
          });
          await request("PUT", "/admin/faculty-reveal", {
            revealAt: new Date(Date.now() + 600000).toISOString(),
          });
          await post("/admin/faculty-reveal/now");
          await role("participant");
          assert.equal((await get("/me/faculty-results")).status, "revealed");
          await role("admin");
          await patch("/admin/settings", {
            features: { specialActivities: false },
          });
          assert.equal(
            (await get("/admin/settings")).features.specialActivities,
            false,
          );
          await post("/admin/camp/close", { confirm: "wrong" }, 422);
          await post("/admin/camp/close", { confirm: "ปิดค่าย26" });
          assert((await get("/admin/settings")).closedAt);
        }
      }
      if (process.env.QA_SUITE === "rounds") {
        await role("admin");
        await go("/admin/checkin");
        await page.evaluate(() => fetch("/api/admin/settings", {method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({checkinRoundsPerDay:4})}));
        const button = name => page.getByRole("button",{name,exact:true});
        await button("จบรอบเช็กชื่อ").click();
        await button("ยืนยันจบรอบ").click();
        await button("เปิดรอบเช็กชื่อ").waitFor();
        await page.getByPlaceholder("เช่น รอบเช้า").fill("QA-round");
        await button("เปิดรอบเช็กชื่อ").click();
        await page.getByText(/วันที่ 1 · QA-round/).first().waitFor();
      }
      if (process.env.QA_SUITE === "reset") {
        await role("mentor");
        let day = 26;
        await page.route("**/api/schedule", r => r.fulfill({ json: { data: [{
          id: "move", name: "Moved-" + day, campDay: day - 25, status: "published",
          startsAt: "2026-12-" + day + "T08:45:00+07:00",
          endsAt: "2026-12-" + day + "T09:45:00+07:00",
        }] } }));
        await go("/staff/schedule");
        await page.getByText("Moved-26", { exact: true }).first().waitFor();
        day = 27;
        await page.evaluate(() => window.events.onmessage({ data: "refresh" }));
        await page.getByText("Moved-27", { exact: true }).first().waitFor();
        assert.equal(await page.locator(".schedule-days button").filter({ hasText: "26 ธ.ค." }).count(), 0);
        await role("admin");
        await go("/admin/view-as");
        await page.getByText("เปิดตัวอย่าง", { exact: true }).first().click();
        await page.waitForURL(base + "/home");
        await page.locator(".sos-button").click();
        await page.getByText(/โทรประธานค่าย 2/).waitFor();
        assert.equal(await page.locator('a[href^="tel:"]').count(), 0);
        await page.getByRole("button", { name: "ปิด", exact: true }).last().click();
        await page.getByText("ออก", { exact: true }).last().click();
        await page.waitForURL(base + "/admin/view-as");
        await role("participant");
        await page.route("**/api/groups/me", async r => {
          const response = await r.fetch();
          const json = await response.json();
          json.data.emergencyPhones = ["0100000001", "0100000002"];
          await r.fulfill({ response, json });
        });
        await go("/home");
        await page.locator(".sos-button").click();
        for (const phone of ["0100000001", "0100000002", "191", "1669"]) {
          await page.locator('a[href="tel:' + phone + '"]').first().waitFor();
        }
        await role("admin");
        await go("/admin/checkin");
        const code = page.getByLabel("รหัสน้อง");
        await code.fill("N000");
        await page.getByText(/ไม่พบรหัสนี้/).first().waitFor();
        await page.route("**/api/admin/checkins", r => r.fulfill({
          status: 409, json: { error: { code: "ALREADY_CHECKED_IN", details: { createdAt: "2026-12-25T02:15:00Z" } } },
        }));
        await code.fill("N014");
        await page.getByRole("button", { name: "ยืนยันเช็คชื่อเข้า" }).click();
        await page.getByText(/เช็คชื่อรอบนี้ไปแล้ว.*09:15/).waitFor();
      }
      if (process.env.QA_SUITE === "images") {
        await role("participant");
        await page.route("**/api/special-activities/photo", r => r.fulfill({
          json: {data: {id:"photo", title:"Photo", evidenceTypes:["IMAGE"], status:"open", points:1}}
        }));
        await go("/special/photo/submit");
        await page.locator('input[type="file"]').waitFor({state:"attached"});
        assert.equal(await page.locator("textarea").count(), 0);
        const input = page.locator('input[type="file"]');
        const tiny = { name:"tiny.heic", mimeType:"image/heic", buffer:Buffer.from("fixture") };
        await input.setInputFiles(Array(5).fill(tiny));
        await check("เลือกได้สูงสุด 4 รูป");
        const bytes = await input.evaluate(async el => {
          const canvas = document.createElement("canvas");
          canvas.width = 2048;
          canvas.height = 1536;
          const ctx = canvas.getContext("2d");
          const pixels = ctx.createImageData(canvas.width,canvas.height);
          for (let i=0; i<pixels.data.length; i+=4) {
            pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = Math.random()*255;
            pixels.data[i+3] = 255;
          }
          ctx.putImageData(pixels,0,0);
          const blob = await new Promise(resolve => canvas.toBlob(resolve,"image/jpeg",0.97));
          const dt = new DataTransfer();
          dt.items.add(new File([blob],"camera.jpg",{type:blob.type}));
          el.files = dt.files;
          el.dispatchEvent(new Event("change",{bubbles:true}));
          return blob.size;
        });
        let payload;
        await page.route("**/api/special-activities/photo/submissions", r => {
          payload = r.request().postDataBuffer();
          return r.fulfill({status:201,json:{data:{id:"done"}}});
        });
        await page.getByText("ส่งหลักฐานของกลุ่ม",{exact:true}).click();
        await page.waitForURL(base+"/special");
        assert(payload.length < bytes && payload.includes("image/jpeg"));
        console.log("JPEG original / multipart bytes", width, bytes, payload.length);
        assert(!payload.includes('name="text"'));
        for (const mixed of [false, true]) {
          const id = mixed ? "mixed" : "words";
          const url = "**/api/special-activities/" + id;
          const evidenceTypes = mixed ? ["IMAGE","TEXT"] : ["TEXT"];
          await page.route(url, r => r.fulfill({json:{data:{id,title:id,evidenceTypes,status:"open"}}}));
          await page.route(url+"/submissions", r => {
            payload = r.request().postDataBuffer();
            return r.fulfill({status:201,json:{data:{id:"done"}}});
          });
          await go("/special/"+id+"/submit");
          const send = page.getByText("ส่งหลักฐานของกลุ่ม",{exact:true});
          await page.locator("textarea").fill("   ");
          assert(await send.isDisabled());
          assert.equal(await input.count(),mixed ? 1 : 0);
          if (mixed) {
            await input.setInputFiles(tiny);
            assert(await send.isEnabled());
          }
          await page.locator("textarea").fill("hello");
          await send.click();
          await page.waitForURL(base+"/special");
          assert(payload.includes('name="text"') && payload.includes("hello"));
          assert.equal(payload.includes('name="images"'),mixed);
        }
      }
      assert.deepEqual(faults, []);

      await context.close();
    }
  } finally {
    if (browser) await browser.close();
    if (vite) await vite.close();
    mock.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
