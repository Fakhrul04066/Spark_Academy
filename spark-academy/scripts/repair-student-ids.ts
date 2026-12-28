import { writeFile } from "node:fs/promises";
import { db } from "../src/lib/db";
import { planStudentIdRepairs } from "../src/lib/student-id-backfill";

const apply = process.argv.includes("--apply");
const backupIndex = process.argv.indexOf("--backup");
const backupPath = backupIndex >= 0 ? process.argv[backupIndex + 1] : undefined;
if (apply && !backupPath) throw new Error("Provide --backup <new-file> when applying repairs.");
try {
  const summary = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('spark-student-id'))`;
    const users = await tx.user.findMany({
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, studentCode: true, role: true, enrollments: { select: { batch: { select: { studentIdPrefix: true } } } } },
    });
    const plan = planStudentIdRepairs(users.map((user) => ({
      id: user.id, studentCode: user.studentCode,
      prefixes: user.role === "STUDENT" ? user.enrollments.map((enrollment) => enrollment.batch.studentIdPrefix) : [],
    })));
    if (apply) {
      await writeFile(backupPath!, JSON.stringify({ createdAt: new Date().toISOString(), changes: plan.changes }, null, 2), { flag: "wx", mode: 0o600 });
      for (const change of plan.changes) await tx.user.update({ where: { id: change.id }, data: { studentCode: change.newCode } });
    }
    return { mode: apply ? "applied" : "preview", changes: plan.changes.length, needsReview: plan.needsReview.length };
  }, { timeout: 120000 });
  console.log(JSON.stringify(summary));
} finally {
  await db.$disconnect();
}
