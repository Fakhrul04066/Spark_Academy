import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { mutate } from "../src/services/platform";
import type { Actor } from "../src/lib/auth";
let admin = "", teacher = "", batch = "", batchB = "", subjectA = "", subjectB = "";
const actor = () => ({ id: admin, role: "ADMIN" }) as Actor;
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
  const token = crypto.randomUUID();
  admin = (await db.user.create({ data: { name: "Admin", email: `a${token}@example.test`, role: "ADMIN", passwordHash: "test" } })).id;
  teacher = (await db.user.create({ data: { name: "Teacher", email: `t${token}@example.test`, role: "TEACHER", passwordHash: "test" } })).id;
  batch = (await db.batch.create({ data: { name: `Assignment ${token}`, className: "test" } })).id;
  batchB = (await db.batch.create({ data: { name: `Assignment B ${token}`, className: "test" } })).id;
  subjectA = (await db.subject.create({ data: { name: `A ${token}` } })).id;
  subjectB = (await db.subject.create({ data: { name: `B ${token}` } })).id;
});
afterAll(async () => {
  await db.teacherAssignment.deleteMany({ where: { userId: teacher } });
  await db.auditLog.deleteMany({ where: { actorId: admin } });
  await db.user.deleteMany({ where: { id: { in: [admin, teacher] } } });
  await db.batch.deleteMany({ where: { id: { in: [batch, batchB] } } });
  await db.subject.deleteMany({ where: { id: { in: [subjectA, subjectB] } } });
  await db.$disconnect();
});
it("assigns multiple subjects atomically and skips existing assignments", async () => {
  await mutate(actor(), "assignments", "POST", { userId: teacher, batchId: batch, subjectId: subjectA });
  await mutate(actor(), "assignments", "POST", { userId: teacher, batchId: batch, subjectIds: [subjectA, subjectB] });
  expect(await db.teacherAssignment.count({ where: { userId: teacher, batchId: batch } })).toBe(2);
  await mutate(actor(), "assignments", "POST", { userId: teacher, batchIds: [batch, batchB], subjectIds: [subjectA, subjectB] });
  expect(await db.teacherAssignment.count({ where: { userId: teacher, batchId: { in: [batch, batchB] } } })).toBe(4);
  await expect(mutate(actor(), "assignments", "POST", { userId: teacher, batchIds: [batch, "missing"], subjectIds: [subjectA] })).rejects.toThrow("valid batches");
  expect(await db.teacherAssignment.count({ where: { userId: teacher } })).toBe(4);
  await expect(mutate(actor(), "assignments", "POST", { userId: teacher, batchId: batch, subjectIds: [subjectA, "missing"] })).rejects.toThrow("valid subjects");
  expect(await db.teacherAssignment.count({ where: { userId: teacher, batchId: batch } })).toBe(2);
  await expect(mutate({ id: teacher, role: "TEACHER" } as Actor, "assignments", "POST", { userId: teacher, batchId: batch, subjectIds: [subjectA] })).rejects.toThrow();
});
