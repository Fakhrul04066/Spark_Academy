import { redirect } from "next/navigation";
import { currentGuardian } from "@/lib/auth";
import { db } from "@/lib/db";
import { getData } from "@/services/platform";
import { Shell } from "@/components/shell";
import { StudyDashboard } from "@/components/study-dashboard";

export const dynamic = "force-dynamic";

export default async function GuardianPage() {
  const guardian = await currentGuardian();
  if (!guardian) redirect("/guardian/login");

  const { student } = guardian;
  const [profile, catalog, data, progress, exams, results, revisions, questions, attendance] = await Promise.all([
    db.user.findUniqueOrThrow({
      where: { id: student.id },
      select: {
        email: true, studentCode: true, className: true, school: true, group: true,
        enrollments: { select: { batch: { select: { id: true, name: true, className: true } } } },
      },
    }),
    getData(student, "catalog", new URLSearchParams()),
    getData(student, "dashboard", new URLSearchParams()),
    getData(student, "progress", new URLSearchParams()),
    getData(student, "exams", new URLSearchParams("open=true")),
    getData(student, "results", new URLSearchParams()),
    getData(student, "revision-schedules", new URLSearchParams()),
    db.anonymousQuestion.findMany({
      where: { userId: student.id, hidden: false },
      select: { id: true, topic: true, replies: { select: { id: true }, take: 1 } },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    db.attendanceRecord.findMany({
      where: { userId: student.id },
      select: { id: true, present: true, session: { select: { date: true, batch: { select: { name: true } } } } },
      orderBy: { session: { date: "desc" } },
      take: 20,
    }),
  ]);

  // getData supplies the same student-scoped summaries as the existing dashboard.
  const dashboard = data as React.ComponentProps<typeof StudyDashboard>["data"];
  const dashboardCatalog = catalog as React.ComponentProps<typeof StudyDashboard>["catalog"];
  const recentResults = results as { id: string; title: string; subject: string; score: number | null; total: number | null; percentage: number }[];
  return <Shell role="GUARDIAN" name={student.name}>
    <StudyDashboard role="STUDENT" name={student.name} data={dashboard} base="/guardian" readOnly
      catalog={{ batches: dashboardCatalog.batches, teachers: dashboardCatalog.teachers, progress, exams, results, revisions, questions }} />
    <div className="study-dashboard mt-5">
      <div className="desk-secondary-grid">
        <section className="desk-panel" id="student-profile">
          <div className="desk-panel-heading"><h2>Student profile</h2></div>
          <dl className="stack">
            <div><dt>Name</dt><dd>{student.name}</dd></div>
            <div><dt>Registered email</dt><dd className="break-all">{profile.email}</dd></div>
            {profile.studentCode && <div><dt>Student code</dt><dd>{profile.studentCode}</dd></div>}
            {profile.school && <div><dt>School</dt><dd>{profile.school}</dd></div>}
            {profile.className && <div><dt>Class</dt><dd>{profile.className}</dd></div>}
            {profile.group && <div><dt>Group</dt><dd>{profile.group}</dd></div>}
          </dl>
        </section>
        <section className="desk-panel" id="student-courses">
          <div className="desk-panel-heading"><h2>Enrolled courses</h2></div>
          <ul className="stack">{profile.enrollments.map(({ batch }) => <li key={batch.id}>
            <strong>{batch.name}</strong><p>{batch.className} · Enrolled</p>
          </li>)}</ul>
        </section>
      </div>
      <section className="desk-panel" id="student-results">
        <div className="desk-panel-heading"><h2>Released results</h2></div>
        {recentResults.length ? <div className="table-scroll" role="region" aria-label="Released results" tabIndex={0}>
          <table><thead><tr><th>Exam</th><th>Subject</th><th>Score</th><th>Percentage</th></tr></thead>
            <tbody>{recentResults.map((result) => <tr key={result.id}>
              <td>{result.title}</td><td>{result.subject}</td>
              <td>{result.score ?? "—"} / {result.total ?? "—"}</td><td>{result.percentage}%</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="desk-quiet-empty">No exam results have been released yet.</p>}
      </section>
      <section className="desk-panel" id="student-attendance">
        <div className="desk-panel-heading"><h2>Recent attendance</h2></div>
        {attendance.length ? <div className="table-scroll" role="region" aria-label="Attendance records" tabIndex={0}>
          <table><thead><tr><th>Date</th><th>Course</th><th>Status</th></tr></thead>
            <tbody>{attendance.map(({ id, present, session }) => <tr key={id}>
              <td>{session.date}</td><td>{session.batch.name}</td><td>{present ? "Present" : "Absent"}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="desk-quiet-empty">No attendance recorded yet.</p>}
      </section>
    </div>
  </Shell>;
}
