import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { mutate } from "../src/services/platform";
import type { Actor } from "../src/lib/auth";
let teacher = "", batch = "", subject = "", other = "", image = "";
const actor = () => ({ id: teacher, role: "TEACHER" }) as Actor;
const payload = (subjectId: string) => ({ title: "Test exam", batchId: batch, subjectId, chapterName: "Written chapter", durationMinutes: 30, attemptLimit: 1, startsAt: "2027-01-01T00:00:00.000Z", endsAt: "2027-01-01T01:00:00.000Z", releaseAt: "2027-01-01T01:00:00.000Z", published: false, questions: [{ text: "Question", marks: 1, options: ["A", "B", "C", "D"], correctOption: 0 }] });
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
  const token = crypto.randomUUID();
  teacher = (await db.user.create({ data: { name: "Teacher", email: `${token}@example.test`, role: "TEACHER", passwordHash: "test" } })).id;
  batch = (await db.batch.create({ data: { name: `Exam ${token}`, className: "test" } })).id;
  subject = (await db.subject.create({ data: { name: `Exam ${token}` } })).id;
  other = (await db.subject.create({ data: { name: `Other ${token}` } })).id;
  image = (await db.examQuestionImage.create({ data: { ownerId: teacher, mime: "image/png", bytes: Buffer.from("test") } })).id;
  await db.teacherAssignment.create({ data: { userId: teacher, batchId: batch, subjectId: subject } });
});
afterAll(async () => {
  await db.exam.deleteMany({ where: { batchId: batch } });
  await db.examQuestionImage.deleteMany({ where: { id: image } });
  await db.chapter.deleteMany({ where: { subjectId: { in: [subject, other] } } });
  await db.teacherAssignment.deleteMany({ where: { userId: teacher } });
  await db.auditLog.deleteMany({ where: { actorId: teacher } });
  await db.user.deleteMany({ where: { id: teacher } });
  await db.batch.deleteMany({ where: { id: batch } });
  await db.subject.deleteMany({ where: { id: { in: [subject, other] } } });
  await db.$disconnect();
});
it("creates and reuses the typed chapter only for an assigned subject", async () => {
  await expect(mutate(actor(), "exams", "POST", payload(other))).rejects.toThrow();
  const withImage = payload(subject);
  await mutate(actor(), "exams", "POST", { ...withImage, questions: [{ ...withImage.questions[0], imageId: image }] });
  await mutate(actor(), "exams", "POST", payload(subject));
  expect(await db.examQuestion.count({ where: { imageId: image, exam: { batchId: batch } } })).toBe(1);
  expect(await db.chapter.count({ where: { subjectId: subject, name: "Written chapter" } })).toBe(1);
  expect(await db.exam.count({ where: { batchId: batch, chapter: { name: "Written chapter", subjectId: subject } } })).toBe(2);
});
