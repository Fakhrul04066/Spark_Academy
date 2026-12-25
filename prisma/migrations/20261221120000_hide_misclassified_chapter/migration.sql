ALTER TABLE "Chapter" ADD COLUMN "hiddenFromCatalog" BOOLEAN NOT NULL DEFAULT false;

-- Keep every historical reference while removing the misplaced entry from new choices.
UPDATE "Chapter" ch SET "hiddenFromCatalog" = true
FROM "Subject" s
WHERE ch."subjectId" = s.id AND s.name = 'Physics' AND ch.name = 'মৌলের পর্যায়বৃত্ত ধর্ম';
