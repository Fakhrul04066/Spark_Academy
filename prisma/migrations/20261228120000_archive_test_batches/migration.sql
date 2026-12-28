ALTER TABLE "Batch" ADD COLUMN "archived" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Batch" SET "archived" = true WHERE "name" IN ('Spark Academy Q&A Test', 'SMS Delivery Test Batch');
