import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { mutate } from "../src/services/platform";
import type { Actor } from "../src/lib/auth";
let admin: Actor, batchId: string, otherBatchId: string, subjectId: string, prefix: string;
const users: string[] = [];
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
  const key = crypto.randomUUID();
  const adminUser = await db.user.create({ data: { name: "ID admin", email: `${key}@id-admin.test`, role: "ADMIN", passwordHash: "test" } });
  admin = adminUser; users.push(admin.id);
  for (let n = 8000; n < 9999; n++) {
    const candidate = String(n);
    if (await db.user.count({ where: { studentCode: { startsWith: candidate } } }) === 0) { prefix = candidate; break; }
  }
  batchId = (await db.batch.create({ data: { name: `ID batch ${key}`, className: "12", studentIdPrefix: prefix } })).id;
  otherBatchId = (await db.batch.create({ data: { name: `ID other ${key}`, className: "9", studentIdPrefix: "2709" } })).id;
  subjectId = (await db.subject.create({ data: { name: `ID subject ${key}` } })).id;
  for (let i = 0; i < 4; i++) users.push((await db.user.create({ data: { name: `ID student ${i}`, email: `${key}-${i}@id-student.test`, role: "STUDENT", passwordHash: "test", ...(i === 0 ? { studentCode: `${prefix}001` } : {}) } })).id);
});
afterAll(async () => {
  await db.auditLog.deleteMany({ where: { actorId: admin.id } });
  await db.enrollment.deleteMany({ where: { userId: { in: users } } });
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.batch.deleteMany({ where: { id: { in: [batchId, otherBatchId] } } });
  await db.subject.deleteMany({ where: { id: subjectId } });
  await db.$disconnect();
});
it("assigns unique sequential IDs during simultaneous enrollment and keeps existing IDs across batches", async () => {
  const payload = (userId: string, batch = batchId) => ({ userId, batchId: batch, subjectIds: [subjectId] });
  await Promise.all([mutate(admin, "enrollments", "POST", payload(users[2])), mutate(admin, "enrollments", "POST", payload(users[3]))]);
  const records = await db.user.findMany({ where: { id: { in: [users[2], users[3]] } }, select: { studentCode: true } });
  expect(records.map((u) => u.studentCode).sort()).toEqual([`${prefix}002`, `${prefix}003`]);
  await mutate(admin, "enrollments", "POST", payload(users[1]));
  await mutate(admin, "enrollments", "POST", payload(users[1], otherBatchId));
  expect((await db.user.findUniqueOrThrow({ where: { id: users[1] } })).studentCode).toBe(`${prefix}001`);
});
