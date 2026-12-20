import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "../src/lib/db";

const session = vi.hoisted(() => ({ user: { id: "", role: "STUDENT" } }));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...await importOriginal<typeof import("../src/lib/auth")>(),
  requireUser: async () => session.user,
}));

import { GET, POST } from "../src/app/api/[...path]/route";

describe("Q&A database attachments", () => {
  const users: string[] = [];
  const attachments: string[] = [];
  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use the isolated test database");
    for (const name of ["owner", "other"]) {
      const user = await db.user.create({
        data: { name, email: `${name}-${crypto.randomUUID()}@example.test`, role: "STUDENT", passwordHash: "test" },
      });
      users.push(user.id);
    }
    session.user.id = users[0];
    vi.stubEnv("STORAGE_MODE", "database");
    vi.stubEnv("S3_BUCKET", "");
    vi.stubEnv("S3_ACCESS_KEY_ID", "");
    vi.stubEnv("S3_SECRET_ACCESS_KEY", "");
  });
  afterAll(async () => {
    await db.audioAttachment.deleteMany({ where: { id: { in: attachments } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    vi.unstubAllEnvs();
    await db.$disconnect();
  });
  it.each([
    { resource: "question-images", field: "image", mime: "image/png", bytes: [137, 80, 78, 71, 13, 10, 26, 10] },
    { resource: "audio", field: "audio", mime: "audio/webm", bytes: [0x1a, 0x45, 0xdf, 0xa3, 1, 2] },
  ])("uploads and privately reads $resource", async ({ resource, field, mime, bytes }) => {
    const form = new FormData();
    form.append(field, new File([new Uint8Array(bytes)], "test", { type: mime }));
    const origin = new URL(process.env.NEXTAUTH_URL || "http://localhost").origin;
    const response = await POST(new Request(`${origin}/api/${resource}`, {
      method: "POST", headers: { origin }, body: form,
    }), { params: Promise.resolve({ path: [resource] }) });
    expect(response.status).toBe(201);
    const id = (await response.json()).data.id as string;
    attachments.push(id);
    const path = [resource, id];
    const streamUrl = `${origin}/api/${resource}/${id}${resource === "audio" ? "?stream=1" : ""}`;
    const ownerRead = await GET(new Request(streamUrl), { params: Promise.resolve({ path }) });
    expect(ownerRead.status).toBe(200);
    expect(ownerRead.headers.get("content-type")).toBe(mime);
    expect([...new Uint8Array(await ownerRead.arrayBuffer())]).toEqual(bytes);
    session.user.id = users[1];
    const otherRead = await GET(new Request(streamUrl), { params: Promise.resolve({ path }) });
    expect(otherRead.status).toBe(403);
    session.user.id = users[0];
  });
});
