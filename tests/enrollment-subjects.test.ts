import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { readQa, createQaQuestion } from "../src/services/qa-access";
import type { Actor } from "../src/lib/auth";

let userId = "", batchId = "", allowed = "", excluded = "";
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use the isolated test database");
  const token = crypto.randomUUID();
  userId = (await db.user.create({ data: { name: "Subject test", email: `${token}@example.test`, role: "STUDENT", passwordHash: "test" } })).id;
  batchId = (await db.batch.create({ data: { name: `Subject test ${token}`, className: "test" } })).id;
  allowed = (await db.subject.create({ data: { name: `Allowed ${token}` } })).id;
  excluded = (await db.subject.create({ data: { name: `Excluded ${token}` } })).id;
  await db.enrollment.create({ data: { userId, batchId, subjectIds: [allowed], restrictSubjects: true } });
});
afterAll(async () => {
  await db.anonymousQuestion.deleteMany({ where: { userId } });
  await db.enrollment.deleteMany({ where: { userId } });
  await db.user.deleteMany({ where: { id: userId } });
  await db.batch.deleteMany({ where: { id: batchId } });
  await db.subject.deleteMany({ where: { id: { in: [allowed, excluded] } } });
  await db.$disconnect();
});
it("only offers selected subjects and rejects questions for other subjects", async () => {
  const board = await readQa({ id: userId, role: "STUDENT" } as Actor, new URLSearchParams());
  expect(board.assignments.map((row) => row.subjectId)).toEqual([allowed]);
  expect(board.subjects.map((row) => row.id)).toEqual([allowed]);
  await expect(createQaQuestion(userId, { batchId, subjectId: excluded, topic: "Test", text: "Test" })).rejects.toThrow("not included");
  await expect(createQaQuestion(userId, { batchId, subjectId: allowed, topic: "Test", text: "Test" })).resolves.toMatchObject({ subjectId: allowed });
  await db.enrollment.update({ where: { userId_batchId: { userId, batchId } }, data: { restrictSubjects: false } });
  const legacy = await readQa({ id: userId, role: "STUDENT" } as Actor, new URLSearchParams());
  expect(legacy.assignments.some((row) => row.subjectId === excluded)).toBe(true);
});
