import { randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { dhakaDate } from "@/lib/domain";
import { check } from "@/lib/security";

const eventDay = "2026-12-15";

export async function registerGiftEligibility(userId: string) {
  const now = new Date();
  if (dhakaDate(now) !== eventDay) return;
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true, createdAt: true } });
  if (user?.role !== "STUDENT" || dhakaDate(user.createdAt) !== eventDay) return;
  await db.giftSpin.upsert({ where: { userId }, create: { userId, eligibleAt: now }, update: {} });
}

export async function giftStatus(userId: string) {
  if (dhakaDate() !== eventDay) return { active: false };
  const spin = await db.giftSpin.findUnique({ where: { userId } });
  if (!spin) return { active: false };
  const batches = spin.prize ? [] : await db.batch.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  return { active: true, prize: spin.prize, batches, endsAt: "2026-12-15T18:00:00.000Z" };
}

export async function spinGift(userId: string, batchId: string) {
  check(dhakaDate() === eventDay, 403, "The gift event has ended.");
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('spark-gift-2026-12-15'))::text`;
    const now = new Date();
    check(dhakaDate(now) === eventDay, 403, "The gift event has ended.");
    const spin = await tx.giftSpin.findUnique({ where: { userId } });
    check(spin, 403, "This gift is for eligible new students.");
    if (spin.prize) return { prize: spin.prize };
    check(await tx.batch.findUnique({ where: { id: batchId }, select: { id: true } }), 400, "Choose a course.");
    const count = await tx.giftSpin.count({ where: { claimedAt: { not: null } } });
    const blockId = Math.floor(count / 10);
    const block = await tx.giftSpinBlock.upsert({
      where: { id: blockId }, create: { id: blockId, discountSlot: randomInt(10) }, update: {},
    });
    const prize = block.spins === block.discountSlot ? "DISCOUNT" : ["QNA", "PEN", "PENCIL"][randomInt(3)];
    await tx.giftSpinBlock.update({ where: { id: blockId }, data: { spins: { increment: 1 } } });
    await tx.giftSpin.update({ where: { userId }, data: { prize, claimedAt: now, batchId } });
    if (prize === "QNA") {
      const expiresAt = new Date(now.getTime() + 7 * 86400000);
      const existing = await tx.qaAccess.findUnique({ where: { userId_batchId_kind: { userId, batchId, kind: "QNA_ONLY" } } });
      await tx.qaAccess.upsert({
        where: { userId_batchId_kind: { userId, batchId, kind: "QNA_ONLY" } },
        create: { userId, batchId, kind: "QNA_ONLY", expiresAt },
        update: { expiresAt: existing && existing.expiresAt > expiresAt ? existing.expiresAt : expiresAt },
      });
    }
    return { prize };
  });
}
