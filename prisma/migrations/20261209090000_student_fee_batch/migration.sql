ALTER TABLE "StudentFee" ADD COLUMN "batchId" TEXT;

CREATE INDEX "StudentFee_batchId_idx" ON "StudentFee"("batchId");

ALTER TABLE "StudentFee"
  ADD CONSTRAINT "StudentFee_batchId_fkey"
  FOREIGN KEY ("batchId") REFERENCES "Batch"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
