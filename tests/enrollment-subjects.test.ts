import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { readQa, createQaQuestion } from "../src/services/qa-access";
import type { Actor } from "../src/lib/auth";
import { getData } from "../src/services/platform";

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

it("only offers curriculum subjects for the selected batch level", async () => {
  const token = crypto.randomUUID();
  const ssc = await db.subject.create({ data: { name: `SSC test ${token}`, curriculumLevel: "SSC" } });
  const hsc = await db.subject.create({ data: { name: `HSC test ${token}`, curriculumLevel: "HSC" } });
  try {
    await db.batch.update({ where: { id: batchId }, data: { className: "10" } });
    await db.enrollment.update({ where: { userId_batchId: { userId, batchId } }, data: { restrictSubjects: true, subjectIds: [allowed, ssc.id, hsc.id] } });
    const board = await readQa({ id: userId, role: "STUDENT" } as Actor, new URLSearchParams());
    expect(board.assignments.some((row) => row.subjectId === ssc.id)).toBe(true);
    expect(board.assignments.some((row) => row.subjectId === hsc.id)).toBe(false);
    await expect(createQaQuestion(userId, { batchId, subjectId: hsc.id, topic: "Test", text: "Test" })).rejects.toThrow("not available for this batch");
  } finally {
    await db.enrollment.update({ where: { userId_batchId: { userId, batchId } }, data: { restrictSubjects: false, subjectIds: [] } });
    await db.batch.update({ where: { id: batchId }, data: { className: "test" } });
    await db.subject.deleteMany({ where: { id: { in: [ssc.id, hsc.id] } } });
  }
});

it("hides a retired chapter from new choices while preserving historical questions", async () => {
  const chapter = await db.chapter.create({ data: { subjectId: allowed, name: `Retired ${crypto.randomUUID()}`, hiddenFromCatalog: true } });
  let questionId = "";
  try {
    const question = await db.anonymousQuestion.create({ data: { userId, batchId, subjectId: allowed, qaChapterId: chapter.id, topic: "Historic", text: "Historic question" } });
    questionId = question.id;
    const board = await readQa({ id: userId, role: "STUDENT" } as Actor, new URLSearchParams());
    expect(board.items.find((item) => item.id === question.id)?.chapter).toBe(chapter.name);
    expect(board.assignments.flatMap((item) => item.subject.chapters).some((item) => item.id === chapter.id)).toBe(false);
    expect((await getData({ id: "test-admin", role: "ADMIN" } as Actor, "chapters", new URLSearchParams({ subjectId: allowed })) as { id: string }[]).some((item) => item.id === chapter.id)).toBe(false);
    await expect(createQaQuestion(userId, { batchId, subjectId: allowed, qaChapterId: chapter.id, topic: "New", text: "Question" })).rejects.toThrow("Select a chapter");
  } finally {
    if (questionId) await db.anonymousQuestion.deleteMany({ where: { id: questionId } });
    await db.chapter.deleteMany({ where: { id: chapter.id } });
  }
});
