import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "../src/lib/db";
import { mutate } from "../src/services/platform";
import { readQa } from "../src/services/qa-access";

const session = vi.hoisted(() => ({ user: { id: "", role: "TEACHER" } }));
vi.mock("@/lib/auth", async (original) => ({ ...await original<typeof import("../src/lib/auth")>(), requireUser: async () => session.user }));
import { GET, POST } from "../src/app/api/[...path]/route";

describe("Q&A answer images", () => {
  let teacher: Awaited<ReturnType<typeof db.user.create>>;
  let student: Awaited<ReturnType<typeof db.user.create>>;
  let other: Awaited<ReturnType<typeof db.user.create>>;
  let batchId: string, subjectId: string, questionId: string, imageId: string;
  const origin = new URL(process.env.NEXTAUTH_URL || "http://localhost").origin;
  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
    const token = crypto.randomUUID();
    [teacher, student, other] = await Promise.all((["TEACHER", "STUDENT", "STUDENT"] as const).map((role, i) => db.user.create({ data: { role, name: `Image ${i}`, email: `${token}-${i}@example.test`, passwordHash: "test" } })));
    batchId = (await db.batch.create({ data: { name: token, className: "12" } })).id;
    subjectId = (await db.subject.create({ data: { name: token } })).id;
    questionId = (await db.anonymousQuestion.create({ data: { userId: student.id, batchId, subjectId, topic: "Image answer", text: "Question", publishedToTeachersAt: new Date() } })).id;
    vi.stubEnv("STORAGE_MODE", "database"); vi.stubEnv("S3_BUCKET", ""); vi.stubEnv("S3_ACCESS_KEY_ID", ""); vi.stubEnv("S3_SECRET_ACCESS_KEY", "");
  });
  afterAll(async () => {
    await db.notification.deleteMany({ where: { userId: student.id } });
    await db.questionReply.deleteMany({ where: { questionId } });
    await db.anonymousQuestion.deleteMany({ where: { id: questionId } });
    await db.audioAttachment.deleteMany({ where: { ownerId: teacher.id } });
    await db.subject.deleteMany({ where: { id: subjectId } });
    await db.batch.deleteMany({ where: { id: batchId } });
    await db.user.deleteMany({ where: { id: { in: [teacher.id, student.id, other.id] } } });
    vi.unstubAllEnvs(); await db.$disconnect();
  });
  it("lets teachers attach images and limits access to people who can see the question", async () => {
    session.user = { id: teacher.id, role: "TEACHER" };
    const form = new FormData(); form.append("image", new File([new Uint8Array([137,80,78,71,13,10,26,10])], "answer.png", { type: "image/png" }));
    const uploaded = await POST(new Request(`${origin}/api/question-images`, { method: "POST", headers: { origin }, body: form }), { params: Promise.resolve({ path: ["question-images"] }) });
    expect(uploaded.status).toBe(201); imageId = (await uploaded.json()).data.id;
    await expect(mutate(other, "question-replies", "POST", { questionId, text: "", imageId })).rejects.toThrow();
    await mutate(teacher, "question-replies", "POST", { questionId, text: "", imageId });
    await expect(mutate(teacher, "question-replies", "POST", { questionId, text: "", imageId })).rejects.toThrow();
    const board = await readQa(student, new URLSearchParams({ tab: "mine" }));
    expect(board.items.find((item) => item.id === questionId)?.replies[0].imageId).toBe(imageId);
    const path = ["question-images", imageId];
    session.user = { id: student.id, role: "STUDENT" };
    expect((await GET(new Request(`${origin}/api/question-images/${imageId}`), { params: Promise.resolve({ path }) })).status).toBe(200);
    session.user = { id: other.id, role: "STUDENT" };
    expect((await GET(new Request(`${origin}/api/question-images/${imageId}`), { params: Promise.resolve({ path }) })).status).toBe(403);
  });
});
