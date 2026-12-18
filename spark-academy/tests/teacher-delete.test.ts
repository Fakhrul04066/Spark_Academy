import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { mutate } from "../src/services/platform";
import type { Actor } from "../src/lib/auth";

let admin = "", teacher = "", protectedTeacher = "", batch = "", subject = "";
const actor = (id: string, role: "ADMIN" | "TEACHER") => ({ id, role }) as Actor;
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
  const token = crypto.randomUUID();
  admin = (await db.user.create({ data: { name: "Admin", email: `a${token}@example.test`, role: "ADMIN", passwordHash: "test" } })).id;
  teacher = (await db.user.create({ data: { name: "Teacher", email: `t${token}@example.test`, role: "TEACHER", passwordHash: "test" } })).id;
  protectedTeacher = (await db.user.create({ data: { name: "Teacher with history", email: `p${token}@example.test`, role: "TEACHER", passwordHash: "test" } })).id;
  batch = (await db.batch.create({ data: { name: `Teacher delete ${token}`, className: "test" } })).id;
  subject = (await db.subject.create({ data: { name: `Teacher delete ${token}` } })).id;
  await db.teacherAssignment.createMany({ data: [{ userId: teacher, batchId: batch, subjectId: subject }, { userId: protectedTeacher, batchId: batch, subjectId: subject }] });
  await db.notification.create({ data: { userId: protectedTeacher, title: "History", message: "History", path: "/teacher" } });
});
afterAll(async () => {
  await db.notification.deleteMany({ where: { userId: { in: [teacher, protectedTeacher] } } });
  await db.teacherAssignment.deleteMany({ where: { userId: { in: [teacher, protectedTeacher] } } });
  await db.auditLog.deleteMany({ where: { actorId: admin } });
  await db.user.deleteMany({ where: { id: { in: [admin, teacher, protectedTeacher] } } });
  await db.batch.deleteMany({ where: { id: batch } });
  await db.subject.deleteMany({ where: { id: subject } });
  await db.$disconnect();
});
it("restricts teacher deletion to admins and preserves history and assignments on failure", async () => {
  await expect(mutate(actor(teacher, "TEACHER"), "teachers", "DELETE", { id: teacher })).rejects.toThrow();
  await expect(mutate(actor(admin, "ADMIN"), "students", "DELETE", { id: teacher })).rejects.toThrow("not found");
  await expect(mutate(actor(admin, "ADMIN"), "teachers", "DELETE", { id: protectedTeacher })).rejects.toThrow("related history");
  expect(await db.teacherAssignment.count({ where: { userId: protectedTeacher } })).toBe(1);
  await db.teacherClassRecord.create({ data: { teacherId: protectedTeacher, batchId: batch, subjectId: subject, classNumber: 1, amountMinor: 100, date: "2026-12-17" } });
  await db.classRoutine.create({ data: { teacherId: protectedTeacher, batchId: batch, subject: "Test", location: "Test", startsAt: new Date(), endsAt: new Date() } });
  await mutate(actor(admin, "ADMIN"), "teachers", "DELETE", { id: protectedTeacher, deleteHistory: true });
  expect(await db.user.findUnique({ where: { id: protectedTeacher } })).toBeNull();
  expect(await db.teacherClassRecord.count({ where: { teacherId: protectedTeacher } })).toBe(0);
  expect(await db.classRoutine.count({ where: { teacherId: protectedTeacher } })).toBe(0);
  expect(await db.notification.count({ where: { userId: protectedTeacher } })).toBe(0);
  await mutate(actor(admin, "ADMIN"), "teachers", "DELETE", { id: teacher });
  expect(await db.user.findUnique({ where: { id: teacher } })).toBeNull();
  expect(await db.teacherAssignment.count({ where: { userId: teacher } })).toBe(0);
  expect(await db.auditLog.findFirst({ where: { actorId: admin, action: "account.delete", resource: teacher } })).not.toBeNull();
});
