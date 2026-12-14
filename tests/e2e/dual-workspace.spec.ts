import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const url = new URL(process.env.DATABASE_URL || "http://invalid");
test.skip(!["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/spark_test",
  "Requires an isolated local spark_test database");
test.afterAll(() => db.$disconnect());

test("an assigned admin switches workspaces and records a class as teacher", async ({ page, request, baseURL }) => {
  const tag = randomUUID().slice(0, 8);
  const password = "LocalDualWorkspaceTesting2026";
  const passwordHash = await hash(password, 4);
  const [admin, student, batch, otherBatch, subject, otherSubject] = await Promise.all([
    db.user.create({ data: { role: "ADMIN", email: `admin-${tag}@example.test`, name: "Teaching admin", passwordHash } }),
    db.user.create({ data: { role: "STUDENT", email: `learner-${tag}@example.test`, name: "Class learner", passwordHash } }),
    db.batch.create({ data: { name: `Assigned batch ${tag}`, className: "HSC" } }),
    db.batch.create({ data: { name: `Other batch ${tag}`, className: "HSC" } }),
    db.subject.create({ data: { name: `Assigned subject ${tag}` } }),
    db.subject.create({ data: { name: `Other subject ${tag}` } }),
  ]);
  await db.enrollment.create({ data: { userId: student.id, batchId: batch.id } });
  const origin = new URL(baseURL!).origin;
  const headers = { origin };
  const date = new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 10);
  const attendance = {
    batchId: batch.id, subjectId: subject.id, date, classNumber: 1,
    records: [{ userId: student.id, present: true }],
  };

  try {
    expect((await request.get("/api/catalog?workspace=teacher")).status()).toBe(401);
    await page.goto("/login");
    await page.locator("#login-email").fill(admin.email);
    await page.locator("#login-password").fill(password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page).toHaveURL(/\/admin$/);
    expect((await page.request.get("/api/catalog?workspace=teacher")).status()).toBe(403);
    await page.goto("/admin/routines");
    await page.getByRole("button", { name: "Add class" }).click();
    await page.getByLabel("Batch", { exact: true }).selectOption(batch.id);
    await page.getByLabel("Subject", { exact: true }).selectOption(subject.name);
    await page.getByLabel("Teacher", { exact: true }).selectOption({ label: admin.name + " (You)" });
    await page.getByLabel("Classroom / delivery mode").fill("Room 1");
    await page.getByLabel("Start (your device time)").fill("2027-01-20T10:00");
    await page.getByLabel("End (your device time)").fill("2027-01-20T11:00");
    const routine = page.waitForResponse((response) =>
      response.request().method() === "POST" && response.url().endsWith("/api/routines"));
    await page.getByRole("button", { name: "Save record" }).click();
    expect((await routine).status()).toBe(201);
    await expect.poll(() => db.teacherAssignment.count({
      where: { userId: admin.id, batchId: batch.id, subjectId: subject.id },
    })).toBe(1);
    const teacherLink = page.getByRole("link", { name: "Switch to Teacher Dashboard" });
    await expect(teacherLink).toBeAttached();
    if (!await teacherLink.isVisible())
      await page.getByRole("button", { name: "Toggle navigation" }).click();
    const teacherCatalog = page.waitForResponse((response) =>
      response.url().includes("/api/catalog?workspace=teacher"));
    await teacherLink.click();
    await expect(page).toHaveURL(/\/teacher$/);
    await page.getByRole("button", { name: "Switch to day mode" }).click();
    await expect(page.locator(".app-shell")).toHaveAttribute("data-theme", "day");
    await expect(page.locator(".sidebar nav a").first()).toHaveCSS("color", "rgb(21, 36, 57)");
    const wordmark = page.locator(".sidebar .site-wordmark");
    await expect(wordmark).toHaveCSS("background-color", "rgb(20, 20, 20)");
    await expect.poll(() => wordmark.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    const { data: catalog } = await (await teacherCatalog).json();
    expect(catalog.batches.map(({ id }: { id: string }) => id)).toEqual([batch.id]);
    expect(catalog.subjects.map(({ id }: { id: string }) => id)).toEqual([subject.id]);
    expect((await page.request.get("/api/assignments?workspace=teacher")).status()).toBe(403);
    expect((await page.request.post("/api/attendance?workspace=teacher", {
      headers, data: { ...attendance, subjectId: otherSubject.id },
    })).status()).toBe(403);
    expect((await page.request.post("/api/attendance?workspace=teacher", {
      headers, data: { ...attendance, batchId: otherBatch.id },
    })).status()).toBe(403);
    await page.goto("/teacher/attendance");
    await expect(page.locator(".app-shell")).toHaveAttribute("data-theme", "day");
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await expect(page.locator(".app-shell")).toHaveAttribute("data-theme", "dark");
    await page.getByText("Record class attendance", { exact: true }).click();
    const form = page.locator("details[open] form").filter({ has: page.getByRole("button", { name: "Save attendance" }) });
    await expect(form.locator(`option[value="${batch.id}"]`)).toHaveCount(1);
    await expect(form.locator(`option[value="${otherBatch.id}"]`)).toHaveCount(0);
    await form.locator('select[name="batchId"]').selectOption(batch.id);
    await form.locator('select[name="subjectId"]').selectOption(subject.id);
    await expect(form.locator(`option[value="${otherSubject.id}"]`)).toHaveCount(0);
    await form.getByLabel("Class number").fill("1");
    await form.getByLabel("Date", { exact: true }).fill(date);
    await expect(form.getByRole("checkbox", { name: student.name })).toBeChecked();
    const saved = page.waitForResponse((response) =>
      response.request().method() === "POST" && response.url().includes("/api/attendance?workspace=teacher"));
    await form.getByRole("button", { name: "Save attendance" }).click();
    expect((await saved).status()).toBe(201);
    expect((await page.request.post("/api/attendance?workspace=teacher", { headers, data: attendance })).status()).toBe(201);

    const records = await db.teacherClassRecord.findMany({ where: { teacherId: admin.id } });
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ batchId: batch.id, subjectId: subject.id, classNumber: 1, date });
    const adminLink = page.getByRole("link", { name: "Switch to Admin Dashboard" });
    if (!await adminLink.isVisible())
      await page.getByRole("button", { name: "Toggle navigation" }).click();
    await adminLink.click();
    await expect(page).toHaveURL(/\/admin$/);
    const profile = await page.request.get("/api/profile");
    expect((await profile.json()).data).toMatchObject({ id: admin.id, role: "ADMIN" });
    const ledger = await page.request.get("/api/teacher-payments?teacherId=" + admin.id);
    expect((await ledger.json()).data.classCount).toBe(1);
  } finally {
    await db.classRoutine.deleteMany({ where: { batchId: batch.id } });
    await db.notification.deleteMany({ where: { userId: student.id } });
    await db.attendanceRecord.deleteMany({ where: { userId: student.id } });
    await db.attendanceSession.deleteMany({ where: { batchId: batch.id } });
    await db.teacherClassRecord.deleteMany({ where: { teacherId: admin.id } });
    await db.teacherAssignment.deleteMany({ where: { userId: admin.id } });
    await db.enrollment.deleteMany({ where: { userId: student.id } });
    await db.auditLog.deleteMany({ where: { actorId: admin.id } });
    await db.user.deleteMany({ where: { id: { in: [admin.id, student.id] } } });
    await db.batch.deleteMany({ where: { id: { in: [batch.id, otherBatch.id] } } });
    await db.subject.deleteMany({ where: { id: { in: [subject.id, otherSubject.id] } } });
  }
});
