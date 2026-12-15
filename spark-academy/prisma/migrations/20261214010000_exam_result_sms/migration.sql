CREATE TYPE "ExamResultSmsStatus" AS ENUM ('PROCESSING', 'SUBMITTED', 'REJECTED', 'UNKNOWN', 'INVALID_CONTACT');

CREATE TABLE "ExamResultSms" (
    "examId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "ExamResultSmsStatus" NOT NULL,
    "checkedAt" TIMESTAMPTZ(3) NOT NULL,
    "gatewayCode" INTEGER,
    CONSTRAINT "ExamResultSms_pkey" PRIMARY KEY ("examId", "userId")
);

CREATE INDEX "ExamResultSms_userId_idx" ON "ExamResultSms"("userId");
ALTER TABLE "ExamResultSms" ADD CONSTRAINT "ExamResultSms_examId_fkey"
  FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExamResultSms" ADD CONSTRAINT "ExamResultSms_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
