import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { getData, mutate } from "../src/services/platform";
import type { Actor } from "../src/lib/auth";
let admin: Actor, student: Actor, batchId: string, prefix: string;
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
  const token = crypto.randomUUID();
  admin = await db.user.create({ data: { name: "Repair admin", email: `${token}@repair-admin.test`, role: "ADMIN", passwordHash: "test" } });
  student = await db.user.create({ data: { name: "Repair student", email: `${token}@repair-student.test`, role: "STUDENT", passwordHash: "test", studentCode: `invalid-${token}` } });
  for (let n = 8000; n < 9999; n++) { const candidate = String(n); if (!await db.user.count({ where: { studentCode: { startsWith: candidate } } })) { prefix = candidate; break; } }
  batchId = (await db.batch.create({ data: { name: `Repair ${token}`, className: "12", studentIdPrefix: prefix } })).id;
  await db.enrollment.create({ data: { userId: student.id, batchId } });
});
afterAll(async () => {
  await db.auditLog.deleteMany({ where: { actorId: admin.id } });
  await db.enrollment.deleteMany({ where: { userId: student.id } });
  await db.user.deleteMany({ where: { id: { in: [admin.id, student.id] } } });
  await db.batch.deleteMany({ where: { id: batchId } });
  await db.$disconnect();
});
it("previews repairs for admins, rejects stale previews and records the old ID", async () => {
  await expect(getData(student, "student-id-repairs", new URLSearchParams())).rejects.toThrow();
  const preview = await getData(admin, "student-id-repairs", new URLSearchParams()) as { changes: { id: string; oldCode: string | null; newCode: string }[] };
  const change = preview.changes.find((item) => item.id === student.id)!;
  expect(change.newCode).toBe(`${prefix}001`);
  const changes = preview.changes.map(({ id, oldCode, newCode }) => ({ id, oldCode, newCode }));
  await db.user.update({ where: { id: student.id }, data: { studentCode: "different-invalid" } });
  await expect(mutate(admin, "student-id-repairs", "POST", { confirm: true, changes })).rejects.toThrow("Review the list again");
  await db.user.update({ where: { id: student.id }, data: { studentCode: change.oldCode } });
  await mutate(admin, "student-id-repairs", "POST", { confirm: true, changes });
  expect((await db.user.findUniqueOrThrow({ where: { id: student.id } })).studentCode).toBe(`${prefix}001`);
  expect(await db.studentIdRepair.findFirst({ where: { userId: student.id } })).toMatchObject({ oldCode: change.oldCode, newCode: `${prefix}001`, actorId: admin.id });
});
