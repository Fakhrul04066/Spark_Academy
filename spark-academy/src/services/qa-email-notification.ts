import { db } from "@/lib/db";
import { sendEmail } from "@/lib/integrations";

export async function notifyAdminsOfQuestion(questionId: string) {
  const admins = await db.user.findMany({
    where: { role: "ADMIN", active: true },
    select: { id: true, email: true },
  });
  const recipients = admins.filter(({ email }) => email && !email.toLowerCase().endsWith("@phone.spark.invalid"));
  const outcomes = await Promise.allSettled(recipients.map(({ id, email }) => sendEmail(
    email,
    "New Q&A question - Spark Academy",
    "A student has submitted a new Q&A question. Sign in to your admin account to review it:\n\nhttps://sparkacademyedu.com/admin/questions",
    `qa-question-${questionId}-${id}`,
  )));
  const failures = outcomes.filter((outcome) => outcome.status === "rejected").length;
  if (failures) console.error(`Q&A notification could not be sent to ${failures} admin account(s).`);
}
