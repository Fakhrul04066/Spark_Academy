ALTER TABLE "Batch" ADD COLUMN "studentIdPrefix" TEXT;
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_studentIdPrefix_format" CHECK ("studentIdPrefix" IS NULL OR "studentIdPrefix" ~ '^[0-9]{4}$');
UPDATE "Batch" SET "studentIdPrefix" = CASE "className" WHEN '8' THEN '2808' WHEN '9' THEN '2709' WHEN '10' THEN '2710' END WHERE "className" IN ('8', '9', '10') AND "name" NOT ILIKE '%revision%' AND "name" NOT ILIKE '%test%';
UPDATE "Batch" SET "studentIdPrefix" = '2711' WHERE lower(trim("name")) = 'ssc spark revision';
CREATE TABLE "StudentIdRepair" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "oldCode" TEXT,
  "newCode" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentIdRepair_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StudentIdRepair_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "StudentIdRepair_userId_idx" ON "StudentIdRepair"("userId");
