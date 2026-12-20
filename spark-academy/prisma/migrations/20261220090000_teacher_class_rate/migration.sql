ALTER TABLE "User" ADD COLUMN "classRateMinor" INTEGER;
ALTER TABLE "User" ADD CONSTRAINT "User_classRateMinor_check" CHECK ("classRateMinor" IS NULL OR "classRateMinor" BETWEEN 0 AND 100000000);
