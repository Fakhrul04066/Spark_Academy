ALTER TABLE "AttendanceSession" ADD COLUMN "sessionKey" TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX "AttendanceSession_batchId_date_sessionKey_key"
  ON "AttendanceSession"("batchId", "date", "sessionKey");
DROP INDEX "AttendanceSession_batchId_date_key";
