import { Prisma, type ExamResultSmsStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { rank } from "@/lib/domain";

const endpoint = "https://bulksmsbd.net/api/smsapi";
const batchSize = 20;

type Result = {
  examId: string;
  userId: string;
  title: string;
  name: string;
  guardianContact: string | null;
  score: number;
  total: number;
  checkedAt: Date | null;
};

function normalizeNumber(contact: string | null) {
  const number = (contact ?? "").replace(/[\s()-]/g, "");
  const match = /^(?:\+?88)?(01[3-9][0-9]{8})$/.exec(number);
  return match ? `88${match[1]}` : null;
}

function resultMessage(result: Result, position: number) {
  const name = result.name.trim().replace(/\s+/g, " ");
  const title = result.title.trim().replace(/\s+/g, " ");
  const score = (value: number) => String(Number(value.toFixed(2)));
  const marks = `${score(result.score)}/${score(result.total)}`;
  return `Dear Guardian, ${name} scored ${marks} in ${title}. Position: ${position}. - Spark Academy`;
}

async function submitSms(apiKey: string, senderId: string, number: string, message: string) {
  let status: ExamResultSmsStatus = "UNKNOWN";
  let gatewayCode: number | null = null;
  try {
    const body = new FormData();
    body.set("api_key", apiKey);
    body.set("senderid", senderId);
    body.set("number", number);
    body.set("message", message);
    body.set("type", "text");
    const response = await fetch(endpoint, {
      method: "POST",
      body,
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });
    if (response.ok) {
      const payload = await response.json();
      const code = Number(payload?.response_code);
      if (code === 202) {
        status = "SUBMITTED";
        gatewayCode = code;
      } else if (Number.isInteger(code) && code >= 1000 && code < 1100) {
        status = "REJECTED";
        gatewayCode = code;
      }
    }
  } catch {
    // A request with an uncertain outcome could already have been accepted.
  }
  return { status, gatewayCode };
}

export async function sendReleasedExamResults(retryExamId?: string) {
  const apiKey = process.env.BULKSMSBD_API_KEY?.trim();
  const senderId = process.env.BULKSMSBD_SENDER_ID?.trim();
  const now = new Date();
  const startAt = new Date(process.env.EXAM_RESULT_SMS_START_AT ?? "");
  if (!apiKey || !senderId || !Number.isFinite(startAt.getTime()) || startAt > now) {
    return { enabled: false };
  }

  const retryBefore = new Date(now.getTime() - 60 * 60 * 1000);
  const eligibleSms = retryExamId
    ? Prisma.sql`a."examId" = ${retryExamId} AND sms.status = 'REJECTED'`
    : Prisma.sql`(
        sms."examId" IS NULL
        OR (sms.status = 'REJECTED' AND sms."checkedAt" <= ${retryBefore})
        OR (sms.status = 'INVALID_CONTACT' AND u."updatedAt" > sms."checkedAt")
      )`;
  await db.examResultSms.updateMany({
    where: { status: "PROCESSING", checkedAt: { lt: retryBefore } },
    data: { status: "UNKNOWN" },
  });
  const results = await db.$queryRaw<Result[]>`
    SELECT * FROM (
      SELECT DISTINCT ON (a."examId", a."userId")
        a."examId", a."userId", e.title, e."releaseAt", u.name, u."guardianContact",
        a.score, a.total, sms."checkedAt"
      FROM "ExamAttempt" a
      JOIN "Exam" e ON e.id = a."examId"
      JOIN "User" u ON u.id = a."userId"
      LEFT JOIN "ExamResultSms" sms ON sms."examId" = a."examId" AND sms."userId" = a."userId"
      WHERE e.published AND e."releaseAt" BETWEEN ${startAt} AND ${now}
        AND u.active AND u.role = 'STUDENT'
        AND a."submittedAt" IS NOT NULL AND a.score IS NOT NULL AND a.total IS NOT NULL
        AND ${eligibleSms}
      ORDER BY a."examId", a."userId", a.score DESC, a.number DESC
    ) results
    ORDER BY "checkedAt" ASC NULLS FIRST, "releaseAt", "examId", "userId"
    LIMIT 500
  `;

  const examIds = [...new Set(results.map((result) => result.examId))];
  const scores = examIds.length
    ? await db.examAttempt.groupBy({
        by: ["examId", "userId"],
        where: { examId: { in: examIds }, submittedAt: { not: null } },
        _max: { score: true },
      })
    : [];
  const scoresByExam = new Map<string, number[]>();
  for (const entry of scores) {
    const examScores = scoresByExam.get(entry.examId) ?? [];
    examScores.push(entry._max.score ?? 0);
    scoresByExam.set(entry.examId, examScores);
  }

  const counts = { enabled: true, submitted: 0, rejected: 0, unknown: 0, invalidContact: 0 };
  const stopAt = Date.now() + 45_000;
  for (let offset = 0; offset < results.length && Date.now() < stopAt; offset += batchSize) {
    await Promise.all(results.slice(offset, offset + batchSize).map(async (result) => {
      const { examId, userId } = result;
      const number = normalizeNumber(result.guardianContact);
      const data = {
        checkedAt: new Date(),
        status: number ? "PROCESSING" as const : "INVALID_CONTACT" as const,
        gatewayCode: null,
      };
      const claim = result.checkedAt
        ? await db.examResultSms.updateMany({
            where: { examId, userId, checkedAt: result.checkedAt, status: { in: ["REJECTED", "INVALID_CONTACT"] } },
            data,
          })
        : await db.examResultSms.createMany({ data: { examId, userId, ...data }, skipDuplicates: true });
      if (!claim.count) return;
      if (!number) {
        counts.invalidContact++;
        return;
      }
      const position = rank(scoresByExam.get(examId) ?? [], result.score);
      const outcome = await submitSms(apiKey, senderId, number, resultMessage(result, position));
      await db.examResultSms.update({ where: { examId_userId: { examId, userId } }, data: outcome });
      if (outcome.status === "SUBMITTED") counts.submitted++;
      else if (outcome.status === "REJECTED") counts.rejected++;
      else counts.unknown++;
    }));
  }
  return counts;
}
