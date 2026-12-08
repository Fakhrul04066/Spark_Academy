import http from "k6/http";
import { check, sleep, fail } from "k6";
import { Rate } from "k6/metrics";
import { scenario } from "k6/execution";

const base = __ENV.STAGING_URL;
const size = Number(__ENV.STUDENTS || 50);
const mode = __ENV.LOAD_MODE || "browse";
if (!/^https:\/\/dev\.sparkacademyedu\.com\/?$/.test(base || "") ||
    __ENV.AUTHORIZED_STAGING !== "yes" || ![50, 100, 200, 300, 500].includes(size) ||
    (size === 500 && __ENV.APPROVED_STRESS !== "yes")) {
  throw new Error("Use the authorized staging hostname and an approved load level");
}
if (!["browse", "exam", "login"].includes(mode)) throw new Error("Invalid load mode");

const origin = base.replace(/\/$/, "");
const fixtures = mode === "browse" ? [] : JSON.parse(open(__ENV.SYNTHETIC_FIXTURES));
if (mode !== "browse" && fixtures.length < size) throw new Error("Provide a unique synthetic fixture per virtual user");
const headers = {
  Origin: origin,
  "CF-Access-Client-Id": __ENV.CF_ACCESS_CLIENT_ID,
  "CF-Access-Client-Secret": __ENV.CF_ACCESS_CLIENT_SECRET,
};
const submissions = new Rate("exam_submission_success");
export const options = {
  scenarios: { staging: { executor: "per-vu-iterations", vus: size, iterations: 1, maxDuration: "5m" } },
  summaryTrendStats: ["avg", "med", "p(95)", "p(99)", "max"],
  thresholds: {
    http_req_failed: ["rate<0.001"],
    checks: ["rate==1"],
    ...(mode === "exam" ? { exam_submission_success: ["rate==1"] } : {}),
  },
};

function request(method, path, body, tag = path) {
  const requestHeaders = { ...headers };
  if (body !== undefined) requestHeaders["Content-Type"] = "application/json";
  return http.request(method, origin + path, body === undefined ? null : JSON.stringify(body), {
    headers: requestHeaders, redirects: 0, tags: { name: tag },
  });
}

export default function () {
  const fixture = fixtures[scenario.iterationInTest];
  if (mode === "browse") {
    for (const path of ["/", "/#courses", "/api/public/stats"]) {
      check(request("GET", path), { "public response OK": (r) => r.status === 200 });
    }
    return;
  }
  if (!fixture.email.endsWith("@example.test")) fail("Synthetic account required");
  if (mode === "login") {
    const csrf = request("GET", "/api/auth/csrf").json("csrfToken");
    const login = http.post(origin + "/api/auth/callback/credentials", {
      email: fixture.email, password: fixture.password, csrfToken: csrf, json: "true",
    }, { headers, redirects: 0, tags: { name: "credential login" } });
    check(login, { "credential login OK": (r) => r.status === 200 && !String(r.json("url")).includes("error=") });
    check(request("GET", "/api/profile"), { "student session OK": (r) => r.status === 200 && r.json("data.role") === "STUDENT" });
    return;
  }
  const { cookieName, sessionToken, examId } = fixture;
  if (!["next-auth.session-token", "__Secure-next-auth.session-token"].includes(cookieName) || !sessionToken) fail("Use a staging session cookie");
  http.cookieJar().set(origin, cookieName, sessionToken, { path: "/" });
  for (const path of ["/student", "/api/dashboard", "/api/qa"]) {
    check(request("GET", path), { "student response OK": (r) => r.status === 200 });
  }
  const started = request("POST", "/api/exam-attempts/start", { examId });
  const id = started.status < 300 ? started.json("data.id") : null;
  if (!check(id, { "attempt started": Boolean })) { submissions.add(false); return; }
  const attempt = request("GET", "/api/exam-attempts/" + id, undefined, "read attempt");
  const questions = attempt.status === 200 ? attempt.json("data.questions") : [];
  if (!check(questions, { "questions available": (q) => q?.length > 0 })) { submissions.add(false); return; }
  const answers = questions.map((q) => ({ questionId: q.id, option: 0 }));
  check(request("POST", "/api/exam-attempts/save", { id, answers }), { "answers saved": (r) => r.status === 200 && r.json("data.saved") === true });
  sleep(1);
  const result = request("POST", "/api/exam-attempts/submit", { id, answers });
  submissions.add(check(result, { "submission accepted": (r) => r.status === 200 && r.json("data.submitted") === true }));
  check(request("GET", "/api/results"), { "results response OK": (r) => r.status === 200 });
}
