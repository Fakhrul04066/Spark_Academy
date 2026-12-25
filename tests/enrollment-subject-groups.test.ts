import { describe, expect, it } from "vitest";
import { enrollmentSubjectGroups, selectedEnrollmentSubjectIds } from "../src/lib/enrollment-subject-groups";

const subjects = [
  { id: "p1", name: "HSC · পদার্থবিজ্ঞান ১ম পত্র", curriculumLevel: "HSC" },
  { id: "p2", name: "HSC · পদার্থবিজ্ঞান ২য় পত্র", curriculumLevel: "HSC" },
  { id: "sp", name: "SSC · পদার্থবিজ্ঞান", curriculumLevel: "SSC" },
  { id: "legacy", name: "Physics" },
  { id: "math", name: "General Math" },
  { id: "science", name: "General Science" },
  { id: "english", name: "English" },
];

describe("enrollment subject groups", () => {
  it("groups HSC papers under one name and excludes HSC general subjects", () => {
    const groups = enrollmentSubjectGroups(subjects, "12");
    expect(groups.map((group) => group.label)).toEqual(["Physics", "English"]);
    expect(groups[0].ids).toEqual(["p1", "p2"]);
    expect(groups[0].legacyIds).toEqual(["legacy"]);
    expect(enrollmentSubjectGroups(subjects, "10").map((group) => group.label)).toContain("General Math");
  });
  it("preserves existing partial and hidden selections until explicitly changed", () => {
    const groups = enrollmentSubjectGroups(subjects, "12");
    expect(selectedEnrollmentSubjectIds(groups, ["p1", "legacy", "math"], false, {})).toEqual(["math", "p1", "legacy"]);
    expect(selectedEnrollmentSubjectIds(groups, ["p1", "legacy", "math"], false, { Physics: true })).toEqual(["math", "p1", "p2", "legacy"]);
    expect(selectedEnrollmentSubjectIds(groups, ["p1", "legacy", "math"], false, { Physics: false })).toEqual(["math"]);
  });
});
