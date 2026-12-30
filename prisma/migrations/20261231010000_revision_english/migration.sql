INSERT INTO "Subject" (id, name) VALUES ('revision-subject-english', 'English') ON CONFLICT (name) DO NOTHING;
INSERT INTO "Chapter" (id, name, "subjectId", "hiddenFromCatalog", "curriculumOrder")
SELECT item.id, item.name, subject.id, true, item.position
FROM "Subject" subject CROSS JOIN (VALUES
  ('revision-english-grammar', 'Grammar', 1),
  ('revision-english-passage-written', 'Passage/Written Part', 2)
) AS item(id, name, position)
WHERE subject.name = 'English'
ON CONFLICT ("subjectId", name) DO NOTHING;
