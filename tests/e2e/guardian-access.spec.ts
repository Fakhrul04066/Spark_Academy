import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { createDatabaseClient } from "../../src/lib/db";

const db = createDatabaseClient();
const studentPassword = "LocalStudentPassword2026Guardian";

const url = new URL(process.env.DATABASE_URL || "http://invalid");
test.skip(!["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/spark_test",
  "Guardian workflow requires an isolated local spark_test database");
test.afterAll(() => db.$disconnect());

test("Guardian credentials follow enrollment and only grant read access to the linked student", async ({ browser, baseURL }) => {
  if (!baseURL) throw new Error("Missing test base URL");
  const tag = randomUUID().slice(0, 8);
  const passwordHash = await hash(studentPassword, 4);
  const [admin, student, otherStudent, course, nextCourse] = await Promise.all([
    db.user.create({ data: { role: "ADMIN", email: `admin-${tag}@example.test`, name: "Guardian test admin", passwordHash } }),
    db.user.create({ data: { role: "STUDENT", email: `student-${tag}@example.test`, name: "Enrolled learner " + tag, passwordHash } }),
    db.user.create({ data: { role: "STUDENT", email: `other-${tag}@example.test`, name: "Other learner " + tag, passwordHash } }),
    db.batch.create({ data: { name: "First course " + tag, className: "HSC" } }),
    db.batch.create({ data: { name: "Next course " + tag, className: "HSC" } }),
  ]);
  const adminContext = await browser.newContext({ baseURL, permissions: ["clipboard-read", "clipboard-write"] });
  const studentContext = await browser.newContext({ baseURL });
  const guardianContext = await browser.newContext({ baseURL });
  const adminPage = await adminContext.newPage();
  const studentPage = await studentContext.newPage();
  const guardianPage = await guardianContext.newPage();
  const origin = new URL(baseURL).origin;
  const mutation = { headers: { origin } };

  async function regularLogin(page: typeof studentPage, email: string, password: string) {
    await page.goto("/login");
    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill(password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
  }
  async function guardianLogin(password: string) {
    await guardianPage.goto("/guardian/login");
    await guardianPage.getByLabel("Student email").fill(student.email);
    await guardianPage.getByLabel("Guardian password").fill(password);
    await guardianPage.getByRole("button", { name: "Log in", exact: true }).click();
  }

  try {
    await regularLogin(adminPage, admin.email, studentPassword);
    await expect(adminPage).toHaveURL(/\/admin$/, { timeout: 120_000 });
    await regularLogin(studentPage, student.email, studentPassword);
    await expect(studentPage).toHaveURL(/\/student$/, { timeout: 120_000 });
    expect((await studentContext.request.get("/api/profile")).ok()).toBe(true);
    expect(await db.guardianCredential.findUnique({ where: { studentId: student.id } })).toBeNull();
    const enroll = (batchId: string) => adminContext.request.post("/api/enrollments", {
      ...mutation, data: { userId: student.id, batchId },
    });
    const failed = await enroll("missing-batch");
    expect(failed.ok()).toBe(false);
    expect(await db.guardianCredential.count({ where: { studentId: student.id } })).toBe(0);
    const responses = await Promise.all([enroll(course.id), enroll(nextCourse.id)]);
    expect(responses.map((response) => response.ok())).toEqual([true, true]);
    expect(await db.guardianCredential.count({ where: { studentId: student.id } })).toBe(1);
    const stored = await db.guardianCredential.findUniqueOrThrow({ where: { studentId: student.id } });
    expect((await enroll(course.id)).ok()).toBe(false);
    const afterRetry = await db.guardianCredential.findUniqueOrThrow({ where: { studentId: student.id } });
    expect(afterRetry.passwordHash === stored.passwordHash).toBe(true);

    await db.enrollment.create({ data: { userId: otherStudent.id, batchId: course.id } });
    const attendance = await db.attendanceSession.create({ data: {
      batchId: course.id, date: "2026-12-01",
      records: { create: [{ userId: student.id, present: true }, { userId: otherStudent.id, present: false }] },
    } });
    const fee = await db.studentFee.create({ data: { requestId: randomUUID(), userId: student.id, title: "Guardian test tuition", amountMinor: 150_000, dueDate: "2026-12-01" } });
    await db.feePayment.create({ data: { requestId: randomUUID(), feeId: fee.id, amountMinor: 50_000, paidAt: new Date(), method: "Cash" } });
    await db.studentFee.create({ data: { requestId: randomUUID(), userId: otherStudent.id, title: "Other student fee", amountMinor: 90_000, dueDate: "2026-12-01" } });
    await adminPage.goto("/admin/guardian-access?q=" + encodeURIComponent(otherStudent.email) + "&status=missing");
    await expect(adminPage.getByRole("cell", { name: "Pending", exact: true })).toBeVisible();
    await adminPage.getByRole("button", { name: "Generate", exact: true }).click();
    await expect.poll(() => db.guardianCredential.count({ where: { studentId: otherStudent.id } })).toBe(1);
    await adminPage.goto("/admin/guardian-access");
    await adminPage.getByLabel("Search students").fill(student.email);
    await adminPage.getByRole("button", { name: "Search" }).click();
    await expect(adminPage.getByRole("cell", { name: student.email })).toBeVisible();
    await expect(adminPage.getByRole("cell", { name: new RegExp(course.name) })).toBeVisible();
    await expect(adminPage.getByRole("cell", { name: new RegExp(nextCourse.name) })).toBeVisible();
    await adminPage.getByRole("button", { name: "Reveal" }).click();
    const output = adminPage.getByLabel("Guardian password");
    await expect(output).toBeVisible();
    const guardianPassword = await output.inputValue();
    expect(guardianPassword.length).toBe(32);
    expect(stored.encryptedPassword.includes(guardianPassword)).toBe(false);
    await adminPage.getByRole("button", { name: "Copy", exact: true }).click();
    await expect(adminPage.getByText("Password copied.")).toBeVisible();
    expect(await adminPage.evaluate(async (value) => (await navigator.clipboard.readText()) === value, guardianPassword)).toBe(true);

    const reveal = (context: typeof guardianContext) => context.request.post("/api/admin/guardian-access", {
      ...mutation, data: { studentId: student.id, action: "reveal" },
    });
    expect((await reveal(studentContext)).status()).toBe(403);
    expect((await reveal(guardianContext)).status()).toBe(401);
    await guardianLogin(studentPassword);
    await expect(guardianPage.getByText("Check the student email and Guardian password, then try again.", { exact: true })).toBeVisible();
    await regularLogin(guardianPage, student.email, guardianPassword);
    await expect(guardianPage.getByText("Email, phone number or password is incorrect, or the account is inactive.", { exact: true })).toBeVisible();

    await guardianLogin(guardianPassword);
    await expect(guardianPage).toHaveURL(/\/guardian$/, { timeout: 120_000 });
    await expect(guardianPage.getByRole("heading", { name: "Your student dashboard" })).toBeVisible();
    await expect(guardianPage.getByRole("heading", { name: "Enrolled courses" })).toBeVisible();
    await expect(guardianPage.getByText(student.email)).toBeVisible();
    const fees = guardianPage.getByRole("region", { name: "Outstanding fees" });
    await expect(fees.getByRole("row", { name: /Guardian test tuition.*1 Dec 2026.*1,000/ })).toBeVisible();
    await expect(fees.getByText("Other student fee")).toHaveCount(0);
    for (const name of ["Revision plan", "Recent Q&A", "Released results"]) {
      await expect(guardianPage.getByRole("heading", { name, exact: true })).toHaveCount(0);
    }
    await expect(guardianPage.getByRole("button", { name: "Toggle navigation" })).toHaveCount(0);
    const attendanceRow = guardianPage.getByRole("region", { name: "Attendance records" }).getByRole("row", { name: new RegExp(attendance.date) });
    await expect(attendanceRow.getByRole("cell", { name: "Present" })).toBeVisible();
    await expect(attendanceRow.getByRole("cell", { name: "Absent" })).toHaveCount(0);
    await expect(guardianPage.getByText(otherStudent.name)).toHaveCount(0);
    await expect(guardianPage.getByRole("link", { name: "Open lessons" })).toHaveCount(0);
    for (const width of [390, 768, 1440]) {
      await guardianPage.setViewportSize({ width, height: 900 });
      await expect(guardianPage.getByRole("heading", { name: "Your student dashboard" })).toBeVisible();
      expect(await guardianPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
    expect((await guardianContext.request.get("/api/guardian/routines")).status()).toBe(200);
    expect((await guardianContext.request.get("/api/guardian/routines?studentId=" + otherStudent.id)).status()).toBe(403);
    expect((await guardianContext.request.post("/api/guardian/routines", mutation)).status()).toBe(405);
    expect((await guardianContext.request.patch("/api/profile", { ...mutation, data: { name: "Changed" } })).status()).toBe(401);
    expect((await guardianContext.request.get("/api/billing")).status()).toBe(401);
    expect((await reveal(guardianContext)).status()).toBe(401);
    for (const path of ["/admin/guardian-access", "/teacher", "/student/profile"]) {
      await guardianPage.goto(path);
      await expect(guardianPage).toHaveURL(/\/login$/);
    }
    const otherDashboard = await guardianPage.goto("/guardian/" + otherStudent.id);
    if (otherDashboard?.status() !== 404) {
      await expect(guardianPage.getByText("This page could not be found.", { exact: true })).toBeVisible();
    }

    adminPage.once("dialog", (dialog) => dialog.accept());
    await adminPage.getByRole("button", { name: "Reset", exact: true }).click();
    await expect.poll(async () => (await db.guardianCredential.findUnique({ where: { studentId: student.id } }))?.version).toBe(1);
    expect((await guardianContext.request.get("/api/guardian/routines")).status()).toBe(401);
    await guardianLogin(guardianPassword);
    await expect(guardianPage.getByText("Check the student email and Guardian password, then try again.", { exact: true })).toBeVisible();
    const revealed = await reveal(adminContext);
    expect(revealed.ok()).toBe(true);
    await guardianLogin((await revealed.json()).password);
    await expect(guardianPage).toHaveURL(/\/guardian$/, { timeout: 120_000 });
    await guardianPage.getByRole("button", { name: "Sign out" }).click();
    await expect(guardianPage).toHaveURL(/\/guardian\/login$/);
    expect((await guardianContext.request.get("/api/guardian/routines")).status()).toBe(401);
    expect((await db.user.findUniqueOrThrow({ where: { id: student.id } })).passwordHash === passwordHash).toBe(true);
    expect((await studentContext.request.get("/api/profile")).ok()).toBe(true);
  } finally {
    for (const context of [adminContext, studentContext, guardianContext]) {
      await context.close().catch(() => {});
    }
  }
});
