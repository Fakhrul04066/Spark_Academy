ALTER TABLE "AttendanceSession" ADD COLUMN IF NOT EXISTS "routineId" TEXT;
DROP INDEX IF EXISTS "AttendanceSession_batchId_date_key";
CREATE INDEX IF NOT EXISTS "AttendanceSession_batchId_date_idx" ON "AttendanceSession"("batchId", "date");
CREATE UNIQUE INDEX IF NOT EXISTS "AttendanceSession_routineId_key" ON "AttendanceSession"("routineId");
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"AttendanceSession"'::regclass AND conname = 'AttendanceSession_routineId_fkey') THEN ALTER TABLE "AttendanceSession" ADD CONSTRAINT "AttendanceSession_routineId_fkey" FOREIGN KEY ("routineId") REFERENCES "ClassRoutine"("id") ON DELETE SET NULL ON UPDATE CASCADE; END IF; END $$;
