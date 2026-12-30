import { enrollmentSubjectGroups } from "./enrollment-subject-groups";

type Chapter = { id: string; name: string; hiddenFromCatalog?: boolean };
type Subject = { id: string; name: string; curriculumLevel?: string | null; chapters: Chapter[] };
type ResourceGroup = { label: string; chapters: { id: string; name: string }[] };

export function resourceSubjectGroups(subjects: Subject[], className: string, retainedChapterId?: string): ResourceGroup[] {
  return enrollmentSubjectGroups(subjects, className).map((group) => {
    const chapters: ResourceGroup["chapters"] = [];
    const canonicalNames = new Set(subjects.filter((subject) => group.ids.includes(subject.id)).flatMap((subject) => subject.chapters.filter((chapter) => !chapter.hiddenFromCatalog).map((chapter) => chapter.name)));
    for (const subjectId of [...group.ids, ...group.legacyIds]) {
      const subject = subjects.find((item) => item.id === subjectId);
      if (!subject) continue;
      const paper = subject.name.match(/(১ম পত্র|২য় পত্র)$/)?.[1];
      for (const chapter of subject.chapters) {
        if (chapter.id !== retainedChapterId && (chapter.hiddenFromCatalog || (group.legacyIds.includes(subject.id) && canonicalNames.has(chapter.name)))) continue;
        chapters.push({ id: chapter.id, name: paper ? `${paper} · ${chapter.name}` : chapter.name });
      }
    }
    return { label: group.label, chapters };
  });
}

export function revisionSubjectGroups(subjects: Subject[], classNames: string[], retainedChapterId?: string): ResourceGroup[] {
  const groups = new Map<string, ResourceGroup>();
  for (const className of new Set(classNames.length ? classNames : [""])) {
    for (const group of resourceSubjectGroups(subjects, className, retainedChapterId)) {
      const existing = groups.get(group.label) ?? { label: group.label, chapters: [] };
      const seen = new Set(existing.chapters.map((chapter) => chapter.id));
      for (const chapter of group.chapters) if (!seen.has(chapter.id)) { existing.chapters.push(chapter); seen.add(chapter.id); }
      groups.set(group.label, existing);
    }
  }
  const english = subjects.find((subject) => subject.name === "English");
  if (english) {
    const names = ["Grammar", "Passage/Written Part"];
    const chapters = names.flatMap((name) => english.chapters.filter((chapter) => chapter.name === name).map(({ id, name }) => ({ id, name })));
    if (chapters.length) groups.set("English", { label: "English", chapters });
  }
  return [...groups.values()].filter((group) => group.chapters.length > 0);
}
