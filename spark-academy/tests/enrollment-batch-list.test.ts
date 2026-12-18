import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { getData } from "../src/services/platform";
import type { Actor } from "../src/lib/auth";
let admin = "", batch = "", otherBatch = ""; const users: string[] = [];
beforeAll(async () => {
 if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
 const token = crypto.randomUUID();
 admin = (await db.user.create({ data: { name: "Admin", email: `admin-${token}@example.test`, role: "ADMIN", passwordHash: "test" } })).id;
 batch = (await db.batch.create({ data: { name: `Batch ${token}`, className: "test" } })).id;
 otherBatch = (await db.batch.create({ data: { name: `Other ${token}`, className: "test" } })).id;
 for (const [index, code] of ["10", "2", "1", null].entries()) {
  const user = await db.user.create({ data: { name: `Student ${index}`, email: `${index}-${token}@example.test`, studentCode: code ? `${token}-${code}` : null, role: "STUDENT", passwordHash: "test" } });
  users.push(user.id); await db.enrollment.create({ data: { userId: user.id, batchId: batch } });
 }
 const outsider = await db.user.create({ data: { name: "Other batch", email: `other-${token}@example.test`, role: "STUDENT", passwordHash: "test" } }); users.push(outsider.id);
 await db.enrollment.create({ data: { userId: outsider.id, batchId: otherBatch } });
});
afterAll(async () => { await db.enrollment.deleteMany({ where: { userId: { in: users } } }); await db.user.deleteMany({ where: { id: { in: [...users, admin] } } }); await db.batch.deleteMany({ where: { id: { in: [batch, otherBatch] } } }); await db.$disconnect(); });
it("filters by batch and sorts numeric IDs naturally with missing IDs last", async () => {
 const actor = { id: admin, role: "ADMIN" } as Actor;
 expect(await getData(actor, "enrollments", new URLSearchParams())).toEqual([]);
 const rows = await getData(actor, "enrollments", new URLSearchParams({ batchId: batch })) as { user: { id: string; studentCode: string | null } }[];
 expect(rows.map((row) => row.user.id)).toEqual([users[2], users[1], users[0], users[3]]);
 expect(rows.every((row) => row.user.id !== users[4])).toBe(true);
 await expect(getData({ id: users[0], role: "STUDENT" } as Actor, "enrollments", new URLSearchParams({ batchId: batch }))).rejects.toThrow();
});
