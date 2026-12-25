import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";
import { strict as assert } from "node:assert";
import { curriculum } from "../src/lib/curriculum-data";

// This one-shot check must only modify the dedicated local test database.
const url = new URL(process.env.DATABASE_URL || "");
if (!["127.0.0.1", "localhost"].includes(url.hostname) || url.port !== "55432") throw new Error("Local test database required");
url.pathname = "/spark_test";
const db = new PrismaClient({ datasources: { db: { url: url.toString() } } });
const migration = "20261221110000_curriculum_catalog";
const applied = await db.$queryRaw<{ count: bigint }[]>`SELECT count(*)::bigint AS count FROM "_prisma_migrations" WHERE migration_name = ${migration} AND finished_at IS NOT NULL`;
if (applied[0].count) throw new Error("This check must be run before the curriculum migration is applied to the test database");
const token = crypto.randomUUID();
let batchId = "", studentId = "", teacherId = "", chapterId = "", examId = "", questionId = "";
try {
  const subject = await db.subject.upsert({ where: { name: "Physics" }, update: {}, create: { name: "Physics" }, select: { id: true } });
  const batch = await db.batch.create({ data: { name: `Curriculum verification ${token}`, className: "10" }, select: { id: true } });
  batchId = batch.id;
  const student = await db.user.create({ data: { name: "Curriculum test student", email: `${token}-s@example.test`, role: "STUDENT", passwordHash: "unused" }, select: { id: true } });
  studentId = student.id;
  const teacher = await db.user.create({ data: { name: "Curriculum test teacher", email: `${token}-t@example.test`, role: "TEACHER", passwordHash: "unused" }, select: { id: true } });
  teacherId = teacher.id;
  const chapter = await db.chapter.create({ data: { name: `Historic chapter ${token}`, subjectId: subject.id }, select: { id: true } });
  chapterId = chapter.id;
  await db.enrollment.create({ data: { userId: studentId, batchId, restrictSubjects: true, subjectIds: [subject.id] } });
  await db.teacherAssignment.create({ data: { userId: teacherId, batchId, subjectId: subject.id } });
  const exam = await db.exam.create({ data: { title: "Historic exam", chapterId, batchId, durationMinutes: 30, startsAt: new Date("2026-01-01"), endsAt: new Date("2026-01-02"), releaseAt: new Date("2026-01-03") }, select: { id: true } });
  examId = exam.id;
  const question = await db.anonymousQuestion.create({ data: { userId: studentId, batchId, subjectId: subject.id, qaChapterId: chapterId, topic: "Historic question", text: "Test" }, select: { id: true } });
  questionId = question.id;
  const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: url.toString() }, stdio: "inherit" });
  assert.equal(result.status, 0, "Test migration failed");
  const subjects = await db.subject.findMany({ where: { curriculumLevel: { not: null } }, include: { chapters: true } });
  assert.equal(subjects.length, curriculum.length);
  assert.equal(subjects.reduce((sum, item) => sum + item.chapters.filter((chapter) => chapter.curriculumOrder !== null).length, 0), 152);
  const sscPhysics = subjects.find((item) => item.name === "SSC · পদার্থবিজ্ঞান")!;
  assert(sscPhysics);
  const enrollment = await db.enrollment.findUniqueOrThrow({ where: { userId_batchId: { userId: studentId, batchId } } });
  assert(enrollment.subjectIds.includes(subject.id) && enrollment.subjectIds.includes(sscPhysics.id));
  assert(await db.teacherAssignment.findUnique({ where: { userId_batchId_subjectId: { userId: teacherId, batchId, subjectId: subject.id } } }));
  assert(await db.teacherAssignment.findUnique({ where: { userId_batchId_subjectId: { userId: teacherId, batchId, subjectId: sscPhysics.id } } }));
  assert.equal((await db.exam.findUniqueOrThrow({ where: { id: examId } })).chapterId, chapterId);
  assert.equal((await db.anonymousQuestion.findUniqueOrThrow({ where: { id: questionId } })).qaChapterId, chapterId);
  console.log("Curriculum migration verified: 14 subjects, 152 chapters, historical links and assignments preserved.");
} finally {
  if (questionId) await db.anonymousQuestion.deleteMany({ where: { id: questionId } });
  if (examId) await db.exam.deleteMany({ where: { id: examId } });
  if (batchId) { await db.teacherAssignment.deleteMany({ where: { batchId } }); await db.enrollment.deleteMany({ where: { batchId } }); }
  if (chapterId) await db.chapter.deleteMany({ where: { id: chapterId } });
  if (studentId || teacherId) await db.user.deleteMany({ where: { id: { in: [studentId, teacherId].filter(Boolean) } } });
  if (batchId) await db.batch.deleteMany({ where: { id: batchId } });
  await db.$disconnect();
}
