import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { getData, mutate } from "../src/services/platform";
import { workspaceActor } from "../src/lib/workspace-actor";
import type { Actor } from "../src/lib/auth";
let adminId = "", batchId = "", subjectId = "";
const admin = () => ({ id: adminId, role: "ADMIN" }) as Actor;
const teacherView = () => workspaceActor(admin(), "https://example.test/api/catalog", "https://example.test/teacher");
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
  const token = crypto.randomUUID();
  adminId = (await db.user.create({ data: { name: "Admin teacher", email: `${token}@example.test`, role: "ADMIN", passwordHash: "test" } })).id;
  batchId = (await db.batch.create({ data: { name: `Admin teacher ${token}`, className: "test" } })).id;
  subjectId = (await db.subject.create({ data: { name: `Admin teacher ${token}` } })).id;
});
afterAll(async () => {
  await db.teacherClassRecord.deleteMany({ where: { teacherId: adminId } });
  await db.teacherAssignment.deleteMany({ where: { userId: adminId } });
  await db.auditLog.deleteMany({ where: { actorId: adminId } });
  await db.user.deleteMany({ where: { id: adminId } });
  await db.batch.deleteMany({ where: { id: batchId } });
  await db.subject.deleteMany({ where: { id: subjectId } });
  await db.$disconnect();
});
it("lets an admin be assigned, earn class payments and view their own teacher records", async () => {
  const catalog = await getData(admin(), "catalog", new URLSearchParams()) as { teachers: { id: string }[] };
  expect(catalog.teachers.some((item) => item.id === adminId)).toBe(true);
  await mutate(admin(), "assignments", "POST", { userId: adminId, batchId, subjectId });
  await mutate(admin(), "class-records", "POST", { teacherId: adminId, batchId, subjectId, classNumber: 1, amountTaka: "150", date: "2026-01-01", adminComment: "", payment: "Unpaid" });
  const ledger = await getData(teacherView(), "teacher-payments", new URLSearchParams()) as { totalMinor: number };
  expect(ledger.totalMinor).toBe(15000);
  const records = await getData(teacherView(), "class-records", new URLSearchParams()) as { teacherId: string }[];
  expect(records.every((record) => record.teacherId === adminId)).toBe(true);
  const adminRecords = await getData(admin(), "class-records", new URLSearchParams({ teacherId: adminId })) as { teacherId: string }[];
  expect(adminRecords).toHaveLength(1);
  expect(adminRecords[0].teacherId).toBe(adminId);
  expect(await getData(admin(), "class-records", new URLSearchParams({ teacherId: "" }))).toEqual([]);
  expect(await getData(admin(), "class-records", new URLSearchParams({ teacherId: crypto.randomUUID() }))).toEqual([]);
  const adminLedger = await getData(admin(), "teacher-payments", new URLSearchParams({ teacherId: adminId })) as { totalMinor: number };
  expect(adminLedger.totalMinor).toBe(15000);
  expect(workspaceActor({ id: "teacher", role: "TEACHER" } as Actor, "https://example.test/api/a", "https://example.test/admin").role).toBe("TEACHER");
  expect(workspaceActor(admin(), "https://example.test/api/a", "https://other.test/teacher").role).toBe("ADMIN");
});

it("only lets an admin grant an active teacher admin access without losing teaching records", async () => {
  const teacher = await db.user.create({ data: { name: "Teacher promotion", email: `${crypto.randomUUID()}@example.test`, role: "TEACHER", teacherCode: crypto.randomUUID(), passwordHash: "test" } });
  try {
    await db.teacherAssignment.create({ data: { userId: teacher.id, batchId, subjectId } });
    await expect(mutate(teacher, "grant-admin", "POST", { teacherId: teacher.id })).rejects.toThrow();
    await mutate(admin(), "grant-admin", "POST", { teacherId: teacher.id });
    expect(await db.user.findUniqueOrThrow({ where: { id: teacher.id } })).toMatchObject({ role: "ADMIN", sessionVersion: 1 });
    expect(await db.teacherAssignment.count({ where: { userId: teacher.id } })).toBe(1);
    const teachers = await getData(admin(), "teachers", new URLSearchParams({ q: "Teacher promotion" })) as { id: string }[];
    expect(teachers.some((item) => item.id === teacher.id)).toBe(true);
    expect(workspaceActor({ ...teacher, role: "ADMIN" }, "https://example.test/api/catalog", "https://example.test/teacher").role).toBe("TEACHER");
  } finally {
    await db.teacherAssignment.deleteMany({ where: { userId: teacher.id } });
    await db.auditLog.deleteMany({ where: { resource: teacher.id } });
    await db.user.delete({ where: { id: teacher.id } });
  }
});
