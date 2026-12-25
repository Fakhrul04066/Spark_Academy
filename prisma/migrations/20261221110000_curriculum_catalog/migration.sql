BEGIN;
ALTER TABLE "Subject" ADD COLUMN "curriculumLevel" TEXT, ADD COLUMN "curriculumOrder" INTEGER;
ALTER TABLE "Chapter" ADD COLUMN "curriculumOrder" INTEGER;
CREATE TEMP TABLE curriculum_subjects (id TEXT, name TEXT, level TEXT, position INTEGER) ON COMMIT DROP;
INSERT INTO curriculum_subjects VALUES
('curriculum-subject-1', 'SSC · পদার্থবিজ্ঞান', 'SSC', 1),
('curriculum-subject-2', 'SSC · রসায়ন', 'SSC', 2),
('curriculum-subject-3', 'SSC · জীববিজ্ঞান', 'SSC', 3),
('curriculum-subject-4', 'SSC · সাধারণ গণিত', 'SSC', 4),
('curriculum-subject-5', 'SSC · উচ্চতর গণিত', 'SSC', 5),
('curriculum-subject-6', 'HSC · পদার্থবিজ্ঞান ১ম পত্র', 'HSC', 6),
('curriculum-subject-7', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'HSC', 7),
('curriculum-subject-8', 'HSC · রসায়ন ১ম পত্র', 'HSC', 8),
('curriculum-subject-9', 'HSC · রসায়ন ২য় পত্র', 'HSC', 9),
('curriculum-subject-10', 'HSC · জীববিজ্ঞান ১ম পত্র', 'HSC', 10),
('curriculum-subject-11', 'HSC · জীববিজ্ঞান ২য় পত্র', 'HSC', 11),
('curriculum-subject-12', 'HSC · উচ্চতর গণিত ১ম পত্র', 'HSC', 12),
('curriculum-subject-13', 'HSC · উচ্চতর গণিত ২য় পত্র', 'HSC', 13),
('curriculum-subject-14', 'HSC · তথ্য ও যোগাযোগ প্রযুক্তি', 'HSC', 14);
INSERT INTO "Subject" (id, name, "curriculumLevel", "curriculumOrder")
  SELECT id, name, level, position FROM curriculum_subjects ON CONFLICT (name) DO NOTHING;
UPDATE "Subject" s SET "curriculumLevel" = c.level, "curriculumOrder" = c.position FROM curriculum_subjects c WHERE s.name = c.name;
-- Correct the misplaced chemistry chapter only when no existing records refer to it.
UPDATE "Chapter" ch SET "subjectId" = target.id, name = 'মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন', "curriculumOrder" = 3
 FROM "Subject" old, "Subject" target
 WHERE ch."subjectId" = old.id AND old.name = 'Physics' AND ch.name = 'মৌলের পর্যায়বৃত্ত ধর্ম'
 AND target.name = 'HSC · রসায়ন ১ম পত্র'
 AND NOT EXISTS (SELECT 1 FROM "Chapter" other WHERE other."subjectId" = target.id AND other.name = 'মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন')
 AND NOT EXISTS (SELECT 1 FROM "Lesson" x WHERE x."chapterId" = ch.id)
 AND NOT EXISTS (SELECT 1 FROM "Exam" x WHERE x."chapterId" = ch.id)
 AND NOT EXISTS (SELECT 1 FROM "LearningResource" x WHERE x."chapterId" = ch.id)
 AND NOT EXISTS (SELECT 1 FROM "RevisionTopic" x WHERE x."chapterId" = ch.id)
 AND NOT EXISTS (SELECT 1 FROM "AnonymousQuestion" x WHERE x."qaChapterId" = ch.id);
