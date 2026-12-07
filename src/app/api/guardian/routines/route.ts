import { ZodError } from "zod";
import { currentGuardian } from "@/lib/auth";
import { getData } from "@/services/platform";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const guardian = await currentGuardian();
  if (!guardian) return Response.json({ error: "Guardian sign-in required" }, { status: 401, headers });
  const params = new URL(request.url).searchParams;
  const allowed = new Set(["attendanceWeek", "date", "page", "studentId"]);
  const studentId = params.get("studentId");
  if (studentId !== null && studentId !== guardian.student.id) {
    return Response.json({ error: "Access denied" }, { status: 403, headers });
  }
  if ([...params.keys()].some((key) => !allowed.has(key) || params.getAll(key).length > 1)) {
    return Response.json({ error: "Invalid dashboard request" }, { status: 400, headers });
  }
  try {
    const data = await getData(guardian.student, "routines", params);
    return Response.json({ data }, { headers });
  } catch (error) {
    return Response.json({ error: "Could not load the routine" }, {
      status: error instanceof ZodError ? 400 : 500, headers,
    });
  }
}
