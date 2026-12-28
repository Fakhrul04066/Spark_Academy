import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { getData } from "../src/services/platform";
import type { Actor } from "../src/lib/auth";
let admin: Actor, studentId: string, hiddenId: string, visibleId: string;
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
  const token = crypto.randomUUID();
  admin = await db.user.create({ data: { name: "Archive admin", email: `${token}@archive-admin.test`, role: "ADMIN", passwordHash: "test" } });
  studentId = (await db.user.create({ data: { name: "Archive student", email: `${token}@archive-student.test`, role: "STUDENT", passwordHash: "test" } })).id;
  hiddenId = (await db.batch.create({ data: { name: `Archived ${token}`, className: "test", archived: true } })).id;
  visibleId = (await db.batch.create({ data: { name: `Visible ${token}`, className: "test" } })).id;
  await db.enrollment.create({ data: { userId: studentId, batchId: hiddenId } });
});
afterAll(async () => {
  await db.enrollment.deleteMany({ where: { userId: studentId } });
  await db.batch.deleteMany({ where: { id: { in: [hiddenId, visibleId] } } });
  await db.user.deleteMany({ where: { id: { in: [admin.id, studentId] } } });
  await db.$disconnect();
});
it("hides archived batches from management and selectors without deleting their records", async () => {
  const list = await getData(admin, "batches", new URLSearchParams({ q: "Archived" })) as { id: string }[];
  expect(list.some((batch) => batch.id === hiddenId)).toBe(false);
  const catalog = await getData(admin, "catalog", new URLSearchParams()) as { batches: { id: string }[] };
  expect(catalog.batches.some((batch) => batch.id === hiddenId)).toBe(false);
  expect(catalog.batches.some((batch) => batch.id === visibleId)).toBe(true);
  expect(await db.enrollment.count({ where: { userId: studentId, batchId: hiddenId } })).toBe(1);
});
