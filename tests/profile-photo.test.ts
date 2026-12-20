import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { db } from "../src/lib/db";
const session = vi.hoisted(() => ({ user: { id: "", role: "ADMIN" } }));
vi.mock("@/lib/auth", async (original) => ({ ...await original<typeof import("../src/lib/auth")>(), requireUser: async () => session.user }));
import { GET, POST } from "../src/app/api/[...path]/route";
let other = "";
beforeAll(async () => {
 if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
 const token = crypto.randomUUID();
 session.user.id = (await db.user.create({ data: { name: "Admin", email: `a${token}@example.test`, role: "ADMIN", passwordHash: "test" } })).id;
 other = (await db.user.create({ data: { name: "Other", email: `b${token}@example.test`, role: "ADMIN", passwordHash: "test" } })).id;
 vi.stubEnv("S3_BUCKET", ""); vi.stubEnv("S3_ACCESS_KEY_ID", ""); vi.stubEnv("S3_SECRET_ACCESS_KEY", "");
});
afterAll(async () => { await db.user.deleteMany({ where: { id: { in: [session.user.id, other] } } }); vi.unstubAllEnvs(); await db.$disconnect(); });
it("saves, replaces, and privately serves a profile photo without external storage", async () => {
 const origin = new URL(process.env.NEXTAUTH_URL || "http://localhost").origin;
 const bytes = new Uint8Array([137,80,78,71,13,10,26,10,1]);
 const form = new FormData(); form.append("image", new File([bytes], "profile.png", { type: "image/png" }));
 const context = { params: Promise.resolve({ path: ["avatar"] }) };
 expect((await POST(new Request(`${origin}/api/avatar`, { method: "POST", headers: { origin }, body: form }), context)).status).toBe(201);
 const result = await GET(new Request(`${origin}/api/avatar`), context);
 expect(result.status).toBe(200); expect(result.headers.get("content-type")).toBe("image/png");
 expect([...new Uint8Array(await result.arrayBuffer())]).toEqual([...bytes]);
 const savedUser = session.user.id; session.user.id = other;
 expect((await GET(new Request(`${origin}/api/avatar`), context)).status).toBe(404);
 session.user.id = savedUser;
});
