import { curriculumLevelForClass, curriculumSubjectsForClass, legacySourcesForSubject } from "./curriculum-data";

type Subject = { id: string; name: string; curriculumLevel?: string | null };
export type SubjectGroup = { label: string; ids: string[]; legacyIds: string[] };

const names: Record<string, string> = {
  "পদার্থবিজ্ঞান": "Physics", "রসায়ন": "Chemistry", "জীববিজ্ঞান": "Biology",
  "সাধারণ গণিত": "General Math", "উচ্চতর গণিত": "Higher Math", "তথ্য ও যোগাযোগ প্রযুক্তি": "ICT",
};

export function enrollmentSubjectGroups(subjects: Subject[], className: string): SubjectGroup[] {
  const groups = new Map<string, SubjectGroup>();
  for (const subject of curriculumSubjectsForClass(subjects, className)) {
    const name = subject.name.replace(/^(SSC|HSC) · /, "").replace(/ (১ম পত্র|২য় পত্র)$/, "");
    const label = names[name] ?? name;
    if (curriculumLevelForClass(className) === "HSC" && ["General Math", "General Science"].includes(label)) continue;
    const group = groups.get(label) ?? { label, ids: [], legacyIds: [] };
    group.ids.push(subject.id);
    const legacy = legacySourcesForSubject(subject.name);
    for (const old of subjects) if (legacy.includes(old.name) && !group.legacyIds.includes(old.id)) group.legacyIds.push(old.id);
    groups.set(label, group);
  }
  return [...groups.values()];
}

export function selectedEnrollmentSubjectIds(groups: SubjectGroup[], existing: string[], unrestricted: boolean, overrides: Record<string, boolean>): string[] {
  const managed = new Set(groups.flatMap((group) => [...group.ids, ...group.legacyIds]));
  const selected = new Set(existing.filter((id) => !managed.has(id)));
  for (const group of groups) {
    const previous = [...group.ids, ...group.legacyIds].filter((id) => existing.includes(id));
    const checked = overrides[group.label] ?? (unrestricted || previous.length > 0);
    if (checked) for (const id of overrides[group.label] === true || unrestricted ? [...group.ids, ...previous] : previous) selected.add(id);
  }
  return [...selected];
}
