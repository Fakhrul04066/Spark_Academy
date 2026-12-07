import { redirect } from "next/navigation";
import { currentGuardian } from "@/lib/auth";
import { db } from "@/lib/db";
import { readBilling } from "@/services/billing";
import { dhakaDate } from "@/lib/domain";
import { getData } from "@/services/platform";
import { Shell } from "@/components/shell";
import { StudyDashboard } from "@/components/study-dashboard";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", currencyDisplay: "narrowSymbol" });
const dueDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

export const dynamic = "force-dynamic";

export default async function GuardianPage() {
  const guardian = await currentGuardian();
  if (!guardian) redirect("/guardian/login");

  const { student } = guardian;
  const [profile, catalog, data, progress, exams, results, billing, attendance] = await Promise.all([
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
    readBilling(student),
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
  const outstandingFees = billing.fees.filter((fee) => fee.dueMinor > 0).reverse();
  const today = dhakaDate();
  return <Shell role="GUARDIAN" name={student.name}>
    <StudyDashboard role="STUDENT" name={student.name} data={dashboard} base="/guardian" readOnly
      catalog={{ batches: dashboardCatalog.batches, teachers: dashboardCatalog.teachers, progress, exams, results }} />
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
      <section className="desk-panel" id="student-payments" aria-labelledby="student-payments-title">
        <div className="desk-panel-heading"><h2 id="student-payments-title">Student due payments</h2></div>
        <p>Total outstanding <strong>{money.format(billing.totalDueMinor / 100)}</strong></p>
        {outstandingFees.length ? <div className="table-scroll" role="region" aria-label="Outstanding fees" tabIndex={0}>
          <table><thead><tr><th>Fee</th><th>Due date</th><th>Amount due</th><th>Status</th></tr></thead>
            <tbody>{outstandingFees.map((fee) => <tr key={fee.id}>
              <td>{fee.title}</td>
              <td><time dateTime={fee.dueDate}>{dueDate.format(new Date(fee.dueDate + "T00:00:00+06:00"))}</time></td>
              <td>{money.format(fee.dueMinor / 100)}</td>
              <td>{fee.dueDate < today ? "Overdue" : fee.dueDate === today ? "Due today" : "Upcoming"}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="desk-quiet-empty">No outstanding fees.</p>}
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
