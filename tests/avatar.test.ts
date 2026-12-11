import { afterAll, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { GET, POST } from "../src/app/api/[...path]/route";

const session = vi.hoisted(() => ({ user: { id: "", role: "ADMIN" } }));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/auth")>(),
  requireUser: async () => session.user,
}));

const ids: string[] = [];
const url = new URL("/api/avatar", process.env.NEXTAUTH_URL || "http://localhost");
const context = { params: Promise.resolve({ path: ["avatar"] }) };
const first = Uint8Array.from([255, 216, 255, 217]);
const second = Uint8Array.from([255, 216, 1, 255, 217]);

function upload(bytes: Uint8Array<ArrayBuffer>) {
  const body = new FormData();
  body.set("image", new File([bytes], "test.jpg", { type: "image/jpeg" }));
  return POST(new Request(url, { method: "POST", body, headers: { Origin: url.origin } }), context);
}

afterAll(async () => {
  await db.rateLimit.deleteMany({ where: { key: { in: ids.map((id) => "write:" + id) } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});

it("replaces the signed-in admin's and student's photo and keeps images account-scoped", async () => {
  if (new URL(process.env.DATABASE_URL!).pathname !== "/spark_test") throw new Error("Use isolated test database");
  for (const role of ["ADMIN", "STUDENT"] as const) {
    const user = await db.user.create({
      data: { role, email: `${crypto.randomUUID()}@avatar.test`, name: "Photo test", passwordHash: "test-only" },
    });
    ids.push(user.id);
    session.user = { id: user.id, role };
    expect((await GET(new Request(url), context)).status).toBe(404);
    expect((await upload(first)).status).toBe(201);
    const replaced = await upload(second);
    expect(replaced.status).toBe(201);
    expect((await replaced.json()).data.avatar).toMatch(/^\/api\/avatar\?v=\d+$/);
    expect(await db.profilePhoto.count({ where: { userId: user.id } })).toBe(1);
    const response = await GET(new Request(url), context);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(second);
  }
});
