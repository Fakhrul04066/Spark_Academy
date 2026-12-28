ALTER TABLE "Batch" DROP CONSTRAINT "Batch_studentIdPrefix_format";
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_studentIdPrefix_format" CHECK ("studentIdPrefix" IS NULL OR "studentIdPrefix" ~ '^([0-9]{4}|(SR|HR)[0-9]{2})$');
UPDATE "Batch" SET "studentIdPrefix" = CASE "className" WHEN '8' THEN '2708' WHEN '9' THEN '2709' WHEN '10' THEN '2710' WHEN '11' THEN '2711' WHEN '12' THEN '2712' END WHERE "className" IN ('8', '9', '10', '11', '12') AND "name" NOT ILIKE '%revision%' AND "name" NOT ILIKE '%test%';
UPDATE "Batch" SET "studentIdPrefix" = 'SR27' WHERE lower(trim("name")) = 'ssc spark revision';
UPDATE "Batch" SET "studentIdPrefix" = 'HR27' WHERE lower(trim("name")) = 'hsc spark revision';