CREATE TEMP TABLE curriculum_chapters (id TEXT, subject_name TEXT, name TEXT, position INTEGER) ON COMMIT DROP;
INSERT INTO curriculum_chapters VALUES
('curriculum-chapter-1-1', 'SSC · পদার্থবিজ্ঞান', 'ভৌত রাশি এবং পরিমাপ', 1),
('curriculum-chapter-1-2', 'SSC · পদার্থবিজ্ঞান', 'গতি', 2),
('curriculum-chapter-1-3', 'SSC · পদার্থবিজ্ঞান', 'বল', 3),
('curriculum-chapter-1-4', 'SSC · পদার্থবিজ্ঞান', 'কাজ, ক্ষমতা ও শক্তি', 4),
('curriculum-chapter-1-5', 'SSC · পদার্থবিজ্ঞান', 'পদার্থের অবস্থা ও চাপ', 5),
('curriculum-chapter-1-6', 'SSC · পদার্থবিজ্ঞান', 'বস্তুর উপর তাপের প্রভাব', 6),
('curriculum-chapter-1-7', 'SSC · পদার্থবিজ্ঞান', 'তরঙ্গ ও শব্দ', 7),
('curriculum-chapter-1-8', 'SSC · পদার্থবিজ্ঞান', 'আলোর প্রতিফলন', 8),
('curriculum-chapter-1-9', 'SSC · পদার্থবিজ্ঞান', 'আলোর প্রতিসরণ', 9),
('curriculum-chapter-1-10', 'SSC · পদার্থবিজ্ঞান', 'স্থির বিদ্যুৎ', 10),
('curriculum-chapter-1-11', 'SSC · পদার্থবিজ্ঞান', 'চল বিদ্যুৎ', 11),
('curriculum-chapter-1-12', 'SSC · পদার্থবিজ্ঞান', 'বিদ্যুতের চৌম্বক ক্রিয়া', 12),
('curriculum-chapter-1-13', 'SSC · পদার্থবিজ্ঞান', 'আধুনিক পদার্থবিজ্ঞান ও ইলেকট্রনিক্স', 13),
('curriculum-chapter-1-14', 'SSC · পদার্থবিজ্ঞান', 'জীবন বাঁচাতে পদার্থবিজ্ঞান', 14),
('curriculum-chapter-2-1', 'SSC · রসায়ন', 'রসায়নের ধারণা', 1),
('curriculum-chapter-2-2', 'SSC · রসায়ন', 'পদার্থের অবস্থা', 2),
('curriculum-chapter-2-3', 'SSC · রসায়ন', 'পদার্থের গঠন', 3),
('curriculum-chapter-2-4', 'SSC · রসায়ন', 'পর্যায় সারণি', 4),
('curriculum-chapter-2-5', 'SSC · রসায়ন', 'রাসায়নিক বন্ধন', 5),
('curriculum-chapter-2-6', 'SSC · রসায়ন', 'মোলের ধারণা ও রাসায়নিক গণনা', 6),
('curriculum-chapter-2-7', 'SSC · রসায়ন', 'রাসায়নিক বিক্রিয়া', 7),
('curriculum-chapter-2-8', 'SSC · রসায়ন', 'রসায়ন ও শক্তি', 8),
('curriculum-chapter-2-9', 'SSC · রসায়ন', 'এসিড-ক্ষারক সমতা', 9),
('curriculum-chapter-2-10', 'SSC · রসায়ন', 'খনিজ সম্পদ: ধাতু-অধাতু', 10),
('curriculum-chapter-2-11', 'SSC · রসায়ন', 'খনিজ সম্পদ: জীবাশ্ম', 11),
('curriculum-chapter-2-12', 'SSC · রসায়ন', 'আমাদের জীবনে রসায়ন', 12),
('curriculum-chapter-3-1', 'SSC · জীববিজ্ঞান', 'জীবন পাঠ', 1),
('curriculum-chapter-3-2', 'SSC · জীববিজ্ঞান', 'জীবকোষ ও টিস্যু', 2),
('curriculum-chapter-3-3', 'SSC · জীববিজ্ঞান', 'কোষ বিভাজন', 3),
('curriculum-chapter-3-4', 'SSC · জীববিজ্ঞান', 'জীবনীশক্তি', 4),
('curriculum-chapter-3-5', 'SSC · জীববিজ্ঞান', 'খাদ্য, পুষ্টি এবং পরিপাক', 5),
('curriculum-chapter-3-6', 'SSC · জীববিজ্ঞান', 'জীবে পরিবহন', 6),
('curriculum-chapter-3-7', 'SSC · জীববিজ্ঞান', 'গ্যাসীয় বিনিময়', 7),
('curriculum-chapter-3-8', 'SSC · জীববিজ্ঞান', 'রেচন প্রক্রিয়া', 8),
('curriculum-chapter-3-9', 'SSC · জীববিজ্ঞান', 'দৃঢ়তা প্রদান ও চলন', 9),
('curriculum-chapter-3-10', 'SSC · জীববিজ্ঞান', 'সমন্বয়', 10),
('curriculum-chapter-3-11', 'SSC · জীববিজ্ঞান', 'জীবের প্রজনন', 11),
('curriculum-chapter-3-12', 'SSC · জীববিজ্ঞান', 'জীবের বংশগতি ও বিবর্তন', 12),
('curriculum-chapter-3-13', 'SSC · জীববিজ্ঞান', 'জীবের পরিবেশ', 13),
('curriculum-chapter-3-14', 'SSC · জীববিজ্ঞান', 'জীবপ্রযুক্তি', 14),
('curriculum-chapter-4-1', 'SSC · সাধারণ গণিত', 'বাস্তব সংখ্যা', 1),
('curriculum-chapter-4-2', 'SSC · সাধারণ গণিত', 'সেট ও ফাংশন', 2),
('curriculum-chapter-4-3', 'SSC · সাধারণ গণিত', 'বীজগাণিতিক রাশি', 3),
('curriculum-chapter-4-4', 'SSC · সাধারণ গণিত', 'সূচক ও লগারিদম', 4),
('curriculum-chapter-4-5', 'SSC · সাধারণ গণিত', 'এক চলকবিশিষ্ট সমীকরণ', 5),
('curriculum-chapter-4-6', 'SSC · সাধারণ গণিত', 'রেখা, কোণ ও ত্রিভুজ', 6),
('curriculum-chapter-4-7', 'SSC · সাধারণ গণিত', 'ব্যবহারিক জ্যামিতি', 7),
('curriculum-chapter-4-8', 'SSC · সাধারণ গণিত', 'বৃত্ত', 8),
('curriculum-chapter-4-9', 'SSC · সাধারণ গণিত', 'ত্রিকোণমিতিক অনুপাত', 9),
('curriculum-chapter-4-10', 'SSC · সাধারণ গণিত', 'দূরত্ব ও উচ্চতা', 10),
('curriculum-chapter-4-11', 'SSC · সাধারণ গণিত', 'বীজগাণিতিক অনুপাত ও সমানুপাত', 11),
('curriculum-chapter-4-12', 'SSC · সাধারণ গণিত', 'দুই চলকবিশিষ্ট সরল সহসমীকরণ', 12),
('curriculum-chapter-4-13', 'SSC · সাধারণ গণিত', 'সসীম ধারা', 13),
('curriculum-chapter-4-14', 'SSC · সাধারণ গণিত', 'অনুপাত, সদৃশতা ও প্রতিসমতা', 14),
('curriculum-chapter-4-15', 'SSC · সাধারণ গণিত', 'ক্ষেত্রফল সম্পর্কিত উপপাদ্য ও সম্পাদ্য', 15),
('curriculum-chapter-4-16', 'SSC · সাধারণ গণিত', 'পরিমিতি', 16),
('curriculum-chapter-4-17', 'SSC · সাধারণ গণিত', 'পরিসংখ্যান', 17),
('curriculum-chapter-5-1', 'SSC · উচ্চতর গণিত', 'সেট ও ফাংশন', 1),
('curriculum-chapter-5-2', 'SSC · উচ্চতর গণিত', 'বীজগাণিতিক রাশি', 2),
('curriculum-chapter-5-3', 'SSC · উচ্চতর গণিত', 'জ্যামিতি', 3),
('curriculum-chapter-5-4', 'SSC · উচ্চতর গণিত', 'জ্যামিতিক অঙ্কন', 4),
('curriculum-chapter-5-5', 'SSC · উচ্চতর গণিত', 'সমীকরণ', 5),
('curriculum-chapter-5-6', 'SSC · উচ্চতর গণিত', 'অসমতা', 6),
('curriculum-chapter-5-7', 'SSC · উচ্চতর গণিত', 'অসীম ধারা', 7),
('curriculum-chapter-5-8', 'SSC · উচ্চতর গণিত', 'ত্রিকোণমিতি', 8),
('curriculum-chapter-5-9', 'SSC · উচ্চতর গণিত', 'সূচকীয় ও লগারিদমীয় ফাংশন', 9),
('curriculum-chapter-5-10', 'SSC · উচ্চতর গণিত', 'দ্বিপদী বিস্তৃতি', 10),
('curriculum-chapter-5-11', 'SSC · উচ্চতর গণিত', 'স্থানাঙ্ক জ্যামিতি', 11),
('curriculum-chapter-5-12', 'SSC · উচ্চতর গণিত', 'সমতলীয় ভেক্টর', 12),
('curriculum-chapter-5-13', 'SSC · উচ্চতর গণিত', 'ঘন জ্যামিতি', 13),
('curriculum-chapter-5-14', 'SSC · উচ্চতর গণিত', 'সম্ভাবনা', 14),
('curriculum-chapter-6-1', 'HSC · পদার্থবিজ্ঞান ১ম পত্র', 'ভৌতজগৎ ও পরিমাপ', 1),
('curriculum-chapter-6-2', 'HSC · পদার্থবিজ্ঞান ১ম পত্র', 'ভেক্টর', 2),
('curriculum-chapter-6-3', 'HSC · পদার্থবিজ্ঞান ১ম পত্র', 'গতিবিদ্যা', 3),
('curriculum-chapter-6-4', 'HSC · পদার্থবিজ্ঞান ১ম পত্র', 'নিউটনিয়ান বলবিদ্যা', 4),
('curriculum-chapter-6-5', 'HSC · পদার্থবিজ্ঞান ১ম পত্র', 'কাজ, শক্তি ও ক্ষমতা', 5),
('curriculum-chapter-6-6', 'HSC · পদার্থবিজ্ঞান ১ম পত্র', 'মহাকর্ষ ও অভিকর্ষ', 6),
('curriculum-chapter-6-7', 'HSC · পদার্থবিজ্ঞান ১ম পত্র', 'পদার্থের গাঠনিক ধর্ম', 7),
('curriculum-chapter-6-8', 'HSC · পদার্থবিজ্ঞান ১ম পত্র', 'পর্যাবৃত্ত গতি', 8),
('curriculum-chapter-6-9', 'HSC · পদার্থবিজ্ঞান ১ম পত্র', 'তরঙ্গ', 9),
('curriculum-chapter-6-10', 'HSC · পদার্থবিজ্ঞান ১ম পত্র', 'আদর্শ গ্যাস ও গ্যাসের গতিতত্ত্ব', 10),
('curriculum-chapter-7-1', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'তাপগতিবিদ্যা', 1),
('curriculum-chapter-7-2', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'স্থির তড়িৎ', 2),
('curriculum-chapter-7-3', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'চল তড়িৎ', 3),
('curriculum-chapter-7-4', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'তড়িৎ প্রবাহের চৌম্বক ক্রিয়া ও চুমকত্ব', 4),
('curriculum-chapter-7-5', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'তাড়িতচৌম্বক আবেশ ও পরিবর্তী প্রবাহ', 5),
('curriculum-chapter-7-6', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'জ্যামিতিক আলোকবিজ্ঞান', 6),
('curriculum-chapter-7-7', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'ভৌত আলোকবিজ্ঞান', 7),
('curriculum-chapter-7-8', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'আধুনিক পদার্থবিজ্ঞানের সূচনা', 8),
('curriculum-chapter-7-9', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'পরমাণুর মডেল ও নিউক্লিয়ার পদার্থবিজ্ঞান', 9),
('curriculum-chapter-7-10', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'সেমিকন্ডাক্টর ও ইলেকট্রনিক্স', 10),
('curriculum-chapter-7-11', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'জ্যোতির্বিজ্ঞান', 11),
('curriculum-chapter-8-1', 'HSC · রসায়ন ১ম পত্র', 'ল্যাবরেটরির নিরাপদ ব্যবহার', 1),
('curriculum-chapter-8-2', 'HSC · রসায়ন ১ম পত্র', 'গুণগত রসায়ন', 2),
('curriculum-chapter-8-3', 'HSC · রসায়ন ১ম পত্র', 'মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন', 3),
('curriculum-chapter-8-4', 'HSC · রসায়ন ১ম পত্র', 'রাসায়নিক পরিবর্তন', 4),
('curriculum-chapter-8-5', 'HSC · রসায়ন ১ম পত্র', 'কর্মমুখী রসায়ন', 5),
('curriculum-chapter-9-1', 'HSC · রসায়ন ২য় পত্র', 'পরিবেশ রসায়ন', 1),
('curriculum-chapter-9-2', 'HSC · রসায়ন ২য় পত্র', 'জৈব রসায়ন', 2),
('curriculum-chapter-9-3', 'HSC · রসায়ন ২য় পত্র', 'পরিমাণগত রসায়ন', 3),
('curriculum-chapter-9-4', 'HSC · রসায়ন ২য় পত্র', 'তড়িৎ রসায়ন', 4),
('curriculum-chapter-9-5', 'HSC · রসায়ন ২য় পত্র', 'অর্থনৈতিক রসায়ন', 5),
('curriculum-chapter-10-1', 'HSC · জীববিজ্ঞান ১ম পত্র', 'কোষ ও এর গঠন', 1),
('curriculum-chapter-10-2', 'HSC · জীববিজ্ঞান ১ম পত্র', 'কোষ বিভাজন', 2),
('curriculum-chapter-10-3', 'HSC · জীববিজ্ঞান ১ম পত্র', 'কোষ রসায়ন', 3),
('curriculum-chapter-10-4', 'HSC · জীববিজ্ঞান ১ম পত্র', 'অণুজীব', 4),
('curriculum-chapter-10-5', 'HSC · জীববিজ্ঞান ১ম পত্র', 'শৈবাল ও ছত্রাক', 5),
('curriculum-chapter-10-6', 'HSC · জীববিজ্ঞান ১ম পত্র', 'ব্রায়োফাইটা ও টেরিডোফাইটা', 6),
('curriculum-chapter-10-7', 'HSC · জীববিজ্ঞান ১ম পত্র', 'নগ্নবীজী ও আবৃতবীজী উদ্ভিদ', 7),
('curriculum-chapter-10-8', 'HSC · জীববিজ্ঞান ১ম পত্র', 'টিস্যু ও টিস্যুতন্ত্র', 8),
('curriculum-chapter-10-9', 'HSC · জীববিজ্ঞান ১ম পত্র', 'উদ্ভিদ শারীরতত্ত্ব', 9),
('curriculum-chapter-10-10', 'HSC · জীববিজ্ঞান ১ম পত্র', 'উদ্ভিদ প্রজনন', 10),
('curriculum-chapter-10-11', 'HSC · জীববিজ্ঞান ১ম পত্র', 'জীবপ্রযুক্তি', 11),
('curriculum-chapter-10-12', 'HSC · জীববিজ্ঞান ১ম পত্র', 'জীবের পরিবেশ, বিস্তার ও সংরক্ষণ', 12),
('curriculum-chapter-11-1', 'HSC · জীববিজ্ঞান ২য় পত্র', 'প্রাণীর বিভিন্নতা ও শ্রেণিবিন্যাস', 1),
('curriculum-chapter-11-2', 'HSC · জীববিজ্ঞান ২য় পত্র', 'প্রাণীর পরিচিতি', 2),
('curriculum-chapter-11-3', 'HSC · জীববিজ্ঞান ২য় পত্র', 'মানব শারীরতত্ত্ব: পরিপাক ও শোষণ', 3),
('curriculum-chapter-11-4', 'HSC · জীববিজ্ঞান ২য় পত্র', 'মানব শারীরতত্ত্ব: রক্ত ও সঞ্চালন', 4),
('curriculum-chapter-11-5', 'HSC · জীববিজ্ঞান ২য় পত্র', 'মানব শারীরতত্ত্ব: শ্বসন ও শ্বাসক্রিয়া', 5),
('curriculum-chapter-11-6', 'HSC · জীববিজ্ঞান ২য় পত্র', 'মানব শারীরতত্ত্ব: বর্জ্য ও নিষ্কাশন', 6),
('curriculum-chapter-11-7', 'HSC · জীববিজ্ঞান ২য় পত্র', 'মানব শারীরতত্ত্ব: চলন ও অঙ্গচালনা', 7),
('curriculum-chapter-11-8', 'HSC · জীববিজ্ঞান ২য় পত্র', 'মানব শারীরতত্ত্ব: সমন্বয় ও নিয়ন্ত্রণ', 8),
('curriculum-chapter-11-9', 'HSC · জীববিজ্ঞান ২য় পত্র', 'মানব জীবনের ধারাবাহিকতা', 9),
('curriculum-chapter-11-10', 'HSC · জীববিজ্ঞান ২য় পত্র', 'মানবদেহের প্রতিরক্ষা', 10),
('curriculum-chapter-11-11', 'HSC · জীববিজ্ঞান ২য় পত্র', 'জিনতত্ত্ব ও বিবর্তন', 11),
('curriculum-chapter-11-12', 'HSC · জীববিজ্ঞান ২য় পত্র', 'প্রাণীর আচরণ', 12),
('curriculum-chapter-12-1', 'HSC · উচ্চতর গণিত ১ম পত্র', 'ম্যাট্রিক্স ও নির্ণায়ক', 1),
('curriculum-chapter-12-2', 'HSC · উচ্চতর গণিত ১ম পত্র', 'ভেক্টর', 2),
('curriculum-chapter-12-3', 'HSC · উচ্চতর গণিত ১ম পত্র', 'সরলরেখা', 3),
('curriculum-chapter-12-4', 'HSC · উচ্চতর গণিত ১ম পত্র', 'বৃত্ত', 4),
('curriculum-chapter-12-5', 'HSC · উচ্চতর গণিত ১ম পত্র', 'বিন্যাস ও সমাবেশ', 5),
('curriculum-chapter-12-6', 'HSC · উচ্চতর গণিত ১ম পত্র', 'ত্রিকোণমিতিক অনুপাত', 6),
('curriculum-chapter-12-7', 'HSC · উচ্চতর গণিত ১ম পত্র', 'সংযুক্ত কোণের ত্রিকোণমিতিক অনুপাত', 7),
('curriculum-chapter-12-8', 'HSC · উচ্চতর গণিত ১ম পত্র', 'ফাংশন ও ফাংশনের লেখচিত্র', 8),
('curriculum-chapter-12-9', 'HSC · উচ্চতর গণিত ১ম পত্র', 'অন্তরীকরণ', 9),
('curriculum-chapter-12-10', 'HSC · উচ্চতর গণিত ১ম পত্র', 'যোগজীকরণ', 10),
('curriculum-chapter-13-1', 'HSC · উচ্চতর গণিত ২য় পত্র', 'বাস্তব সংখ্যা ও অসমতা', 1),
('curriculum-chapter-13-2', 'HSC · উচ্চতর গণিত ২য় পত্র', 'যোগাশ্রয়ী প্রোগ্রাম', 2),
('curriculum-chapter-13-3', 'HSC · উচ্চতর গণিত ২য় পত্র', 'জটিল সংখ্যা', 3),
('curriculum-chapter-13-4', 'HSC · উচ্চতর গণিত ২য় পত্র', 'বহুপদী ও বহুপদী সমীকরণ', 4),
('curriculum-chapter-13-5', 'HSC · উচ্চতর গণিত ২য় পত্র', 'দ্বিপদী বিস্তৃতি', 5),
('curriculum-chapter-13-6', 'HSC · উচ্চতর গণিত ২য় পত্র', 'কণিক', 6),
('curriculum-chapter-13-7', 'HSC · উচ্চতর গণিত ২য় পত্র', 'বিপরীত ত্রিকোণমিতিক ফাংশন ও ত্রিকোণমিতিক সমীকরণ', 7),
('curriculum-chapter-13-8', 'HSC · উচ্চতর গণিত ২য় পত্র', 'স্থিতিবিদ্যা', 8),
('curriculum-chapter-13-9', 'HSC · উচ্চতর গণিত ২য় পত্র', 'সমতলে বস্তুকণার গতি', 9),
('curriculum-chapter-13-10', 'HSC · উচ্চতর গণিত ২য় পত্র', 'বিস্তার পরিমাপ ও সম্ভাবনা', 10),
('curriculum-chapter-14-1', 'HSC · তথ্য ও যোগাযোগ প্রযুক্তি', 'তথ্য ও যোগাযোগ প্রযুক্তি: বিশ্ব ও বাংলাদেশ প্রেক্ষিত', 1),
('curriculum-chapter-14-2', 'HSC · তথ্য ও যোগাযোগ প্রযুক্তি', 'কমিউনিকেশন সিস্টেমস ও নেটওয়ার্কিং', 2),
('curriculum-chapter-14-3', 'HSC · তথ্য ও যোগাযোগ প্রযুক্তি', 'সংখ্যা পদ্ধতি ও ডিজিটাল ডিভাইস', 3),
('curriculum-chapter-14-4', 'HSC · তথ্য ও যোগাযোগ প্রযুক্তি', 'ওয়েব ডিজাইন পরিচিতি এবং HTML', 4),
('curriculum-chapter-14-5', 'HSC · তথ্য ও যোগাযোগ প্রযুক্তি', 'প্রোগ্রামিং ভাষা', 5),
('curriculum-chapter-14-6', 'HSC · তথ্য ও যোগাযোগ প্রযুক্তি', 'ডেটাবেজ ম্যানেজমেন্ট সিস্টেম', 6);
INSERT INTO "Chapter" (id, name, "subjectId", "curriculumOrder")
  SELECT c.id, c.name, s.id, c.position FROM curriculum_chapters c JOIN "Subject" s ON s.name = c.subject_name
  ON CONFLICT ("subjectId", name) DO NOTHING;
