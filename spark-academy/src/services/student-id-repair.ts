import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { planStudentIdRepairs } from "@/lib/student-id-backfill";
import { check } from "@/lib/security";

async function prepare(tx: Prisma.TransactionClient) {
  const users = await tx.user.findMany({
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, name: true, role: true, studentCode: true, enrollments: { select: { batch: { select: { name: true, studentIdPrefix: true } } } } },
  });
  const plan = planStudentIdRepairs(users.map((user) => ({
    id: user.id, studentCode: user.studentCode,
    prefixes: user.role === "STUDENT" ? user.enrollments.map(({ batch }) => batch.studentIdPrefix) : [],
  })));
  const usersById = new Map(users.map((user) => [user.id, user]));
  return {
    changes: plan.changes.map((change) => ({ ...change, name: usersById.get(change.id)!.name })),
    needsReview: plan.needsReview.map((id) => ({ id, name: usersById.get(id)!.name, studentCode: usersById.get(id)!.studentCode, batches: usersById.get(id)!.enrollments.map(({ batch }) => batch.name) })),
  };
}

export async function previewStudentIdRepairs() {
  return prepare(db);
}

export async function applyStudentIdRepairs(actorId: string, expected: { id: string; oldCode: string | null; newCode: string }[]) {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('spark-student-id'))`;
    const plan = await prepare(tx);
    const actual = plan.changes.map(({ id, oldCode, newCode }) => ({ id, oldCode, newCode }));
    check(JSON.stringify(actual) === JSON.stringify(expected), 409, "The student IDs changed. Review the list again before applying.");
    for (const change of plan.changes) {
      await tx.studentIdRepair.create({ data: { userId: change.id, actorId, oldCode: change.oldCode, newCode: change.newCode } });
      await tx.user.update({ where: { id: change.id }, data: { studentCode: change.newCode } });
    }
    await tx.auditLog.create({ data: { actorId, action: "student-id.repair", resource: `${plan.changes.length} student ID(s)` } });
    return { saved: true, changed: plan.changes.length, needsReview: plan.needsReview.length };
  }, { timeout: 120000 });
}
