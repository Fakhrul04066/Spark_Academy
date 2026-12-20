import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { mutate } from "../src/services/platform";
import type { Actor } from "../src/lib/auth";
let admin = "", student = "", email = "";
beforeAll(async () => {
 if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
 const token = crypto.randomUUID(); email = `s${token}@example.test`;
 admin = (await db.user.create({ data: { name: "Admin", email: `a${token}@example.test`, role: "ADMIN", passwordHash: "test" } })).id;
 student = (await db.user.create({ data: { name: "Student", email, role: "STUDENT", passwordHash: "original" } })).id;
});
afterAll(async () => { await db.auditLog.deleteMany({ where: { actorId: admin } }); await db.user.deleteMany({ where: { id: { in: [admin, student] } } }); await db.$disconnect(); });
it("only allows admins to convert an existing student, retaining the password", async () => {
 await expect(mutate({ id: student, role: "STUDENT" } as Actor, "promote-teacher", "POST", { email, teacherCode: "test-teacher" })).rejects.toThrow();
 await mutate({ id: admin, role: "ADMIN" } as Actor, "promote-teacher", "POST", { email, teacherCode: "test-teacher" });
 expect(await db.user.findUnique({ where: { id: student } })).toMatchObject({ role: "TEACHER", passwordHash: "original", teacherCode: "test-teacher", sessionVersion: 1 });
});
