import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { check, HttpError, limit, sameOrigin } from "@/lib/security";
import { manageGuardianCredential } from "@/services/guardian-credentials";

const input = z.object({
  studentId: z.string().min(1).max(128),
  action: z.enum(["reveal", "generate", "reset"]),
}).strict();

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    sameOrigin(request);
    const admin = await requireUser();
    check(admin.role === "ADMIN");
    await limit("guardian-admin:" + admin.id, 60, 60);
    const { studentId, action } = input.parse(await request.json());
    const password = await manageGuardianCredential(admin, studentId, action);
    return Response.json({ password }, { headers });
  } catch (error) {
    const status = error instanceof HttpError ? error.status :
      error instanceof z.ZodError || error instanceof SyntaxError ? 400 : 500;
    const message = error instanceof HttpError ? error.message : "Could not manage Guardian access";
    return Response.json({ error: message }, { status, headers });
  }
}
