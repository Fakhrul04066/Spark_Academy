import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";
import { strict as assert } from "node:assert";

const url = new URL(process.env.DATABASE_URL || "");
if (!["127.0.0.1", "localhost"].includes(url.hostname) || url.port !== "55432") throw new Error("Local test database required");
url.pathname = "/spark_test";
const db = new PrismaClient({ datasources: { db: { url: url.toString() } } });
const migration = "20261221130000_hsc_math_alias";
const applied = await db.$queryRaw<{ count: bigint }[]>`SELECT count(*)::bigint AS count FROM "_prisma_migrations" WHERE migration_name = ${migration} AND finished_at IS NOT NULL`;
if (applied[0].count) throw new Error("Run before applying the HSC Math migration to the test database");
const token = crypto.randomUUID();
let batchId = "", studentId = "", teacherId = "", questionId = "";
try {
  const old = await db.subject.upsert({ where: { name: "Math" }, update: {}, create: { name: "Math" }, select: { id: true } });
  batchId = (await db.batch.create({ data: { name: `HSC Math verification ${token}`, className: "12" }, select: { id: true } })).id;
  studentId = (await db.user.create({ data: { name: "Math student", email: `${token}-s@example.test`, role: "STUDENT", passwordHash: "unused" }, select: { id: true } })).id;
  teacherId = (await db.user.create({ data: { name: "Math teacher", email: `${token}-t@example.test`, role: "TEACHER", passwordHash: "unused" }, select: { id: true } })).id;
  await db.enrollment.create({ data: { userId: studentId, batchId, restrictSubjects: true, subjectIds: [old.id] } });
  await db.teacherAssignment.create({ data: { userId: teacherId, batchId, subjectId: old.id } });
  questionId = (await db.anonymousQuestion.create({ data: { userId: studentId, batchId, subjectId: old.id, topic: "Historic math", text: "Test" }, select: { id: true } })).id;
  const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: url.toString() }, stdio: "inherit" });
  assert.equal(result.status, 0, "Test migration failed");
  const targets = await db.subject.findMany({ where: { name: { in: ["HSC · উচ্চতর গণিত ১ম পত্র", "HSC · উচ্চতর গণিত ২য় পত্র"] } }, select: { id: true } });
  assert.equal(targets.length, 2);
  const enrollment = await db.enrollment.findUniqueOrThrow({ where: { userId_batchId: { userId: studentId, batchId } } });
  assert([old.id, ...targets.map((item) => item.id)].every((id) => enrollment.subjectIds.includes(id)));
  assert.equal(await db.teacherAssignment.count({ where: { userId: teacherId, batchId, subjectId: { in: [old.id, ...targets.map((item) => item.id)] } } }), 3);
  assert.equal((await db.anonymousQuestion.findUniqueOrThrow({ where: { id: questionId } })).subjectId, old.id);
  console.log("HSC Math mapping verified with historical enrollment, assignment, and question preserved.");
} finally {
  if (questionId) await db.anonymousQuestion.deleteMany({ where: { id: questionId } });
  if (batchId) { await db.teacherAssignment.deleteMany({ where: { batchId } }); await db.enrollment.deleteMany({ where: { batchId } }); }
  if (studentId || teacherId) await db.user.deleteMany({ where: { id: { in: [studentId, teacherId].filter(Boolean) } } });
  if (batchId) await db.batch.deleteMany({ where: { id: batchId } });
  await db.$disconnect();
}
