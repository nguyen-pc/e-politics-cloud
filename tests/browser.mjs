import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import ExcelJS from "exceljs";
import { randomBytes } from "node:crypto";
const password = () => randomBytes(16).toString("hex");
const studentPass = password(),
  adminPass = password();
const base = "http://127.0.0.1:3107";
import { spawn } from "node:child_process";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3107"],
  {
    env: {
      ...process.env,
      DEMO_MODE: "true",
      LOCAL_TEST_DB: "memory",
      TEST_ADMIN_PASSWORD: adminPass,
      TEST_STUDENT_PASSWORD: studentPass,
      DATABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_URL: "",
    },
    stdio: "inherit",
  },
);
process.on("exit", () => server.kill());
await new Promise((r) => setTimeout(r, 1400));
assert.equal(server.exitCode, null);
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => console.log(e.message));
  page.on("response", async (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url(), await r.text());
  });
  const click = (t) => page.getByText(t, { exact: true }).first().click();
  const visit = async (path) => {
    await page.goto(base + path);
    await page.waitForSelector("main,form");
  };
  await mkdir(".demo", { recursive: true });
  const login = async (email, pw) => {
    await page.fill("input[name=email]", email);
    await page.fill("input[name=password]", pw);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  };
  await visit("/join?code=EPC2026");
  assert.equal(new URL(page.url()).pathname, "/login");
  for (const [width, height] of [
    [1440, 900],
    [360, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: ".demo/login-" + width + ".png",
      fullPage: true,
    });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await login("csm0001", studentPass);
  await page.waitForURL(base + "/join?code=EPC2026");
  assert.equal(await page.locator("main input").inputValue(), "EPC2026");
  await page.goto(base + "/admin/users");
  await page.waitForURL(base + "/");
  await page.waitForSelector("main");
  console.log("Login, deep link and student routing OK");
  for (const [width, height] of [
    [1440, 900],
    [360, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(350);
    await page.screenshot({ path: ".demo/" + width + ".png", fullPage: true });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  const post = (path, data) =>
    page.request.post(base + "/api/" + path, {
      headers: { origin: base },
      data,
    });
  assert.equal((await post("category", { name: "test" })).status(), 403);
  const state = await (await page.request.get(base + "/api/state")).json();
  assert(state.demo && !state.questions);
  assert.equal(
    (await page.request.get(base + "/api/questions/template")).status(),
    403,
  );
  assert.equal(
    (await post("reports/export", { outcome: "Đạt" })).status(),
    403,
  );
  assert.equal(
    (await page.request.get(base + "/api/users/template")).status(),
    403,
  );
  assert.equal((await post("admins/import", {})).status(), 403);
  const topics = state.categories.filter((c) => c.available);
  const topicBoxes = page.locator(".practice-topic input");
  const practiceCount = page.locator("#practice-count");
  async function startPractice(expected, size) {
    const response = page.waitForResponse((r) =>
      r.url().endsWith("/api/practice"),
    );
    await click("Bắt đầu ôn luyện");
    const rows = await (await response).json();
    assert.equal(rows.length, size);
    assert.equal(new Set(rows.map((r) => r.id)).size, size);
    assert.deepEqual(
      new Set(rows.map((r) => r.category_id)),
      new Set(expected.map((c) => c.id)),
    );
    assert(rows.every((r) => r.category_name && !("correct_option_id" in r)));
    await page.locator(".choice").first().waitFor();
  }
  await visit("/practice?id=" + topics[0].id);
  assert(await topicBoxes.first().isChecked());
  await practiceCount.fill("1");
  await startPractice(topics.slice(0, 1), 1);
  await visit("/practice");
  const selectTopics = page.getByLabel("Chọn tất cả", { exact: true });
  await selectTopics.check();
  const totalAvailable = topics.reduce((sum, c) => sum + c.available, 0);
  assert.equal(await practiceCount.inputValue(), String(totalAvailable));
  await selectTopics.uncheck();
  assert(await practiceCount.isDisabled());
  await topicBoxes.first().check();
  await topicBoxes.nth(1).check();
  await practiceCount.fill("1");
  await page.getByText(/Bài này sẽ lấy/).waitFor();
  await page.getByLabel("Tăng số câu").click();
  assert.equal(await practiceCount.inputValue(), "2");
  await page.screenshot({ path: ".demo/practice.png" });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await startPractice(topics.slice(0, 2), 2);
  assert.equal(
    (
      await post("practice", {
        ids: topics.map((c) => c.id),
        count: totalAvailable + 1,
      })
    ).status(),
    409,
  );
  const practiceLogs = async () =>
    (await (await page.request.get(base + "/api/practice/history")).json())
      .items;
  await page.locator(".choice").nth(1).click();
  await page.waitForSelector(".good");
  assert.equal((await practiceLogs()).length, 0);
  await click("Câu sau");
  const finalAnswer = page.waitForRequest((r) =>
    r.url().endsWith("/api/feedback"),
  );
  await page.locator(".choice").nth(1).click();
  await page.waitForSelector(".good");
  assert.equal(
    (await post("feedback", (await finalAnswer).postDataJSON())).status(),
    200,
  );
  const logs = await practiceLogs();
  assert.equal(logs.length, 1);
  assert.equal(logs[0].correct, 0);
  assert.equal(logs[0].topics.length, 2);
  await click("Xem kết quả");
  await click("Làm lại câu sai");
  await page.locator(".choice").first().click();
  await page.waitForSelector(".good");
  await click("Câu sau");
  await page.locator(".choice").nth(1).click();
  await page.waitForSelector(".good");
  await click("Xem kết quả");
  await click("Xem lịch sử ôn luyện");
  await page.locator(".ph-item").first().waitFor();
  assert.equal(await page.locator(".ph-item").count(), 2);
  await page.locator(".ph-item").first().click();
  await page.locator(".ph-question").first().waitFor();
  await page.reload();
  await page.locator(".ph-question").first().waitFor();
  assert.equal(await page.locator(".ph-question").count(), 2);
  await page.screenshot({ path: ".demo/practice-review.png" });
  await page.getByLabel(/Chỉ xem câu sai/).check();
  assert.equal(
    await page.locator(".ph-question").count(),
    2 - (await practiceLogs())[0].correct,
  );
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  console.log("Practice history, retry and review OK");
  await visit("/join?code=EPC2026");
  await click("Tìm bài kiểm tra");
  await click("Bắt đầu làm bài");
  await page.locator(".choice").first().click();
  await page.getByText("Đã lưu", { exact: true }).waitFor();
  const aid = page.url().split("/").pop();
  const examResponse = await (
    await page.request.get(base + "/api/attempts/" + aid)
  ).text();
  assert(
    !/correct_option_id|question_snapshot|explanation|"key"/.test(examResponse),
  );
  const q = await page.locator(".choice").allTextContents();
  await page.reload();
  await page.waitForSelector(".choice");
  await page.waitForSelector(".exam-warning");
  assert.equal(
    (await (await page.request.get(base + "/api/attempts/" + aid)).json())
      .exit_count,
    1,
  );
  assert.deepEqual(await page.locator(".choice").allTextContents(), q);
  assert(await page.locator("input[type=radio]").first().isChecked());
  const nativeDialogs = [];
  page.on("dialog", async (d) => {
    nativeDialogs.push(d.type());
    await d.dismiss();
  });
  await click("Nộp bài");
  await page
    .locator("dialog.confirm-box")
    .getByRole("button", { name: "Nộp bài" })
    .click();
  await page.waitForSelector(".compact h1");
  console.log("Exam OK");
  const checkMenus = async (width) => {
    const userMenu = page.locator("button.user");
    const bell = page.locator("button.bell");
    const popup = page.locator(".popover");
    await userMenu.click();
    await popup.waitFor();
    await page.waitForTimeout(220);
    const box = await popup.boundingBox();
    assert(box.x >= 0 && box.x + box.width <= width);
    await page.screenshot({
      path: ".demo/account-" + width + ".png",
      clip: {
        x: Math.max(0, width - 600),
        y: 0,
        width: Math.min(width, 600),
        height: 300,
      },
    });
    await page.keyboard.press("Escape");
    assert.equal(await popup.count(), 0);
    assert(await userMenu.evaluate((el) => el === document.activeElement));
    await userMenu.click();
    await bell.click();
    await popup.getByText("Không có thông báo mới").waitFor();
    await page.waitForTimeout(220);
    const notice = await popup.boundingBox();
    assert(notice.x >= 0 && notice.x + notice.width <= width);
    await page.screenshot({
      path: ".demo/notice-" + width + ".png",
      clip: {
        x: Math.max(0, width - 700),
        y: 0,
        width: Math.min(width, 700),
        height: 300,
      },
    });
    await page.locator("header h2").click();
    assert.equal(await popup.count(), 0);
    await bell.click();
    await popup.getByLabel("Đóng").click();
    assert.equal(await popup.count(), 0);
  };
  await checkMenus(page.viewportSize().width);
  await page.locator("button.user").click();
  await page.locator(".popover").getByText("Đăng xuất").click();
  await page.waitForSelector("input[name=email]");
  assert.equal(
    (await page.request.get(base + "/api/reports/export")).status(),
    401,
  );
  await login("admin@example.com", adminPass);
  await page.waitForURL(base + "/admin");
  await page.waitForSelector("main");
  const email = "newstudent@example.com",
    initial = password(),
    updated = password();
  assert.equal(
    (
      await post("user", { name: "Học viên mới", email, password: initial })
    ).status(),
    200,
  );
  const { users } = await (await page.request.get(base + "/api/state")).json();
  const newUser = users.find((x) => x.email === email);
  assert.equal(newUser.role, "student");
  const studentPage = await browser.newPage();
  const signIn = (pw) =>
    studentPage.request.post(base + "/api/login", {
      headers: { origin: base },
      data: { email, password: pw },
    });
  const signedIn = async () =>
    !!(await (await studentPage.request.get(base + "/api/state")).json()).user;
  assert.equal((await signIn(initial)).status(), 200);
  assert(await signedIn());
  assert.equal((await post("toggle", { id: newUser.id })).status(), 200);
  assert(!(await signedIn()));
  assert.equal((await signIn(initial)).status(), 403);
  await post("toggle", { id: newUser.id });
  assert(!(await signedIn()));
  await signIn(initial);
  assert.equal(
    (await post("user", { id: newUser.id, password: updated })).status(),
    200,
  );
  assert(!(await signedIn()));
  assert.equal((await signIn(initial)).status(), 401);
  assert.equal((await signIn(updated)).status(), 200);
  assert.equal(
    (
      await studentPage.request.get(
        base + "/api/practice/history?id=" + logs[0].id,
      )
    ).status(),
    404,
  );
  assert.deepEqual(
    (
      await (
        await studentPage.request.get(base + "/api/practice/history")
      ).json()
    ).items,
    [],
  );
  await studentPage.close();
  console.log(
    "Logout, admin routing, account creation, disabling and reset OK",
  );
  await page.setViewportSize({ width: 1300, height: 830 });
  await visit("/admin/results");
  await checkMenus(1300);
  const table = page.locator(".report-grid tbody tr");
  assert.equal(await table.count(), 5);
  await page.getByRole("button", { name: "Hướng dẫn" }).hover();
  await page.getByRole("tooltip").waitFor();
  await page.screenshot({ path: ".demo/report-guide.png" });
  await page.keyboard.press("Escape");
  await page.getByLabel("Tìm học viên").fill("minh anh");
  await page.getByLabel("Tìm bài kiểm tra").fill("VIET NAM");
  assert.equal(await table.count(), 2);
  await page.getByLabel("Điểm tối thiểu").fill("8,5");
  await page.getByLabel("Điểm tối đa").fill("10");
  await page.getByLabel("Lọc kết quả", { exact: true }).selectOption("Đạt");
  assert.equal(await table.count(), 1);
  const columns = await table.first().locator("td").allTextContents();
  const examCell = table.first().locator("td").first();
  const examTitle = await examCell.evaluate((el) => el.firstChild.textContent);
  assert.equal(examTitle, "Văn hóa Việt Nam");
  assert.equal(await examCell.locator("small").textContent(), "OLD2");
  const day = columns[2].split("/").reverse().join("-");
  await page.getByRole("button", { name: /Lọc ngày làm/ }).click();
  await page.getByLabel("Từ ngày").fill(day);
  await page.getByLabel("Đến ngày").fill(day);
  await click("Xong");
  assert.equal(await table.count(), 1);
  await page.screenshot({ path: ".demo/report-filtered.png" });
  const reportDownload = page.waitForEvent("download");
  const exportButton = page.getByRole("button", { name: "Xuất Excel" });
  await exportButton.click();
  const resultBook = new ExcelJS.Workbook();
  await resultBook.xlsx.readFile(await (await reportDownload).path());
  const resultSheet = resultBook.getWorksheet("Kết quả");
  assert.equal(resultSheet.rowCount, 2);
  const row = resultSheet.getRow(2);
  assert.equal(row.getCell(1).value, examTitle);
  assert.equal(row.getCell(13).value, "OLD2");
  assert.equal(
    row.getCell(2).value,
    await table.first().locator("td:nth-child(2) span").textContent(),
  );
  assert.equal(row.getCell(9).value, "CSM0001");
  assert.equal(row.getCell(3).value.toISOString().slice(0, 10), day);
  assert.equal(row.getCell(4).value, 10);
  assert.equal(row.getCell(5).value, columns[4]);
  await page
    .getByLabel("Lọc kết quả", { exact: true })
    .selectOption("Chưa đạt");
  assert.equal(await table.count(), 0);
  assert(await exportButton.isDisabled());
  await click("Xóa bộ lọc");
  assert.equal(await table.count(), 5);
  await page.screenshot({ path: ".demo/report.png" });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: ".demo/report-mobile.png", fullPage: true });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.getByLabel("Điểm tối đa").fill("0");
  assert.equal(
    await table.count(),
    (await (await page.request.get(base + "/api/state")).json()).history.filter(
      (x) => x.score === 0,
    ).length,
  );
  await page.getByLabel("Điểm tối thiểu").fill("4");
  assert(await exportButton.isDisabled());
  await page.locator(".report-panel").getByRole("alert").waitFor();
  console.log("Combined report filters, Excel row parity, reset and mobile OK");
  const newPass = password();
  assert.equal(
    (
      await post("user", {
        name: "Học viên kiểm thử",
        student_code: "CSM-TEST",
        password: newPass,
      })
    ).status(),
    200,
  );
  const trainee = await browser.newPage();
  const traineePost = (path, data) =>
    trainee.request.post(base + "/api/" + path, {
      headers: { origin: base },
      data,
    });
  assert.equal(
    (
      await traineePost("login", { email: "CSM-TEST", password: newPass })
    ).status(),
    200,
  );
  const examInfo = await (
    await traineePost("exams/join", { code: "EPC2026" })
  ).json();
  const attempt = await (
    await traineePost("attempts/start", {
      examId: examInfo.id,
      code: "EPC2026",
    })
  ).json();
  await trainee.goto(base + "/exam/" + attempt.id);
  await trainee.waitForSelector(".exam-notice");
  for (let i = 1; i <= 3; i++) {
    const response = trainee.waitForResponse((r) => r.url().endsWith("/exit"));
    await trainee.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "hidden",
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("pagehide"));
      delete document.visibilityState;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    assert.equal((await response).status(), 200);
    const status = await (
      await trainee.request.get(base + "/api/attempts/" + attempt.id)
    ).json();
    assert.equal(status.exit_count, i);
    assert.equal(status.status, i === 3 ? "submitted" : "in_progress");
    if (i === 2) await trainee.screenshot({ path: ".demo/exam-exits.png" });
  }
  await trainee.waitForURL(base + "/results/" + attempt.id);
  await trainee.waitForSelector(".exam-warning");
  await trainee.close();
  await page.reload();
  await page.waitForSelector(".exit-warning");
  await page.getByLabel("Tìm học viên").fill("CSM-TEST");
  assert.equal(await table.count(), 1);
  await page.waitForSelector(".report-charts section:last-child progress");
  const warningBook = new ExcelJS.Workbook();
  await warningBook.xlsx.load(
    await (await post("reports/export", { student: "CSM-TEST" })).body(),
  );
  const warningRow = warningBook.worksheets[0].getRow(2);
  assert.equal(warningRow.getCell(10).value, 3);
  assert.match(warningRow.getCell(11).value, /Tự nộp/);
  await page.setViewportSize({ width: 1300, height: 900 });
  await page.screenshot({ path: ".demo/exit-report.png", fullPage: true });
  console.log(
    "CSM login, third departure auto-submit, charts, warning and Excel OK",
  );
  await visit("/admin/users");
  await page.setViewportSize({ width: 1360, height: 830 });
  const userTabs = page.getByRole("tablist");
  const studentTab = userTabs.getByRole("tab", { name: /Học viên/ });
  const adminTab = userTabs.getByRole("tab", { name: /Quản trị viên/ });
  assert.equal(await studentTab.getAttribute("aria-selected"), "true");
  const downloadAccounts = async () => {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("a[download]").click(),
    ]);
    const book = new ExcelJS.Workbook();
    await book.xlsx.readFile(await download.path());
    return book;
  };
  const studentsBook = await downloadAccounts();
  const studentsSheet = studentsBook.worksheets[0];
  assert.equal(studentsSheet.getCell("B1").text, "Mã CSM");
  const studentPW = password();
  studentsSheet.addRow(["Học viên Excel", "CSM-EXCEL", "", studentPW]);
  studentsSheet.addRow([
    "Kiểm thử",
    "csm-excel",
    "student@example.com",
    password(),
  ]);
  const accountFile = async (book) =>
    Buffer.from(await book.xlsx.writeBuffer());
  const encodedFile = async (book) =>
    (await accountFile(book)).toString("base64");
  const previewAccounts = async (book, label) => {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: label, exact: true }).click(),
    ]);
    await chooser.setFiles({
      name: "tai-khoan.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: await accountFile(book),
    });
  };
  await previewAccounts(studentsBook, "Tải lên Excel");
  const importDialog = page.locator("dialog.question-import");
  const importAction = importDialog.getByRole("button", {
    name: "Xác nhận nhập",
  });
  await importDialog.getByText(/Mã CSM trùng dòng/).waitFor();
  assert(await importAction.isDisabled());
  assert(!(await importDialog.innerText()).includes(studentPW));
  assert.equal(
    (
      await post("users/import", {
        confirm: true,
        data: await encodedFile(studentsBook),
      })
    ).status(),
    400,
  );
  const currentAccounts = async () =>
    (await (await page.request.get(base + "/api/state")).json()).users;
  assert(
    !(await currentAccounts()).some((x) => x.student_code === "CSM-EXCEL"),
  );
  studentsSheet.getCell("B3").value = "";
  studentsSheet.getCell("C3").value = "excel-student@example.com";
  await previewAccounts(studentsBook, "Chọn tệp khác");
  await importDialog.getByText(/2\/2 tài khoản hợp lệ/).waitFor();
  await importAction.click();
  await importDialog.getByText("Xem danh sách học viên").click();
  await page.getByText("CSM-EXCEL", { exact: true }).waitFor();
  assert.equal(
    (await currentAccounts()).filter((x) => x.role === "student").length,
    5,
  );
  await page.screenshot({ path: ".demo/student-accounts.png" });
  await adminTab.click();
  assert.equal(await adminTab.getAttribute("aria-selected"), "true");
  assert.equal(await page.locator(".account-list .item").count(), 1);
  const adminsBook = await downloadAccounts();
  const adminPW = password();
  adminsBook.worksheets[0].addRow([
    "Quản trị Excel",
    "excel-admin@example.com",
    adminPW,
  ]);
  assert.equal(
    (
      await post("admins/import", { data: await encodedFile(studentsBook) })
    ).status(),
    400,
  );
  assert.equal(
    (
      await post("admins/import", {
        data: await encodedFile(adminsBook),
        confirm: true,
      })
    ).status(),
    400,
  );
  await previewAccounts(adminsBook, "Tải lên Excel");
  await importDialog.getByText(/1\/1 tài khoản hợp lệ/).waitFor();
  assert(await importAction.isDisabled());
  await importDialog.getByRole("checkbox").check();
  await page.screenshot({ path: ".demo/admin-confirm.png" });
  await importAction.click();
  await importDialog.getByText("Xem danh sách quản trị viên").click();
  await page.getByText("excel-admin@example.com", { exact: true }).waitFor();
  assert.equal(await adminTab.getAttribute("aria-selected"), "true");
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: ".demo/accounts-mobile.png", fullPage: true });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  for (const [name, pw, role] of [
    ["csm-excel", studentPW, "student"],
    ["excel-admin@example.com", adminPW, "admin"],
  ]) {
    const check = await browser.newPage();
    const response = await check.request.post(base + "/api/login", {
      headers: { origin: base },
      data: { email: name, password: pw },
    });
    assert.equal((await response.json()).role, role);
    await check.close();
  }
  console.log(
    "Account tabs, role-specific templates, duplicates, rollback, confirmation and login OK",
  );
  await visit("/admin/categories");
  await click("Thêm danh mục");
  await page.fill("input[name=name]", "Kiểm thử " + Date.now());
  await click("Lưu");
  await page.waitForSelector("dialog", { state: "detached" });
  const book = new ExcelJS.Workbook(),
    sheet = book.addWorksheet("Import");
  sheet.addRow([
    "Danh mục",
    "Câu hỏi",
    "A",
    "B",
    "C",
    "D",
    "Đáp án",
    "Giải thích",
    "Loại",
  ]);
  sheet.addRow([
    "Lịch sử Việt Nam",
    "Mẫu kiểm thử",
    "1",
    "2",
    "3",
    "4",
    "B",
    "Giải thích",
    "Thi",
  ]);
  const data = Buffer.from(await book.xlsx.writeBuffer()).toString("base64");
  const r = await page.request.post(base + "/api/questions/import", {
    headers: { origin: base },
    data: { data, confirm: false },
  });
  const result = await r.json();
  assert.equal(result.rows?.[0].error, "", JSON.stringify(result));
  assert.equal(
    (await page.request.get(base + "/api/reports/export")).status(),
    200,
  );
  const invalid = [
    "Lịch sử Việt Nam",
    "Mẫu sai",
    "1",
    "2",
    "3",
    "4",
    "E",
    "Giải thích",
    "Thi",
  ];
  sheet.addRow(invalid);
  const bad = Buffer.from(await book.xlsx.writeBuffer()).toString("base64");
  assert.equal(
    (await post("questions/import", { data: bad, confirm: true })).status(),
    400,
  );
  const adminState = async () =>
    await (await page.request.get(base + "/api/state")).json();
  assert.equal((await adminState()).questions.length, 12);
  assert.equal(
    (await post("questions/import", { data, confirm: true })).status(),
    200,
  );
  const { questions } = await adminState();
  assert.equal(questions.length, 13);
  const draft = {
    title: "Đề mẫu mới",
    count: 1,
    minutes: 20,
    pass: 5,
    mode: "fixed",
    start: new Date().toISOString(),
    end: new Date(Date.now() + 600000).toISOString(),
    release: true,
    pool: [questions.find((q) => !q.practice_eligible).id],
  };
  assert.equal((await post("exam", draft)).status(), 200);
  const { id } = (await adminState()).exams.find(
    (x) => x.title === draft.title,
  );
  assert.equal((await post("publish", { id })).status(), 200);
  console.log("Admin, Excel, publish OK");
  await page.setViewportSize({ width: 1300, height: 850 });
  await visit("/admin/exams");
  const qrDialog = page.locator("dialog.exam-qr");
  const qrButton = page
    .locator(".item")
    .filter({ hasText: "EPC2026" })
    .getByRole("button", { name: "Mã QR" });
  assert.equal(await page.getByRole("button", { name: "Mã QR" }).count(), 2);
  await qrButton.click();
  const joinLink = qrDialog.getByLabel("Liên kết tham gia");
  assert.equal(await joinLink.inputValue(), base + "/join?code=EPC2026");
  const qrImage = () =>
    qrDialog.locator("canvas").evaluate((canvas) => canvas.toDataURL());
  const originalQr = await qrImage();
  await page.screenshot({ path: ".demo/qr.png" });
  const second = (await adminState()).exams.find((e) => e.id === id);
  await qrDialog.getByLabel("Chọn đề kiểm tra").selectOption(id);
  assert.equal(
    await joinLink.inputValue(),
    base + "/join?code=" + second.join_code,
  );
  assert.notEqual(await qrImage(), originalQr);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: ".demo/qr-mobile.png" });
  assert(await qrDialog.evaluate((e) => e.scrollWidth <= e.clientWidth));
  const qrDownload = page.waitForEvent("download");
  await qrDialog.getByRole("button", { name: "Tải mã QR" }).click();
  const png = await qrDownload;
  assert.equal(png.suggestedFilename(), "QR-" + second.join_code + ".png");
  const bytes = await (
    await import("node:fs/promises")
  ).readFile(await png.path());
  assert.equal(bytes.readUInt32BE(0), 0x89504e47);
  assert.equal(bytes.readUInt32BE(16) >= 768, true);
  assert.equal(
    "data:image/png;base64," + bytes.toString("base64"),
    await qrImage(),
  );
  await qrDialog.getByRole("button", { name: "Đóng" }).click();
  await page.setViewportSize({ width: 1300, height: 850 });
  console.log("QR exam selector, link, PNG download and mobile OK");
  await click("Thêm đề kiểm tra");
  const title = "Đề thử theo danh mục";
  const titleInput = page.getByLabel("Tên bài kiểm tra", { exact: true });
  await titleInput.fill(title);
  const openBank = () =>
    page.locator('button[title="Chọn từ ngân hàng"]').click();
  await openBank();
  const groups = page.locator(".ed-pool > details");
  await groups.first().waitFor();
  assert.equal(await groups.count(), 3);
  const history = groups.filter({ hasText: "Lịch sử Việt Nam" });
  const law = groups.filter({ hasText: "Pháp luật đại cương" });
  const expand = async (group) => {
    if (!(await group.evaluate((el) => el.open)))
      await group.locator(":scope > summary").click();
  };
  await expand(history);
  const all = history.locator(".ed-all input");
  const individual = history.locator(".ed-bank-row input");
  assert.equal(await individual.count(), 3);
  await individual.first().check();
  assert(await all.evaluate((el) => el.indeterminate));
  await page.screenshot({ path: ".demo/exam-picker.png" });
  await all.check();
  assert.equal(await history.locator(".ed-bank-row input:checked").count(), 3);
  await all.uncheck();
  assert.equal(await history.locator(".ed-bank-row input:checked").count(), 0);
  await all.check();
  await expand(law);
  await law.locator(".ed-bank-row input").first().check();
  await page.keyboard.press("Escape");
  await groups.first().waitFor({ state: "detached" });
  assert.equal(await page.locator(".ed-card").count(), 0);
  await openBank();
  await expand(history);
  await all.check();
  await expand(law);
  await law.locator(".ed-bank-row input").first().check();
  await page.locator(".ed-bank-bottom button").click();
  const cards = page.locator(".ed-card");
  assert.equal(await cards.count(), 4);
  await click("Lưu nháp");
  await page
    .locator(".ed-inline")
    .filter({ hasText: /Đã lưu lúc/ })
    .waitFor();
  await click("Danh sách đề");
  const item = page.locator(".item").filter({ hasText: title });
  await item.waitFor();
  const saved = (await adminState()).exams.find((x) => x.title === title);
  const draftCards = async () =>
    (await (await post("editor/open", { id: saved.id })).json()).editor.cards;
  const stored = await draftCards();
  assert.equal(stored.length, 4);
  assert.equal(saved.question_count, 4);
  assert(
    stored.every((c) =>
      questions.some((q) => q.id === c.bankId && !q.practice_eligible),
    ),
  );
  await page.setViewportSize({ width: 360, height: 800 });
  await item.getByRole("button", { name: "Sửa" }).click();
  const tools = page.locator(".ed-tools");
  await tools.waitFor();
  for (const width of [320, 360, 390, 430, 768, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    const layout = await tools.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const buttons = [...el.querySelectorAll(":scope > button,:scope > a")];
      return {
        count: buttons.length,
        fits: buttons.every(
          (b) =>
            b.scrollWidth <= b.clientWidth + 1 &&
            b.getBoundingClientRect().height >= 44 &&
            b.getBoundingClientRect().height <= 64,
        ),
        inline:
          getComputedStyle(el).position === "static" &&
          box.bottom <=
            document.querySelector(".ed-main").getBoundingClientRect().top,
        height: box.height,
      };
    });
    assert.equal(layout.count, 4);
    assert(layout.fits, JSON.stringify({ width, layout }));
    if (width <= 760)
      assert(
        layout.inline && layout.height <= 76,
        JSON.stringify({ width, layout }),
      );
    if (width === 390)
      await page.screenshot({ path: ".demo/editor-tools-mobile.png" });
  }
  await page.setViewportSize({ width: 360, height: 800 });
  const chooseFile = page.waitForEvent("filechooser");
  await tools.getByRole("button", { name: "Nhập Excel" }).click();
  await (await chooseFile).setFiles([]);
  await openBank();
  await expand(law);
  assert.equal(
    await law.locator(".ed-bank-row input:disabled:checked").count(),
    1,
  );
  await page.screenshot({ path: ".demo/exam-picker-mobile.png" });
  assert(
    await page
      .locator(".ed-pool")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await law.locator(".ed-all input").check();
  await page.locator(".ed-bank-bottom button").click();
  assert.equal(await cards.count(), 5);
  await click("Cài đặt");
  await page.selectOption("select[name=mode]", "random");
  await page.fill("input[name=count]", "2");
  await click("Danh sách đề");
  await item.waitFor();
  assert.equal((await draftCards()).length, 5);
  const revised = (await adminState()).exams.find((x) => x.id === saved.id);
  assert.equal(revised.question_count, 2);
  await item.getByRole("button", { name: "Nhân bản" }).click();
  await titleInput.waitFor();
  assert.equal(await titleInput.inputValue(), "Bản sao · " + title);
  assert.equal(await cards.count(), 5);
  console.log(
    "Exam category selection, select all, cancel, edit, clone, random pool and mobile OK",
  );
  const cloneTitle = "Bản sao · " + title;
  for (const n of [2, 3, 5, 6]) {
    await page.locator('.ed-tools button[title="Thêm câu hỏi"]').click();
    const card = cards.last();
    await card
      .locator('textarea[aria-label^="Nội dung câu"]')
      .fill("Câu thử " + n);
    for (let i = 4; i > n; i--)
      await card
        .getByLabel("Xóa lựa chọn " + String.fromCharCode(64 + i))
        .click();
    for (let i = 4; i < n; i++) await card.getByText("Thêm lựa chọn").click();
    const answers = card.locator('input[name="answers"]');
    assert.equal(await answers.count(), n);
    for (let i = 0; i < n; i++) await answers.nth(i).fill("Lựa chọn " + i);
    await card.getByRole("radio").last().check();
  }
  await click("Danh sách đề");
  await page.locator(".item").filter({ hasText: cloneTitle }).waitFor();
  const copy = (await adminState()).exams.find((x) => x.title === cloneTitle);
  const copied = (await (await post("editor/open", { id: copy.id })).json())
    .editor;
  assert.deepEqual(
    copied.cards.slice(5).map((c) => [c.answers.length, c.key]),
    [
      [2, "B"],
      [3, "C"],
      [5, "E"],
      [6, "F"],
    ],
  );
  assert.equal((await draftCards()).length, 5);
  console.log("Independent clone and 2/3/5/6 answer choices OK");
  await visit("/admin/questions");
  await page.setViewportSize({ width: 1506, height: 850 });
  const guide = page.getByRole("button", { name: "Hướng dẫn" });
  await guide.hover();
  await page.getByRole("tooltip").waitFor();
  await page.screenshot({ path: ".demo/guide.png" });
  await page.keyboard.press("Escape");
  await page.getByRole("tooltip").waitFor({ state: "hidden" });
  const searchBox = page.getByRole("searchbox");
  await searchBox.fill("quoc khanh");
  assert.equal(await page.locator(".item").count(), 1);
  await page
    .getByRole("group", { name: "Loại câu hỏi" })
    .getByRole("button", { name: /Kiểm tra/ })
    .click();
  assert.equal(await page.locator(".item").count(), 0);
  await click("Xóa bộ lọc");
  await page.screenshot({ path: ".demo/toolbar.png" });
  await page
    .getByLabel("Lọc theo danh mục")
    .selectOption({ label: "Lịch sử Việt Nam" });
  assert.equal(await page.locator(".item").count(), 5);
  await page.getByLabel("Lọc theo danh mục").selectOption({ value: "" });
  await page
    .locator(".item")
    .first()
    .getByRole("button", { name: "Sửa" })
    .click();
  await page.locator("dialog[open] textarea").first().waitFor();
  const categoryField = page.locator("dialog[open] select[name=category_id]");
  for (const width of [1360, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await categoryField.click();
    await page.waitForTimeout(200);
    assert(await categoryField.evaluate((el) => el.matches(":open")));
    await page.screenshot({
      path: ".demo/dropdown-" + width + ".png",
      clip: {
        x: Math.max(0, width / 2 - 320),
        y: 0,
        width: Math.min(640, width),
        height: 500,
      },
    });
    await page.keyboard.press("Escape");
    assert(await categoryField.isVisible());
    assert(!(await categoryField.evaluate((el) => el.matches(":open"))));
  }
  await categoryField.click();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.equal(await categoryField.evaluate((el) => el.selectedIndex), 1);
  await page.keyboard.press("Escape");
  console.log("Guide, search, filter and edit OK");
  await page.setViewportSize({ width: 360, height: 800 });
  const downloadEvent = page.waitForEvent("download");
  await page.locator("a[download]").click();
  const template = await downloadEvent;
  assert.equal(template.suggestedFilename(), "mau-cau-hoi.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(await template.path());
  const input = workbook.worksheets[0];
  assert.equal(input.name, "Câu hỏi");
  assert.equal(input.getCell("H201").dataValidation.type, "list");
  assert.equal(input.getCell("A2").dataValidation.formulae[0], "DanhMuc");
  assert(workbook.definedNames.getRanges("DanhMuc").ranges.length);
  assert.equal(workbook.getWorksheet("Danh mục").rowCount, 5);
  const sample = workbook.getWorksheet("Hướng dẫn").getRow(9).values;
  input.getRow(2).values = sample;
  input.getCell("B2").value = "Câu kiểm thử tải lên từ mẫu";
  input.getCell("H2").value = "E";
  async function upload(label) {
    const event = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: label, exact: true }).click();
    const chooser = await event;
    await chooser.setFiles({
      name: "cau-hoi.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
    });
  }
  await upload("Tải lên Excel");
  await page.locator(".preview-list [role=alert]").waitFor();
  const submit = page.getByRole("button", { name: "Xác nhận nhập" });
  assert(await submit.isDisabled());
  input.getCell("H2").value = "B";
  await upload("Chọn tệp khác");
  await page.getByText("1/1 câu hợp lệ", { exact: false }).waitFor();
  assert.equal((await adminState()).questions.length, 13);
  await page.screenshot({ path: ".demo/preview.png" });
  await submit.click();
  await click("Xem danh sách câu hỏi");
  await page
    .locator(".item")
    .getByText("Câu kiểm thử tải lên từ mẫu")
    .waitFor();
  assert.equal((await adminState()).questions.length, 14);
  await page.screenshot({ path: ".demo/questions-mobile.png" });
  const remove = page
    .locator(".item")
    .filter({ hasText: "Câu kiểm thử tải lên từ mẫu" })
    .getByRole("button", { name: "Xóa" });
  await remove.click();
  await page.screenshot({ path: ".demo/delete.png" });
  await click("Hủy");
  assert.equal((await adminState()).questions.length, 14);
  await remove.click();
  await page
    .locator("dialog.confirm-box")
    .getByRole("button", { name: "Xóa câu hỏi" })
    .click();
  await remove.waitFor({ state: "detached" });
  assert.equal((await adminState()).questions.length, 13);
  assert.deepEqual(nativeDialogs, []);
  console.log("Cancel and confirm deletion OK");
  console.log(
    "Template, dropdowns, preview, correction and confirmed upload OK",
  );
  await page.locator(".add-item").click();
  const form = page.locator("dialog[open] form");
  const stem = "Câu hỏi tạo trực tiếp từ biểu mẫu";
  await form.locator("[name=content]").fill(stem);
  const choices = form.locator("input[name=answers]");
  for (let i = 0; i < 4; i++) await choices.nth(i).fill("sdsd");
  await form.getByLabel("Đáp án đúng D").check();
  await form
    .getByRole("alert")
    .filter({ hasText: "A, B, C và D trùng nhau" })
    .waitFor();
  assert.equal(await form.locator('input[aria-invalid="true"]').count(), 4);
  await form.getByRole("button", { name: "Lưu", exact: true }).click();
  assert(await choices.first().evaluate((el) => document.activeElement === el));
  for (const [i, answer] of [
    "Hà Nội",
    "Đà Nẵng",
    "Huế",
    " hà   nội ",
  ].entries())
    await choices.nth(i).fill(answer);
  await form.getByLabel("Đáp án đúng B").check();
  await form.locator("[name=explanation]").fill("Giải thích thử");
  const saveQuestion = form.getByRole("button", { name: "Lưu", exact: true });
  await saveQuestion.click();
  await form
    .getByRole("alert")
    .filter({ hasText: "A và D trùng nhau" })
    .waitFor();
  assert.equal(await form.locator("[name=content]").inputValue(), stem);
  await choices.nth(3).fill("Cần Thơ");
  await saveQuestion.click();
  await page.locator(".item").filter({ hasText: stem }).waitFor();
  const created = (await adminState()).questions.filter(
    (x) => x.content === stem,
  );
  assert.equal(created.length, 1);
  assert.equal(created[0].correct_option_id, "B");
  assert.deepEqual(
    created[0].options.map((o) => o.text),
    ["Hà Nội", "Đà Nẵng", "Huế", "Cần Thơ"],
  );
  console.log("Manual question creation, duplicate feedback and correction OK");
} finally {
  server.kill();
  await browser.close();
}
