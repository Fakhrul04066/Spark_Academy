import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { check, HttpError, sameOrigin } from "@/lib/security";
import { giftStatus, spinGift } from "@/services/gift-spin";
import { db } from "@/lib/db";

export async function GET() {
  try {
    const user = await requireUser();
    if (user.role === "ADMIN") {
      const gifts = await db.giftSpin.findMany({
        where: { claimedAt: { not: null } },
        orderBy: { claimedAt: "desc" },
        select: { prize: true, claimedAt: true, batchId: true, user: { select: { name: true, email: true, studentCode: true } } },
      });
      const batches = await db.batch.findMany({ where: { id: { in: gifts.flatMap((gift) => gift.batchId ? [gift.batchId] : []) } }, select: { id: true, name: true } });
      return Response.json({ gifts: gifts.map((gift) => ({ ...gift, batch: batches.find((batch) => batch.id === gift.batchId)?.name ?? "" })) }, { headers: { "Cache-Control": "no-store" } });
    }
    check(user.role === "STUDENT");
    return Response.json(await giftStatus(user.id), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof HttpError ? error.message : "Unable to load gift." }, { status: error instanceof HttpError ? error.status : 500 });
  }
}

export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const user = await requireUser();
    check(user.role === "STUDENT");
    const { batchId } = z.object({ batchId: z.string().min(1).max(500) }).strict().parse(await req.json());
    return Response.json(await spinGift(user.id, batchId), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof HttpError ? error.message : "Unable to spin. Please try again." }, { status: error instanceof HttpError ? error.status : 400 });
  }
}
