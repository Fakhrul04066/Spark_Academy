"use client";

import { workspaceApi } from "@/lib/workspace-api";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MapPin,
} from "lucide-react";
import { PerformanceChart } from "./charts";
import { dhakaDate } from "@/lib/domain";
import { moveDay, weekDays } from "@/lib/dashboard";

type Row = Record<string, any>;
type Role = "STUDENT" | "TEACHER" | "ADMIN";
type BatchOverviewRow = { id: string; name: string; students: number };

function DashboardItem({ href, children }: { href?: string; children: React.ReactNode }) {
  return href ? <Link href={href}>{children}</Link> : <a>{children}</a>;
}
const number = (value: number) =>
  new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 }).format(value);
const dayLabel = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", {
    ...options,
    timeZone: "Asia/Dhaka",
  }).format(new Date(day + "T12:00:00+06:00"));
const time = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));

async function readPage(
  resource: string,
  signal?: AbortSignal,
  apiBase = "/api/",
): Promise<Row[]> {
  const response = await fetch(workspaceApi(apiBase + resource), {
    cache: "no-store",
    signal,
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error || "Could not load these records");
  return result.data;
}
function PanelHeading({
  title,
  children,
  id,
}: {
  title: string;
  children?: React.ReactNode;
  id?: string;
}) {
  return (
    <div className="desk-panel-heading">
      <h2 id={id}>{title}</h2>
      {children}
    </div>
  );
}

export function StudyDashboard({
  role,
  name,
  data,
  catalog,
  base,
  readOnly = false,
}: {
  role: Role;
  readOnly?: boolean;
  name: string;
  data: Row;
  catalog: Row;
  base: string;
}) {
  const admin = role === "ADMIN";
  const student = role === "STUDENT",
    today = dhakaDate();
  const revisions: Row[] = (catalog.revisions || []).filter(
    (r: Row) => !r.completedAt && !r.cancelled,
  );
  const recent: Row[] = catalog.results || [];
  const scores = recent
    .slice(0, 8)
    .reverse()
    .map((r, index) => ({
      label: String(index + 1),
      title: r.title,
      percentage: r.percentage,
    }));
  const exams: Row[] = (catalog.exams || []).filter(
    (exam: Row) => exam.published && +new Date(exam.endsAt) >= Date.now(),
  );
  const summary = data.attendanceSummary || { total: 0, present: 0, absent: 0 };
  const metrics = [
    {
      label: student ? "Lessons completed" : "Total students",
      value: student
        ? `${data.completedLessons} / ${data.lessons}`
        : number(data.students || 0),
      note: student
        ? "Across your enrolled courses"
        : "Registered student accounts",
      href: student
        ? "#learning-progress"
        : `${base}/${role === "ADMIN" ? "students" : "batches"}`,
    },
    {
      label: "Attendance",
      value: summary.total ? number(data.attendance) + "%" : "—",
      note: summary.total
        ? `${summary.present} of ${summary.total} recorded ${student ? "classes" : "student entries"}`
        : "No attendance recorded yet",
      href: "#dashboard-attendance",
    },
    {
      label: "Average score",
      value: data.resultCount ? number(data.average) + "%" : "—",
      note: data.resultCount
        ? `${number(data.resultCount)} released exam ${data.resultCount === 1 ? "result" : "results"}`
        : "Your released results appear here",
      href: "#exam-performance",
    },
    {
      label: student ? "Revisions to revisit" : "Available exams",
      value: number(student ? data.revisions : data.exams),
      note: student ? "Due today or earlier" : "Published and not yet closed",
      href: student ? "#revision-plan" : `${base}/exams`,
    },
  ];
  const overviewMetrics = admin ? [
    metrics[0],
    {
      label: "Total teachers",
      value: number(data.teachers ?? 0),
      note: "Registered teacher accounts",
      href: `${base}/teachers`,
    },
    metrics[3],
  ] : readOnly ? metrics.slice(0, -1) : metrics;
  const batchOverview: BatchOverviewRow[] = data.batchOverview ?? [];
  return (
    <div className="study-dashboard">
      <header className="desk-heading">
        <div>
          {admin ? (
            <p className="desk-context">Hi dear {name.trim().split(/\s+/)[0]} Admin</p>
          ) : <p className="desk-context">
            {name}
            {catalog.batches?.length
              ? " · " + catalog.batches.map((b: Row) => b.name).join(", ")
              : " · Spark Academy"}
          </p>}
          <h1>
            {readOnly ? "Your student dashboard" : student
              ? "Your study overview"
              : role === "TEACHER"
                ? "Your teaching day"
                : "Academy overview"}
          </h1>
          <p>
            {student
              ? "Your classes, attendance and progress, together."
              : role === "TEACHER"
                ? "Your class schedule and teaching tools."
                : "Student enrollment and available exams."}
          </p>
        </div>
        <div className="desk-heading-actions">
          <span className="desk-current-date">
            <CalendarDays size={16} strokeWidth={1.5} />
            {dayLabel(today, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
          {!readOnly && <Link
            className="desk-button"
            href={`${base}/${student ? (data.revisions ? "revision" : "lessons") : role === "ADMIN" ? "students" : "lessons"}`}
          >
            {student
              ? data.revisions
                ? "Review topics"
                : "Open lessons"
              : role === "ADMIN"
                ? "Manage students"
                : "Manage lessons"}
            <ArrowRight size={16} strokeWidth={1.5} />
          </Link>}
        </div>
      </header>
      {role !== "TEACHER" && <div className={admin ? "desk-overview desk-overview-admin" : "desk-overview"} aria-label="Academic overview">
        {overviewMetrics.map((metric) => (
          <a href={metric.href} key={metric.label} className="desk-metric">
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
            <small>{metric.note}</small>
          </a>
        ))}
      </div>}
      {!admin && <div className={role === "TEACHER" ? undefined : "desk-main-grid"}>
        <DailyRoutine catalog={catalog} base={base} student={student} apiBase={readOnly ? "/api/guardian/" : "/api/"} />
        {role !== "TEACHER" && <AttendanceOverview
          summary={summary}
          percentage={data.attendance}
          student={student}
          base={base}
        />}
      </div>}
      {role === "TEACHER" ? (
        <section className="desk-panel" aria-labelledby="teaching-shortcuts-title">
          <PanelHeading title="Quick actions" id="teaching-shortcuts-title" />
          <div className="desk-teaching-links">
            <Link href={`${base}/batches`}>
              <BookOpen size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>View my classes</span>
              <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <Link href={`${base}/resources`}>
              <BookOpen size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Open study materials</span>
              <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </section>
      ) : <>
      {student && <div className={readOnly ? undefined : "desk-secondary-grid"}>
        <section
          className="desk-panel"
          id="learning-progress"
          aria-labelledby="progress-title"
        >
          <PanelHeading
            title="Learning progress"
            id="progress-title"
          >
            {!readOnly && <Link
              className="desk-text-link"
              href={`${base}/lessons`}
            >
              Open lessons
              <ArrowRight size={16} strokeWidth={1.5} />
            </Link>}
          </PanelHeading>
          <p className="desk-description">
            A subject-by-subject view of the lessons you have completed.
          </p>
          {catalog.progress?.length ? (
            <div className="desk-subjects">
              {catalog.progress.map((subject: Row) => {
                const value = subject.percentage;
                return (
                  <div className="desk-subject" key={subject.subject}>
                    <div className="desk-subject-label">
                      <h3>{subject.subject}</h3>
                      <strong>
                        {value === null ? "—" : number(value) + "%"}
                      </strong>
                    </div>
                    <div
                      className="desk-progress-track"
                      role="progressbar"
                      aria-label={
                        subject.subject + " lesson completion"
                      }
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={value ?? 0}
                    >
                      <span
                        style={{
                          width: `${Math.min(100, Math.max(0, value ?? 0))}%`,
                        }}
                      />
                    </div>
                    <div className="desk-subject-meta">
                      <span>
                        {subject.completed} of {subject.total} lessons completed
                      </span>
                      <span>
                        {subject.completedChapters} of {subject.chapters} chapters
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="desk-empty">
              <BookOpen size={18} strokeWidth={1.5} />
              <h3>No course activity yet</h3>
              <p>Your subjects will appear when lessons are assigned.</p>
            </div>
          )}
        </section>
        {!readOnly && <section
          className="desk-panel desk-revisions"
          id="revision-plan"
          aria-labelledby="revision-title"
        >
          <PanelHeading title="Revision plan" id="revision-title">
            <Link className="desk-text-link" href={`${base}/revision`}>Open planner</Link>
          </PanelHeading>
          <p className="desk-description">
            A little practice now makes the next lesson easier.
          </p>
          {revisions.length ? (
            <ol className="desk-revision-list">
              {revisions.slice(0, 3).map((revision) => (
                <li key={revision.id}>
                  <span className="desk-revision-marker" aria-hidden="true" />
                  <div>
                    <h3>{revision.topic.name}</h3>
                    <p>
                      {revision.dueDate < today
                        ? "Overdue · "
                        : revision.dueDate === today
                          ? "Today · "
                          : "Due "}
                      {dayLabel(revision.dueDate, {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="desk-quiet-empty">
              No revisions scheduled. Your next review dates will appear here.
            </p>
          )}
        </section>}
      </div>}
      {admin && <section className="desk-panel" aria-labelledby="batch-overview-title">
        <PanelHeading title="Batch overview" id="batch-overview-title" />
        {batchOverview.length ? (
          <ul className="desk-batch-list">
            {batchOverview.map((batch) => (
              <li key={batch.id}>
                <Link href={`${base}/batch-progress?batchId=${encodeURIComponent(batch.id)}`}>
                  <strong>{batch.name}</strong>
                  <span>{number(batch.students)} {batch.students === 1 ? "student" : "students"}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="desk-quiet-empty">No batches yet.</p>}
      </section>}
      <div className={readOnly || admin ? undefined : "desk-main-grid"}>
        {student && <section
          className="desk-panel"
          id="exam-performance"
          aria-labelledby="performance-title"
        >
          <PanelHeading title="Exam performance" id="performance-title">
            {!readOnly && <Link href={`${base}/results`} className="desk-text-link">
              All results
              <ArrowRight size={16} strokeWidth={1.5} />
            </Link>}
          </PanelHeading>
          {scores.length ? (
            <>
              <div className="desk-score">
                <strong>
                  {number(data.average)}
                  <small>%</small>
                </strong>
                <span>
                  Average across {number(data.resultCount)} released results
                </span>
              </div>
              <PerformanceChart data={scores} />
              <p className="desk-chart-caption">
                Last {scores.length} released attempts, oldest to newest
              </p>
              <div className="desk-latest-results">
                {recent.slice(0, 2).map((result) => (
                  <DashboardItem href={readOnly ? undefined : `${base}/results`} key={result.id}>
                    <div>
                      <h3>{result.title}</h3>
                      <span>
                        Position #{result.position}
                      </span>
                    </div>
                    <strong>{number(result.percentage)}%</strong>
                  </DashboardItem>
                ))}
              </div>
            </>
          ) : (
            <div className="desk-empty">
              <h3>Your results will build this picture</h3>
              <p>Once an exam result is released, you can track it here.</p>
            </div>
          )}
        </section>}
        {!readOnly && <section className="desk-panel" aria-labelledby="questions-title">
          <PanelHeading title="Recent Q&A" id="questions-title">
            {!readOnly && <Link className="desk-text-link" href={`${base}/questions`}>
              Open Q&A
              <ArrowRight size={16} strokeWidth={1.5} />
            </Link>}
          </PanelHeading>
          <p className="desk-description">
            {student
              ? "Keep track of the questions you have asked."
              : "Recent questions in your academic workspace."}
          </p>
          {catalog.questions?.length ? (
            <div className="desk-question-list">
              {catalog.questions.slice(0, 3).map((question: Row) => (
                <DashboardItem href={readOnly ? undefined : `${base}/questions`} key={question.id}>
                  <h3>{question.topic}</h3>
                  <span
                    className={question.replies.length ? "desk-answered" : ""}
                  >
                    {question.replies.length ? "Answered" : "Awaiting a reply"}
                  </span>
                </DashboardItem>
              ))}
            </div>
          ) : (
            <p className="desk-quiet-empty">
              {readOnly ? "No questions recorded yet." : "No questions yet. Ask whenever you get stuck on a topic."}
            </p>
          )}
        </section>}
      </div>
      </>}
      <section className="desk-panel" aria-labelledby="exams-title">
        <PanelHeading title="Examinations" id="exams-title">
          {!readOnly && <Link href={`${base}/exams`} className="desk-text-link">
            All exams
            <ArrowRight size={16} strokeWidth={1.5} />
          </Link>}
        </PanelHeading>
        {exams.length ? (
          <div className="desk-exams">
            {exams.slice(0, 3).map((exam) => (
              <DashboardItem href={readOnly ? undefined : `${base}/exams`} key={exam.id}>
                <h3>{exam.title}</h3>
                <p>
                  {exam.durationMinutes} minutes · {exam._count.questions}{" "}
                  questions
                </p>
                <span>
                  {+new Date(exam.startsAt) > Date.now()
                    ? "Opens " +
                      dayLabel(dhakaDate(new Date(exam.startsAt)), {
                        day: "numeric",
                        month: "short",
                      })
                    : "Available now"}
                </span>
              </DashboardItem>
            ))}
          </div>
        ) : (
          <p className="desk-quiet-empty">
            No open exams right now. Published exams will appear here when they
            are available.
          </p>
        )}
      </section>
    </div>
  );
}

function DailyRoutine({
  catalog,
  base,
  student,
  apiBase,
}: {
  apiBase: string;
  catalog: Row;
  base: string;
  student: boolean;
}) {
  const [selected, setSelected] = useState(dhakaDate()),
    [routines, setRoutines] = useState<Row[]>([]),
    [page, setPage] = useState(1),
    [hasMore, setHasMore] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  const days = weekDays(selected);
  const weekStart = days[0];
  const [attendanceWeek, setAttendanceWeek] = useState<{ start: string; rows: Row[] }>();

  useEffect(() => {
    if (!student) return;
    const controller = new AbortController();
    readPage(`routines?attendanceWeek=${weekStart}`, controller.signal, apiBase)
      .then((rows) => {
        if (!controller.signal.aborted) setAttendanceWeek({ start: weekStart, rows });
      })
      .catch(() => {
        if (!controller.signal.aborted) setAttendanceWeek(undefined);
      });
    return () => controller.abort();
  }, [student, weekStart, apiBase]);

  const select = (day: string) => {
    if (day) {
      setSelected(day);
      setPage(1);
    }
  };
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    if (page === 1) {
      setRoutines([]);
      setHasMore(false);
    }
    readPage(`routines?date=${selected}&page=${page}`, controller.signal, apiBase)
      .then((rows) => {
        if (!controller.signal.aborted) {
          setRoutines((previous) =>
            page === 1 ? rows : [...previous, ...rows],
          );
          setHasMore(rows.length === 20);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [selected, page, retry, apiBase]);
  const today = dhakaDate();
  return (
    <section className="desk-panel desk-agenda" aria-labelledby="routine-title">
      <PanelHeading title="Daily class routine" id="routine-title">
        {!student && (
          <Link href={`${base}/routines`} className="desk-text-link">
            Manage routine
          </Link>
        )}
      </PanelHeading>
      <div className="desk-calendar-toolbar">
        <span>{dayLabel(selected, { month: "long", year: "numeric" })}</span>
        <div>
          <button
            type="button"
            className="desk-today"
            onClick={() => select(today)}
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Previous week"
            onClick={() => select(moveDay(selected, -7))}
          >
            <ChevronLeft size={16} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            aria-label="Next week"
            onClick={() => select(moveDay(selected, 7))}
          >
            <ChevronRight size={16} strokeWidth={1.5} />
          </button>
          <label className="desk-date-picker">
            <CalendarDays size={16} strokeWidth={1.5} />
            <input
              type="date"
              aria-label="Routine date"
              onClick={(event) => event.currentTarget.showPicker?.()}
              value={selected}
              onChange={(e) => select(e.target.value)}
            />
          </label>
        </div>
      </div>
      <div className="desk-week" aria-label="Choose a routine day">
        {days.map((day) => {
          const status = student && attendanceWeek?.start === weekStart
            ? attendanceWeek.rows.find((row) => row.date === day)?.status
            : null;
          const attendanceLabel = status === "mixed" ? "Present and absent" : status;
          return (
          <button
            type="button"
            key={day}
            className={day === selected ? "is-selected" : ""}
            data-attendance={status || undefined}
            aria-pressed={day === selected}
            aria-label={dayLabel(day, {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            }) + (attendanceLabel ? `, ${attendanceLabel}` : "")}
            title={attendanceLabel || undefined}
            onClick={() => select(day)}
          >
            <span>{dayLabel(day, { weekday: "short" })}</span>
            <strong>{dayLabel(day, { day: "numeric" })}</strong>
            <i className={day === today ? "is-today" : ""} aria-hidden="true" />
          </button>
          );
        })}
      </div>
      <div className="desk-agenda-caption">
        <h3>
          {selected === today
            ? "Today’s classes"
            : dayLabel(selected, {
                weekday: "long",
                day: "numeric",
                month: "short",
              })}
        </h3>
        {base !== "/teacher" && <span>Dhaka time</span>}
      </div>
      <div className="desk-agenda-content" aria-busy={loading}>
        {loading && !routines.length ? (
          <p className="desk-quiet-empty" role="status">
            Loading classes…
          </p>
        ) : error ? (
          <p className="desk-inline-error" role="alert">
            {error}{" "}
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
            >
              Try again
            </button>
          </p>
        ) : routines.length ? (
          <ol className="desk-class-list">
            {routines.map((routine) => {
              const batch = catalog.batches?.find(
                  (b: Row) => b.id === routine.batchId,
                ),
                teacher = catalog.teachers?.find(
                  (t: Row) => t.id === routine.teacherId,
                );
              return (
                <li key={routine.id}>
                  <div className="desk-class-time">
                    <time dateTime={routine.startsAt}>
                      {time(routine.startsAt)}
                    </time>
                    <span>{time(routine.endsAt)}</span>
                  </div>
                  <div className="desk-class-info">
                    <h3>{routine.subject}</h3>
                    <p>
                      {[batch?.name, teacher?.name].filter(Boolean).join(" · ")}
                    </p>
                    <span>
                      <MapPin size={14} strokeWidth={1.5} />
                      {routine.location}
                    </span>
                  </div>
                  <span className="desk-class-state">
                    {+new Date(routine.endsAt) <= Date.now()
                      ? "Finished"
                      : +new Date(routine.startsAt) <= Date.now()
                        ? "In class"
                        : "Scheduled"}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="desk-agenda-empty">
            <CalendarDays size={18} strokeWidth={1.5} />
            <div>
              <h3>No classes on this day</h3>
              <p>
                {base === "/guardian"
                  ? "No classes are scheduled for this student today."
                  : student
                    ? "There’s room for a lesson, a question, or a little revision."
                    : "Scheduled classes will appear here once a routine is added."}
              </p>
            </div>
          </div>
        )}
        {hasMore && !error && (
          <button
            type="button"
            className="desk-load-more"
            disabled={loading}
            onClick={() => setPage((value) => value + 1)}
          >
            {loading ? "Loading…" : "Load more classes"}
          </button>
        )}
      </div>
    </section>
  );
}

function AttendanceOverview({
  summary,
  percentage,
  student,
  base,
}: {
  summary: Row;
  percentage: number;
  student: boolean;
  base: string;
}) {
  return (
    <section
      className="desk-panel desk-attendance"
      id="dashboard-attendance"
      aria-labelledby="attendance-title"
    >
      <PanelHeading title="Attendance" id="attendance-title">
        {!student && (
          <Link href={`${base}/attendance`} className="desk-text-link">
            Record attendance
          </Link>
        )}
      </PanelHeading>
      <p className="desk-description">
        {student
          ? "Your recorded class attendance"
          : "Recorded attendance across your batches"}
      </p>
      <div className="desk-attendance-value">
        <div
          className="desk-attendance-chart"
          style={summary.total ? {
            backgroundImage: `conic-gradient(var(--attendance-present) 0% ${summary.present / summary.total * 100}%, var(--attendance-absent) 0%)`,
          } : undefined}
        >
          <strong>
            {summary.total ? number(percentage) : "—"}
            <small>{summary.total ? "%" : ""}</small>
          </strong>
        </div>
        <span>
          {summary.total
            ? student
              ? `${summary.present} of ${summary.total} classes attended`
              : `${summary.present} of ${summary.total} student entries marked present`
            : "No records yet"}
        </span>
      </div>
      <div className="desk-attendance-counts">
        <div>
          <span className="desk-present-dot" />
          Present<strong>{summary.present}</strong>
        </div>
        <div>
          <span className="desk-absent-dot" />
          Absent<strong>{summary.absent}</strong>
        </div>
      </div>
    </section>
  );
}
