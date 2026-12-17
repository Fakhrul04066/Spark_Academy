import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { mutate } from "../src/services/platform";
import type { Actor } from "../src/lib/auth";
let adminId = "", studentId = "", protectedId = "", batchId = "";
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
  const token = crypto.randomUUID();
  adminId = (await db.user.create({ data: { name: "Delete admin", email: `a${token}@example.test`, role: "ADMIN", passwordHash: "test" } })).id;
  studentId = (await db.user.create({ data: { name: "Delete student", email: `s${token}@example.test`, role: "STUDENT", passwordHash: "test" } })).id;
  protectedId = (await db.user.create({ data: { name: "Protected student", email: `p${token}@example.test`, role: "STUDENT", passwordHash: "test" } })).id;
  batchId = (await db.batch.create({ data: { name: `Delete test ${token}`, className: "test" } })).id;
  await db.enrollment.createMany({ data: [{ userId: studentId, batchId }, { userId: protectedId, batchId }] });
  await db.notification.create({ data: { userId: protectedId, title: "History", message: "History", path: "/student" } });
});
afterAll(async () => {
  await db.notification.deleteMany({ where: { userId: { in: [studentId, protectedId] } } });
  await db.enrollment.deleteMany({ where: { userId: { in: [studentId, protectedId] } } });
  await db.auditLog.deleteMany({ where: { actorId: adminId } });
  await db.user.deleteMany({ where: { id: { in: [adminId, studentId, protectedId] } } });
  await db.batch.deleteMany({ where: { id: batchId } });
  await db.$disconnect();
});
it("permits only admins to delete an eligible student and preserves history on failure", async () => {
  await expect(mutate({ id: studentId, role: "STUDENT" } as Actor, "students", "DELETE", { id: studentId })).rejects.toThrow();
  await expect(mutate({ id: adminId, role: "ADMIN" } as Actor, "students", "DELETE", { id: protectedId })).rejects.toThrow("related history");
  expect(await db.enrollment.findUnique({ where: { userId_batchId: { userId: protectedId, batchId } } })).not.toBeNull();
  await mutate({ id: adminId, role: "ADMIN" } as Actor, "students", "DELETE", { id: studentId });
  expect(await db.user.findUnique({ where: { id: studentId } })).toBeNull();
  expect(await db.auditLog.findFirst({ where: { actorId: adminId, action: "account.delete", resource: studentId } })).not.toBeNull();
});
