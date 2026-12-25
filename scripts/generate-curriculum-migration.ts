import { mkdirSync, writeFileSync } from "node:fs";
import { curriculum } from "../src/lib/curriculum-data";

// Snapshot for the original additive migration; subsequent mapping changes use new migrations.
const sources = [
  ["Physics"], ["Chemistry"], ["Biology"], ["General Math", "Math"], ["Higher Math"],
  ["Physics"], ["Physics"], ["Chemistry"], ["Chemistry"], ["Biology"], ["Biology"],
  ["Higher Math"], ["Higher Math"], ["ICT"],
] as const;
const sql = (value: string) => `'${value.replaceAll("'", "''")}'`;
const subjectName = (entry: typeof curriculum[number]) => `${entry.level} · ${entry.subject}`;
const subjectRows = curriculum.map((entry, index) => `(${sql(`curriculum-subject-${index + 1}`)}, ${sql(subjectName(entry))}, ${sql(entry.level)}, ${index + 1})`).join(",\n");
const chapterRows = curriculum.flatMap((entry, subjectIndex) => entry.chapters.map((chapter, index) =>
  `(${sql(`curriculum-chapter-${subjectIndex + 1}-${index + 1}`)}, ${sql(subjectName(entry))}, ${sql(chapter)}, ${index + 1})`,
)).join(",\n");
const mappingRows = curriculum.flatMap((entry, index) => sources[index].map((source) => `(${sql(source)}, ${sql(subjectName(entry))}, ${sql(entry.level)})`)).join(",\n");
const content = `BEGIN;
ALTER TABLE "Subject" ADD COLUMN "curriculumLevel" TEXT, ADD COLUMN "curriculumOrder" INTEGER;
ALTER TABLE "Chapter" ADD COLUMN "curriculumOrder" INTEGER;
CREATE TEMP TABLE curriculum_subjects (id TEXT, name TEXT, level TEXT, position INTEGER) ON COMMIT DROP;
INSERT INTO curriculum_subjects VALUES\n${subjectRows};
INSERT INTO "Subject" (id, name, "curriculumLevel", "curriculumOrder")
  SELECT id, name, level, position FROM curriculum_subjects ON CONFLICT (name) DO NOTHING;
UPDATE "Subject" s SET "curriculumLevel" = c.level, "curriculumOrder" = c.position FROM curriculum_subjects c WHERE s.name = c.name;
-- Correct the misplaced chemistry chapter only when no existing records refer to it.
UPDATE "Chapter" ch SET "subjectId" = target.id, name = ${sql("মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন")}, "curriculumOrder" = 3
 FROM "Subject" old, "Subject" target
 WHERE ch."subjectId" = old.id AND old.name = 'Physics' AND ch.name = ${sql("মৌলের পর্যায়বৃত্ত ধর্ম")}
 AND target.name = ${sql("HSC · রসায়ন ১ম পত্র")}
 AND NOT EXISTS (SELECT 1 FROM "Chapter" other WHERE other."subjectId" = target.id AND other.name = ${sql("মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন")})
 AND NOT EXISTS (SELECT 1 FROM "Lesson" x WHERE x."chapterId" = ch.id)
 AND NOT EXISTS (SELECT 1 FROM "Exam" x WHERE x."chapterId" = ch.id)
 AND NOT EXISTS (SELECT 1 FROM "LearningResource" x WHERE x."chapterId" = ch.id)
 AND NOT EXISTS (SELECT 1 FROM "RevisionTopic" x WHERE x."chapterId" = ch.id)
 AND NOT EXISTS (SELECT 1 FROM "AnonymousQuestion" x WHERE x."qaChapterId" = ch.id);
CREATE TEMP TABLE curriculum_chapters (id TEXT, subject_name TEXT, name TEXT, position INTEGER) ON COMMIT DROP;
INSERT INTO curriculum_chapters VALUES\n${chapterRows};
INSERT INTO "Chapter" (id, name, "subjectId", "curriculumOrder")
  SELECT c.id, c.name, s.id, c.position FROM curriculum_chapters c JOIN "Subject" s ON s.name = c.subject_name
  ON CONFLICT ("subjectId", name) DO NOTHING;
UPDATE "Chapter" ch SET "curriculumOrder" = c.position FROM curriculum_chapters c JOIN "Subject" s ON s.name = c.subject_name WHERE ch."subjectId" = s.id AND ch.name = c.name;
CREATE TEMP TABLE curriculum_mapping (old_name TEXT, new_name TEXT, level TEXT) ON COMMIT DROP;
INSERT INTO curriculum_mapping VALUES\n${mappingRows};
CREATE TEMP TABLE curriculum_links ON COMMIT DROP AS
 SELECT old.id AS old_id, target.id AS new_id, m.level FROM curriculum_mapping m
 JOIN "Subject" old ON old.name = m.old_name JOIN "Subject" target ON target.name = m.new_name;
CREATE TEMP TABLE curriculum_batch_levels ON COMMIT DROP AS
 SELECT id, CASE WHEN lower(trim("className")) IN ('9', '10', 'ssc') THEN 'SSC'
                 WHEN lower(trim("className")) IN ('11', '12', 'hsc') THEN 'HSC' END AS level FROM "Batch";
INSERT INTO "TeacherAssignment" (id, "userId", "batchId", "subjectId")
 SELECT gen_random_uuid()::text, a."userId", a."batchId", l.new_id FROM "TeacherAssignment" a
 JOIN curriculum_links l ON l.old_id = a."subjectId" JOIN curriculum_batch_levels b ON b.id = a."batchId" AND b.level = l.level
 ON CONFLICT ("userId", "batchId", "subjectId") DO NOTHING;
UPDATE "Enrollment" e SET "subjectIds" = e."subjectIds" || ARRAY(
 SELECT DISTINCT l.new_id FROM curriculum_links l JOIN curriculum_batch_levels b ON b.id = e."batchId" AND b.level = l.level
 WHERE l.old_id = ANY(e."subjectIds") AND NOT l.new_id = ANY(e."subjectIds")
 ) WHERE e."restrictSubjects" = true;
COMMIT;\n`;
const directory = "prisma/migrations/20261221110000_curriculum_catalog";
mkdirSync(directory, { recursive: true });
writeFileSync(`${directory}/migration.sql`, content, "utf8");
