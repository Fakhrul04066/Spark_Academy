import Form from "next/form";
import { db } from "@/lib/db";
import { percentage } from "@/lib/domain";

const examAverage = (scores: number[]) =>
  scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) + "%" : "—";

export async function AdminBatchProgress({ batchId }: { batchId?: string }) {
  const batches = await db.batch.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const selected = batches.find((batch) => batch.id === batchId) ?? batches[0];
  const batch = selected && await db.batch.findUnique({
    where: { id: selected.id },
    select: {
      enrollments: {
        where: { user: { role: "STUDENT" } },
        orderBy: [{ user: { name: "asc" } }, { userId: "asc" }],
        select: { user: { select: { id: true, name: true, studentCode: true } } },
      },
      lessons: {
        select: {
          chapter: { select: { subject: { select: { id: true, name: true } } } },
          progress: { select: { userId: true } },
        },
      },
      exams: {
        where: { published: true, releaseAt: { lte: new Date() } },
        orderBy: [{ releaseAt: "desc" }, { id: "asc" }],
        select: {
          id: true,
          title: true,
          chapter: { select: { subject: { select: { name: true } } } },
          attempts: {
            where: {
              submittedAt: { not: null },
              score: { not: null },
              total: { gt: 0 },
              user: { role: "STUDENT", enrollments: { some: { batchId: selected.id } } },
            },
            orderBy: [{ submittedAt: "desc" }, { number: "desc" }],
            select: { userId: true, score: true, total: true },
          },
        },
      },
    },
  });

  const students = batch?.enrollments.map(({ user }) => user) ?? [];
  const subjects = new Map<string, { name: string; lessons: number; completed: Map<string, number> }>();
  for (const lesson of batch?.lessons ?? []) {
    const { id, name } = lesson.chapter.subject;
    const subject = subjects.get(id) ?? { name, lessons: 0, completed: new Map<string, number>() };
    subject.lessons += 1;
    for (const { userId } of lesson.progress) {
      subject.completed.set(userId, (subject.completed.get(userId) ?? 0) + 1);
    }
    subjects.set(id, subject);
  }
  const subjectColumns = [...subjects.entries()].sort(([, first], [, second]) => first.name.localeCompare(second.name));
  const exams = (batch?.exams ?? []).map(({ attempts, ...exam }) => {
    const scores = new Map<string, number>();
    for (const attempt of attempts) {
      if (!scores.has(attempt.userId)) {
        scores.set(attempt.userId, percentage(attempt.score ?? 0, attempt.total ?? 0));
      }
    }
    return { ...exam, scores };
  });

  return (
    <div className="study-dashboard">
      <header className="desk-heading">
        <div><h1>Batch Progress</h1></div>
      </header>
      {batch ? (
        <>
          <Form action="/admin/batch-progress" className="desk-panel batch-progress-filter">
            <label>
              Batch
              <select key={selected.id} name="batchId" defaultValue={selected.id}>
                {batches.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <button className="btn" type="submit">View batch</button>
          </Form>
          <section className="desk-panel" aria-labelledby="batch-academic-progress">
            <div className="desk-panel-heading">
              <h2 id="batch-academic-progress">Academic progress</h2>
              <span>{students.length} enrolled {students.length === 1 ? "student" : "students"}</span>
            </div>
            {students.length ? (
              <>
                <p className="desk-description">Completed lessons by student and subject.</p>
                <div className="table-scroll" role="region" aria-labelledby="batch-academic-progress" tabIndex={0}>
                  <table>
                    <thead><tr><th scope="col">Student</th><th scope="col">Total lessons</th>
                      {subjectColumns.map(([id, subject]) => <th scope="col" key={id}>{subject.name}</th>)}
                    </tr></thead>
                    <tbody>{students.map((student) => {
                      const completed = subjectColumns.reduce((sum, [, subject]) => sum + (subject.completed.get(student.id) ?? 0), 0);
                      return <tr key={student.id}>
                        <th scope="row">{student.name}{student.studentCode && <small className="block">{student.studentCode}</small>}</th>
                        <td>{completed} / {batch.lessons.length}</td>
                        {subjectColumns.map(([id, subject]) => <td key={id}>{subject.completed.get(student.id) ?? 0} / {subject.lessons}</td>)}
                      </tr>;
                    })}</tbody>
                  </table>
                </div>
              </>
            ) : <p className="desk-quiet-empty">No students are enrolled in this batch.</p>}
          </section>
          <section className="desk-panel" aria-labelledby="batch-exam-performance">
            <div className="desk-panel-heading"><h2 id="batch-exam-performance">Exam performance</h2></div>
            {exams.length && students.length ? (
              <>
                <p className="desk-description">Latest released score for each student and exam.</p>
                <div className="table-scroll" role="region" aria-labelledby="batch-exam-performance" tabIndex={0}>
                  <table>
                    <thead><tr><th scope="col">Student</th><th scope="col">Average score</th>
                      {exams.map((exam) => <th scope="col" key={exam.id}>{exam.title}<small className="block">{exam.chapter.subject.name}</small></th>)}
                    </tr></thead>
                    <tbody>{students.map((student) => {
                      const scores = exams.flatMap((exam) => {
                        const score = exam.scores.get(student.id);
                        return score === undefined ? [] : [score];
                      });
                      return <tr key={student.id}>
                        <th scope="row">{student.name}{student.studentCode && <small className="block">{student.studentCode}</small>}</th>
                        <td>{examAverage(scores)}</td>
                        {exams.map((exam) => {
                          const score = exam.scores.get(student.id);
                          return <td key={exam.id}>{score === undefined ? "—" : score + "%"}</td>;
                        })}
                      </tr>;
                    })}</tbody>
                  </table>
                </div>
              </>
            ) : <p className="desk-quiet-empty">{students.length ? "No released exams for this batch." : "No enrolled students to show."}</p>}
          </section>
        </>
      ) : <p className="desk-panel">No batches are available.</p>}
    </div>
  );
}
