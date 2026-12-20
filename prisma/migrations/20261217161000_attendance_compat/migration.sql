ALTER TABLE "AttendanceSession" ADD COLUMN IF NOT EXISTS "sessionKey" TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS "AttendanceSession_batchId_date_sessionKey_key" ON "AttendanceSession"("batchId", "date", "sessionKey");
