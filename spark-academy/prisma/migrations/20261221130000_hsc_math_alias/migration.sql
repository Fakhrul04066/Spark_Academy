BEGIN;
CREATE TEMP TABLE hsc_math_links ON COMMIT DROP AS
SELECT old.id AS old_id, target.id AS new_id
FROM "Subject" old CROSS JOIN "Subject" target
WHERE old.name = 'Math' AND target.name IN ('HSC · উচ্চতর গণিত ১ম পত্র', 'HSC · উচ্চতর গণিত ২য় পত্র');
INSERT INTO "TeacherAssignment" (id, "userId", "batchId", "subjectId")
SELECT gen_random_uuid()::text, a."userId", a."batchId", l.new_id
FROM "TeacherAssignment" a JOIN hsc_math_links l ON l.old_id = a."subjectId"
JOIN "Batch" b ON b.id = a."batchId" AND lower(trim(b."className")) IN ('11', '12', 'hsc')
ON CONFLICT ("userId", "batchId", "subjectId") DO NOTHING;
UPDATE "Enrollment" e SET "subjectIds" = e."subjectIds" || ARRAY(
  SELECT DISTINCT l.new_id FROM hsc_math_links l JOIN "Batch" b ON b.id = e."batchId"
  WHERE lower(trim(b."className")) IN ('11', '12', 'hsc')
    AND l.old_id = ANY(e."subjectIds") AND NOT l.new_id = ANY(e."subjectIds")
) WHERE e."restrictSubjects" = true;
COMMIT;