UPDATE "Chapter" ch SET "curriculumOrder" = c.position FROM curriculum_chapters c JOIN "Subject" s ON s.name = c.subject_name WHERE ch."subjectId" = s.id AND ch.name = c.name;
CREATE TEMP TABLE curriculum_mapping (old_name TEXT, new_name TEXT, level TEXT) ON COMMIT DROP;
INSERT INTO curriculum_mapping VALUES
('Physics', 'SSC · পদার্থবিজ্ঞান', 'SSC'),
('Chemistry', 'SSC · রসায়ন', 'SSC'),
('Biology', 'SSC · জীববিজ্ঞান', 'SSC'),
('General Math', 'SSC · সাধারণ গণিত', 'SSC'),
('Math', 'SSC · সাধারণ গণিত', 'SSC'),
('Higher Math', 'SSC · উচ্চতর গণিত', 'SSC'),
('Physics', 'HSC · পদার্থবিজ্ঞান ১ম পত্র', 'HSC'),
('Physics', 'HSC · পদার্থবিজ্ঞান ২য় পত্র', 'HSC'),
('Chemistry', 'HSC · রসায়ন ১ম পত্র', 'HSC'),
('Chemistry', 'HSC · রসায়ন ২য় পত্র', 'HSC'),
('Biology', 'HSC · জীববিজ্ঞান ১ম পত্র', 'HSC'),
('Biology', 'HSC · জীববিজ্ঞান ২য় পত্র', 'HSC'),
('Higher Math', 'HSC · উচ্চতর গণিত ১ম পত্র', 'HSC'),
('Higher Math', 'HSC · উচ্চতর গণিত ২য় পত্র', 'HSC'),
('ICT', 'HSC · তথ্য ও যোগাযোগ প্রযুক্তি', 'HSC');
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
COMMIT;
