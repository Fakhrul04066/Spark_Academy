import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "../src/lib/db";
import { giftStatus, registerGiftEligibility, spinGift } from "../src/services/gift-spin";

describe("one-day welcome gifts", () => {
  const ids: string[] = [];
  let batchId = "";
  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use the isolated test database");
    const batch = await db.batch.create({ data: { name: `Gift test ${crypto.randomUUID()}`, className: "test" } });
    batchId = batch.id;
    for (let i = 0; i < 11; i++) {
      const user = await db.user.create({ data: { name: "Gift test", email: `${crypto.randomUUID()}@example.test`, role: "STUDENT", passwordHash: "test" } });
      ids.push(user.id);
    }
  });
  afterAll(async () => {
    await db.qaAccess.deleteMany({ where: { userId: { in: ids } } });
    await db.giftSpin.deleteMany({ where: { userId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.batch.delete({ where: { id: batchId } });
    await db.giftSpinBlock.deleteMany();
    await db.$disconnect();
  });
  it("gives one discount per ten spins and preserves a single prize under retries", async () => {
    await Promise.all(ids.map(registerGiftEligibility));
    expect(await giftStatus(ids[0])).toMatchObject({ active: true, prize: null });
    const results = await Promise.all(ids.slice(0, 10).map((id) => spinGift(id, batchId)));
    expect(results.filter((result) => result.prize === "DISCOUNT")).toHaveLength(1);
    const retries = await Promise.all([spinGift(ids[0], batchId), spinGift(ids[0], batchId)]);
    expect(retries).toEqual([results[0], results[0]]);
    expect(await db.giftSpin.count({ where: { userId: { in: ids }, claimedAt: { not: null } } })).toBe(10);
    for (let index = 0; index < results.length; index++) {
      if (results[index].prize === "QNA") {
        const grant = await db.qaAccess.findUnique({ where: { userId_batchId_kind: { userId: ids[index], batchId, kind: "QNA_ONLY" } } });
        expect(grant?.expiresAt.getTime()).toBeGreaterThan(Date.now() + 6 * 86400000);
      }
    }
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-15T18:00:00.000Z"));
    try {
      expect(await giftStatus(ids[0])).toEqual({ active: false });
      await expect(spinGift(ids[10], batchId)).rejects.toThrow("event has ended");
    } finally {
      vi.useRealTimers();
    }
  });
});
