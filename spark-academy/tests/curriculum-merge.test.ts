import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import type { Actor } from "../src/lib/auth";
import { readQa } from "../src/services/qa-access";
import { getData } from "../src/services/platform";
import { curriculumSubjectsForClass } from "../src/lib/curriculum-data";

let student = "", sscBatch = "", hscBatch = "", legacyPhysics = "", sscPhysics = "", hscPhysics = "", hscPhysics2 = "", hscChemistry = "";
let sscQuestion = "", hscQuestion = "", physics2Question = "", chemistryQuestion = "", oldLessonChapter = "";
const createdChapters: string[] = [];
const token = crypto.randomUUID();
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes("/spark_test")) throw new Error("Use isolated test database");
  student = (await db.user.create({ data: { name: "Curriculum merge test", email: `${token}@example.test`, role: "STUDENT", passwordHash: "unused" } })).id;
  sscBatch = (await db.batch.create({ data: { name: `SSC merge ${token}`, className: "10" } })).id;
  hscBatch = (await db.batch.create({ data: { name: `HSC merge ${token}`, className: "12" } })).id;
  legacyPhysics = (await db.subject.upsert({ where: { name: "Physics" }, update: {}, create: { name: "Physics" } })).id;
  sscPhysics = (await db.subject.findUniqueOrThrow({ where: { name: "SSC · পদার্থবিজ্ঞান" } })).id;
  hscPhysics = (await db.subject.findUniqueOrThrow({ where: { name: "HSC · পদার্থবিজ্ঞান ১ম পত্র" } })).id;
  hscPhysics2 = (await db.subject.findUniqueOrThrow({ where: { name: "HSC · পদার্থবিজ্ঞান ২য় পত্র" } })).id;
  hscChemistry = (await db.subject.findUniqueOrThrow({ where: { name: "HSC · রসায়ন ১ম পত্র" } })).id;
  await db.enrollment.createMany({ data: [
    { userId: student, batchId: sscBatch, restrictSubjects: true, subjectIds: [legacyPhysics, sscPhysics] },
    { userId: student, batchId: hscBatch, restrictSubjects: true, subjectIds: [legacyPhysics, hscPhysics, hscPhysics2, hscChemistry] },
  ] });
  sscQuestion = (await db.anonymousQuestion.create({ data: { userId: student, batchId: sscBatch, subjectId: legacyPhysics, topic: "SSC old question", text: "Test" } })).id;
  hscQuestion = (await db.anonymousQuestion.create({ data: { userId: student, batchId: hscBatch, subjectId: legacyPhysics, topic: "HSC old question", text: "Test" } })).id;
  const chapter = async (name: string) => {
    const old = await db.chapter.findUnique({ where: { subjectId_name: { subjectId: legacyPhysics, name } } });
    if (old) return old.id;
    const created = await db.chapter.create({ data: { subjectId: legacyPhysics, name } });
    createdChapters.push(created.id);
    return created.id;
  };
  physics2Question = (await db.anonymousQuestion.create({ data: { userId: student, batchId: hscBatch, subjectId: legacyPhysics, qaChapterId: await chapter("ভৌত আলোকবিজ্ঞান"), topic: "Optics question", text: "Test" } })).id;
  chemistryQuestion = (await db.anonymousQuestion.create({ data: { userId: student, batchId: hscBatch, subjectId: legacyPhysics, qaChapterId: await chapter("মৌলের পর্যায়বৃত্ত ধর্ম"), topic: "Chemistry question", text: "Test" } })).id;
  oldLessonChapter = (await db.chapter.create({ data: { subjectId: legacyPhysics, name: `Historic lesson ${token}` } })).id;
  const newChapter = await db.chapter.findFirstOrThrow({ where: { subjectId: sscPhysics }, orderBy: { curriculumOrder: "asc" } });
  await db.lesson.createMany({ data: [oldLessonChapter, newChapter.id].map((chapterId, index) => ({ batchId: sscBatch, chapterId, title: `Lesson ${index}`, description: "", youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", order: index })) });
});
afterAll(async () => {
  await db.anonymousQuestion.deleteMany({ where: { userId: student } });
  await db.lesson.deleteMany({ where: { batchId: sscBatch } });
  if (oldLessonChapter) await db.chapter.deleteMany({ where: { id: oldLessonChapter } });
  await db.chapter.deleteMany({ where: { id: { in: createdChapters } } });
  await db.enrollment.deleteMany({ where: { userId: student } });
  await db.user.deleteMany({ where: { id: student } });
  await db.batch.deleteMany({ where: { id: { in: [sscBatch, hscBatch] } } });
  await db.$disconnect();
});

it("groups old questions under the correct batch-level subject without deleting the originals", async () => {
  const actor = { id: student, role: "STUDENT" } as Actor;
  const board = await readQa(actor, new URLSearchParams());
  expect(board.assignments.filter((item) => item.batchId === sscBatch).map((item) => item.subjectId)).toEqual([sscPhysics]);
  expect(board.assignments.filter((item) => item.batchId === hscBatch).map((item) => item.subjectId)).toEqual(expect.arrayContaining([hscPhysics, hscPhysics2, hscChemistry]));
  expect(board.assignments.filter((item) => item.batchId === hscBatch).some((item) => item.subjectId === legacyPhysics)).toBe(false);
  expect(board.subjects.some((item) => item.id === legacyPhysics)).toBe(false);
  const ssc = await readQa(actor, new URLSearchParams({ subject: sscPhysics }));
  expect(ssc.items.some((item) => item.id === sscQuestion)).toBe(true);
  expect(ssc.items.find((item) => item.id === sscQuestion)?.subject).toBe("SSC · পদার্থবিজ্ঞান");
  expect(ssc.items.some((item) => item.id === hscQuestion)).toBe(false);
  const hsc = await readQa(actor, new URLSearchParams({ subject: hscPhysics }));
  expect(hsc.items.some((item) => item.id === hscQuestion)).toBe(true);
  expect(hsc.items.some((item) => item.id === sscQuestion)).toBe(false);
  expect(hsc.items.some((item) => item.id === physics2Question || item.id === chemistryQuestion)).toBe(false);
  const hscSecond = await readQa(actor, new URLSearchParams({ subject: hscPhysics2 }));
  expect(hscSecond.items.some((item) => item.id === physics2Question)).toBe(true);
  expect(hscSecond.items.find((item) => item.id === physics2Question)?.subject).toBe("HSC · পদার্থবিজ্ঞান ২য় পত্র");
  expect(hscSecond.items.some((item) => item.id === chemistryQuestion)).toBe(false);
  const chemistry = await readQa(actor, new URLSearchParams({ subject: hscChemistry }));
  expect(chemistry.items.some((item) => item.id === chemistryQuestion)).toBe(true);
  expect(chemistry.items.find((item) => item.id === chemistryQuestion)?.subject).toBe("HSC · রসায়ন ১ম পত্র");
  expect(await db.anonymousQuestion.count({ where: { id: { in: [sscQuestion, hscQuestion] }, subjectId: legacyPhysics } })).toBe(2);
});

it("lists curriculum subjects by batch and keeps unrelated subjects available", async () => {
  const subjects = [
    { name: "Physics", curriculumLevel: null },
    { name: "English", curriculumLevel: null },
    { name: "SSC · পদার্থবিজ্ঞান", curriculumLevel: "SSC" },
    { name: "HSC · পদার্থবিজ্ঞান ১ম পত্র", curriculumLevel: "HSC" },
    { name: "Math", curriculumLevel: null },
    { name: "HSC · উচ্চতর গণিত ১ম পত্র", curriculumLevel: "HSC" },
  ];
  expect(curriculumSubjectsForClass(subjects, "10").map((item) => item.name)).toEqual(["English", "SSC · পদার্থবিজ্ঞান", "Math"]);
  expect(curriculumSubjectsForClass(subjects, "12").map((item) => item.name)).toEqual(["English", "HSC · পদার্থবিজ্ঞান ১ম পত্র", "HSC · উচ্চতর গণিত ১ম পত্র"]);
  expect(curriculumSubjectsForClass(subjects, "Test").map((item) => item.name)).toEqual(["Physics", "English", "Math"]);
  const adminSubjects = await getData({ id: "admin", role: "ADMIN" } as Actor, "subjects", new URLSearchParams({ q: "Physics" })) as { name: string }[];
  expect(adminSubjects.some((item) => item.name === "Physics")).toBe(false);
});

it("combines old and current SSC lessons under one subject in the student's progress", async () => {
  const progress = await getData({ id: student, role: "STUDENT" } as Actor, "progress", new URLSearchParams()) as { subject: string; total: number }[];
  expect(progress.filter((item) => item.subject === "SSC · পদার্থবিজ্ঞান")).toMatchObject([{ total: 2 }]);
  expect(progress.some((item) => item.subject === "Physics")).toBe(false);
});
