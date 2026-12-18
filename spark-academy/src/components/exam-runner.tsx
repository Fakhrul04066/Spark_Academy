"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
type Question = {
  id: string;
  text: string;
  imageId: string | null;
  marks: number;
  correctOption?: number;
  options: { text: string; order: number }[];
};
type Attempt = {
  id: string;
  title: string;
  deadline: string;
  serverTime: string;
  submittedAt: string | null;
  releaseAt: string;
  answers: { questionId: string; option: number }[];
  questions: Question[];
  score?: number;
  total?: number;
  correct?: number;
  wrong?: number;
  attempted?: number;
  totalQuestions?: number;
  durationSeconds?: number;
  attemptNumber?: number;
  student?: { name: string; studentCode: string | null };
};
async function request(path: string, body?: unknown) {
  const r = await fetch("/api/exam-attempts/" + path, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error);
  return d.data;
}
export function ExamRunner({ id, role, reviewOnly }: {
  id: string;
  role: "STUDENT" | "TEACHER" | "ADMIN";
  reviewOnly: boolean;
}) {
  const [attempt, setAttempt] = useState<Attempt | null>(null),
    [answers, setAnswers] = useState<Record<string, number>>({}),
    [index, setIndex] = useState(0),
    [seconds, setSeconds] = useState(0),
    [status, setStatus] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const answerRef = useRef(answers),
    deadlineAt = useRef(0),
    submitting = useRef(false),
    saveChain = useRef<Promise<unknown>>(Promise.resolve());
  const resultsPath = `/${role.toLowerCase()}/results`;
  const remainingSeconds = () => Math.max(0, Math.ceil((deadlineAt.current - performance.now()) / 1000));
  const load = async () => {
    const a: Attempt = await request(id + (reviewOnly ? "?review=1" : ""));
    deadlineAt.current = performance.now() + Date.parse(a.deadline) - Date.parse(a.serverTime);
    setSeconds(remainingSeconds());
    setAttempt(a);
    const values = Object.fromEntries(
      a.answers.map((v: { questionId: string; option: number }) => [
        v.questionId,
        v.option,
      ]),
    );
    setAnswers(values);
    answerRef.current = values;
  };
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [id, reviewOnly]);
  function payload() {
    return {
      id,
      answers: Object.entries(answerRef.current).map(
        ([questionId, option]) => ({ questionId, option }),
      ),
    };
  }
  async function submit() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      await saveChain.current;
      await request("submit", payload());
      await load();
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!attempt || attempt.submittedAt || reviewOnly || role !== "STUDENT") return;
    const tick = () => {
      const remaining = remainingSeconds();
      setSeconds(remaining);
      if (!remaining) submit();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [id, attempt?.deadline, attempt?.submittedAt, reviewOnly, role]);
  function select(questionId: string, option: number) {
    const next = { ...answerRef.current, [questionId]: option };
    answerRef.current = next;
    setAnswers(next);
    setStatus("Saving…");
    saveChain.current = saveChain.current
      .catch(() => {})
      .then(() =>
        request("save", {
          id,
          answers: Object.entries(next).map(([questionId, option]) => ({
            questionId,
            option,
          })),
        }),
      )
      .then(() => {
        setStatus("Answers saved");
        setError("");
      })
      .catch((e) => {
        setStatus("Not saved");
        setError(e.message);
      });
  }
  if (!attempt)
    return (
      <div className="card">
        {error ? (
          <div className="stack">
            <div className="error" role="alert">{error}</div>
            <Link className="btn secondary justify-self-start" href={resultsPath}>Back to results</Link>
          </div>
        ) : (
          <div className="skeleton" />
        )}
      </div>
    );
  if (attempt.submittedAt)
    return (
      <div className="card stack max-w-3xl mx-auto">
        <span className="eyebrow">{attempt.score !== undefined ? "ANSWER SCRIPT" : "EXAMINATION COMPLETE"}</span>
        <h1>{attempt.title}</h1>
        {attempt.score !== undefined ? (
          <>
            <p className="muted">
              {attempt.student ? `${attempt.student.name}${attempt.student.studentCode ? ` (${attempt.student.studentCode})` : ""} · ` : ""}
              Attempt {attempt.attemptNumber}
            </p>
            <div className="grid three">
              <div className="stat">
                <strong>
                  {attempt.score}/{attempt.total}
                </strong>
                <p>Obtained marks</p>
              </div>
              <div className="stat">
                <strong>{attempt.correct}</strong>
                <p>Correct answers</p>
              </div>
              <div className="stat">
                <strong>{attempt.wrong}</strong>
                <p>Wrong answers</p>
              </div>
            </div>
            <p>
              {attempt.attempted} attempted / {attempt.totalQuestions} questions
              · {attempt.durationSeconds} seconds
            </p>
            {attempt.questions.map((q, questionIndex) => {
              const selected = answers[q.id];
              const earned = selected === q.correctOption ? q.marks : 0;
              return (
                <section className="card stack" key={q.id}>
                  <div className="row">
                    <h2 className="text-lg">{questionIndex + 1}. {q.text}</h2>
                    <span className="pill">{earned} / {q.marks} marks</span>
                  </div>
                  {q.imageId && <img className="doubt-image" src={`/api/exam-question-images/${q.imageId}`} alt={`Question ${questionIndex + 1} illustration`} />}
                  {selected === undefined && <p className="muted">Unanswered</p>}
                  <ul className="answer-script-options">
                    {q.options.map((option, optionIndex) => (
                      <li className="answer-script-option" key={option.order}>
                        <span>{String.fromCharCode(65 + optionIndex)}. {option.text}</span>
                        <span className="flex">
                          {selected === option.order && (
                            <span className={selected === q.correctOption ? "status" : "pill"}>
                              {role === "STUDENT" ? "Your answer" : "Student’s answer"}
                            </span>
                          )}
                          {q.correctOption === option.order && <span className="status">Correct answer</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </>
        ) : (
          <div className="notice">
            Your answers have been submitted. Results will be released on{" "}
            {new Date(attempt.releaseAt).toLocaleString("en-GB", {
              timeZone: "Asia/Dhaka",
            })}{" "}
            Asia/Dhaka.
          </div>
        )}
        <Link className="btn justify-self-start" href={resultsPath}>
          {reviewOnly ? "Back to results" : "View results & ranking"}
        </Link>
      </div>
    );
  const q = attempt.questions[index];
  return (
    <div className="stack max-w-4xl mx-auto">
      <div className="card row">
        <div>
          <span className="eyebrow">CHAPTER EXAMINATION</span>
          <h2 className="mt-2">{attempt.title}</h2>
          <p className="text-xs mt-2">
            Answers save after every selection. At the deadline, only previously
            saved answers count.
          </p>
        </div>
      </div>
      <div className="exam-countdown" data-urgent={seconds <= 60}>
        <span>Time remaining</span>
        <span className="exam-timer" role="timer" aria-label="Time remaining">
          {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
        </span>
      </div>
      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      <div className="card stack">
        <div className="row">
          <span className="pill">
            Question {index + 1} of {attempt.questions.length}
          </span>
          <span className="footnote">{q.marks} marks</span>
        </div>
        <h3>{q.text}</h3>
        {q.imageId && <img className="doubt-image" src={`/api/exam-question-images/${q.imageId}`} alt={`Question ${index + 1} illustration`} />}
        {q.options.map((o) => (
          <label className="check-option" key={o.order}>
            <input
              type="radio"
              name={q.id}
              checked={answers[q.id] === o.order}
              onChange={() => select(q.id, o.order)}
              disabled={busy}
            />
            {o.text}
          </label>
        ))}
        <div className="row">
          <button
            className="btn secondary"
            disabled={!index}
            onClick={() => setIndex((i) => i - 1)}
          >
            Previous
          </button>
          <span className="footnote" role="status">
            {status}
          </span>
          <button
            className="btn secondary"
            disabled={index === attempt.questions.length - 1}
            onClick={() => setIndex((i) => i + 1)}
          >
            Next
          </button>
        </div>
      </div>
      <div className="card row">
        <div className="flex">
          {attempt.questions.map((q, i) => (
            <button
              aria-label={`Go to question ${i + 1}`}
              className={`btn small ${answers[q.id] === undefined ? "secondary" : ""}`}
              key={q.id}
              onClick={() => setIndex(i)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <button
          className="btn"
          disabled={busy}
          onClick={() => {
            if (
              confirm(
                `Submit ${Object.keys(answers).length} answered questions?`,
              )
            )
              submit();
          }}
        >
          {busy ? "Submitting…" : "Submit examination"}
        </button>
      </div>
    </div>
  );
}
