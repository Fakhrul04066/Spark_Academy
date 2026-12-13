BEGIN;

CREATE TABLE "BatchSubject" (
    "batchId" TEXT NOT NULL REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "subjectId" TEXT NOT NULL REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BatchSubject_pkey" PRIMARY KEY ("batchId", "subjectId")
);

CREATE INDEX "BatchSubject_subjectId_idx" ON "BatchSubject"("subjectId");

INSERT INTO "Batch" ("id", "name", "className", "createdAt", "updatedAt")
SELECT 'curriculum-batch-' || md5(name), name, class, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
    ('Spark 9', '9'), ('Spark 10', '10'), ('Spark 11', '11'), ('Spark 12', '12'),
    ('SSC Spark Revision', 'SSC'), ('HSC Spark Revision', 'HSC')
) AS batches(name, class)
WHERE NOT EXISTS (SELECT 1 FROM "Batch" b WHERE lower(b.name) = lower(batches.name))
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "Subject" ("id", "name")
SELECT 'curriculum-subject-' || md5(name), name
FROM (VALUES
    ('Physics'), ('Math'), ('Chemistry'), ('Biology'), ('English'), ('ICT'),
    ('Higher Math'), ('General Math'), ('General Science')
) AS subjects(name)
WHERE NOT EXISTS (SELECT 1 FROM "Subject" s WHERE lower(s.name) = lower(subjects.name))
ON CONFLICT ("name") DO NOTHING;

WITH groups AS (
    SELECT name, track FROM (VALUES
        ('Spark 9', 'SSC'), ('Spark 10', 'SSC'), ('SSC Spark Revision', 'SSC'),
        ('Spark 11', 'HSC'), ('Spark 12', 'HSC'), ('HSC Spark Revision', 'HSC')
    ) AS batches(name, track)
), curriculum AS (
    SELECT track, subject FROM (VALUES
        ('SSC', 'English'), ('SSC', 'Biology'), ('SSC', 'Higher Math'), ('SSC', 'Physics'),
        ('SSC', 'Chemistry'), ('SSC', 'General Math'), ('SSC', 'General Science'),
        ('HSC', 'Physics'), ('HSC', 'Math'), ('HSC', 'Chemistry'),
        ('HSC', 'Biology'), ('HSC', 'English'), ('HSC', 'ICT')
    ) AS pairs(track, subject)
)
INSERT INTO "BatchSubject" ("batchId", "subjectId")
SELECT b.id, s.id
FROM groups g
JOIN curriculum c ON g.track = c.track
JOIN LATERAL (
    SELECT id FROM "Batch" WHERE lower(name) = lower(g.name)
    ORDER BY (name = g.name) DESC, id LIMIT 1
) b ON true
JOIN LATERAL (
    SELECT id FROM "Subject" WHERE lower(name) = lower(c.subject)
    ORDER BY (name = c.subject) DESC, id LIMIT 1
) s ON true;

COMMIT;
