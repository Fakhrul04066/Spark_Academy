import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { GuardianAdminActions } from "./guardian-admin-actions";

const path = "/admin/guardian-access";

export async function GuardianAdmin({ query }: { query: Record<string, string | string[] | undefined> }) {
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const status = query.status === "ready" || query.status === "missing" ? query.status : "";
  const filter = {
    role: "STUDENT",
    enrollments: { some: {} },
    ...(status === "ready" ? { guardianCredential: { isNot: null } } :
      status === "missing" ? { guardianCredential: { is: null } } : {}),
    ...(q ? { OR: [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { studentCode: { contains: q, mode: "insensitive" } },
      { enrollments: { some: { batch: { name: { contains: q, mode: "insensitive" } } } } },
    ] } : {}),
  } satisfies Prisma.UserWhereInput;
  const count = await db.user.count({ where: filter });
  const pages = Math.max(1, Math.ceil(count / 25));
  const requestedPage = typeof query.page === "string" ? Number(query.page) : 1;
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pages, Math.max(1, requestedPage)) : 1;
  const students = await db.user.findMany({
    where: filter,
    select: {
      id: true, name: true, email: true, studentCode: true, active: true,
      enrollments: { select: { batch: { select: { name: true } } } },
      guardianCredential: { select: { updatedAt: true } },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: 25,
    skip: (page - 1) * 25,
  });
  const pageLink = (number: number) => path + "?" + new URLSearchParams({ q, status, page: String(number) });
  return <div className="stack">
    <div className="page-head"><span className="eyebrow">SPARK ACADEMY / ADMIN</span><h1>Guardian Access Management</h1></div>
    <section className="card stack">
      <p>Share the <Link className="underline" href="/guardian/login">Guardian login page</Link> and the credentials directly with the guardian.</p>
      <form action={path} className="flex flex-wrap gap-2 items-end">
        <label className="label">Search students<input className="input" name="q" defaultValue={q} maxLength={100} placeholder="Name, email, code or course" /></label>
        <label className="label">Credential status<select className="input" name="status" defaultValue={status}>
          <option value="">All</option><option value="ready">Generated</option><option value="missing">Pending</option>
        </select></label>
        <button className="btn" type="submit">Search</button>
      </form>
      {students.length === 0 ? <p>No enrolled students match these filters.</p> :
        <div className="table-scroll" role="region" aria-label="Enrolled students" tabIndex={0}>
          <table>
            <thead><tr><th>Student</th><th>Registered email</th><th>Courses</th><th>Status</th><th>Guardian password</th></tr></thead>
            <tbody>{students.map((student) => <tr key={student.id}>
              <td>{student.name}{student.studentCode && <div className="muted">{student.studentCode}</div>}</td>
              <td>{student.email}</td>
              <td>{student.enrollments.map(({ batch }) => batch.name).join(", ")}</td>
              <td><span className="pill">{student.guardianCredential ? "Generated" : "Pending"}</span>{!student.active && <p className="muted">Student inactive</p>}</td>
              <td><GuardianAdminActions key={student.guardianCredential?.updatedAt.toISOString() ?? "pending"}
                studentId={student.id} ready={!!student.guardianCredential} /></td>
            </tr>)}</tbody>
          </table>
        </div>}
      {pages > 1 && <nav className="flex flex-wrap gap-2 items-center" aria-label="Student pages">
        {page > 1 && <Link className="btn secondary small" href={pageLink(page - 1)}>Previous</Link>}
        <span>Page {page} of {pages}</span>
        {page < pages && <Link className="btn secondary small" href={pageLink(page + 1)}>Next</Link>}
      </nav>}
    </section>
  </div>;
}
