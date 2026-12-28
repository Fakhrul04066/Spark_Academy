import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ findMany: vi.fn(), sendEmail: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { user: { findMany: mocks.findMany } } }));
vi.mock("@/lib/integrations", () => ({ sendEmail: mocks.sendEmail }));
import { notifyAdminsOfQuestion } from "../src/services/qa-email-notification";

describe("Q&A admin email notifications", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("emails each active admin once without including student details", async () => {
    mocks.findMany.mockResolvedValue([{ id: "a", email: "admin@example.com" }, { id: "b", email: "other@example.com" }, { id: "phone", email: "123@phone.spark.invalid" }]);
    mocks.sendEmail.mockResolvedValue("SENT");
    await notifyAdminsOfQuestion("question-1");
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { role: "ADMIN", active: true } }));
    expect(mocks.sendEmail).toHaveBeenCalledTimes(2);
    expect(mocks.sendEmail).toHaveBeenCalledWith("admin@example.com", expect.any(String), expect.stringContaining("/admin/questions"), "qa-question-question-1-a");
  });
  it("does not fail if a provider rejects a notification", async () => {
    mocks.findMany.mockResolvedValue([{ id: "a", email: "admin@example.com" }, { id: "b", email: "other@example.com" }]);
    mocks.sendEmail.mockRejectedValueOnce(new Error("provider down")).mockResolvedValueOnce("SENT");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(notifyAdminsOfQuestion("question-2")).resolves.toBeUndefined();
    expect(mocks.sendEmail).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledOnce(); log.mockRestore();
  });
});
