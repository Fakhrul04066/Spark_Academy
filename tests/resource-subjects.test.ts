import { describe, expect, it } from "vitest";
import { resourceSubjectGroups, revisionSubjectGroups } from "../src/lib/resource-subjects";

const subjects = [
  { id: "p1", name: "HSC · পদার্থবিজ্ঞান ১ম পত্র", curriculumLevel: "HSC", chapters: [{ id: "p1c", name: "ভেক্টর" }] },
  { id: "p2", name: "HSC · পদার্থবিজ্ঞান ২য় পত্র", curriculumLevel: "HSC", chapters: [{ id: "p2c", name: "তাপগতিবিদ্যা" }] },
  { id: "ssc", name: "SSC · পদার্থবিজ্ঞান", curriculumLevel: "SSC", chapters: [{ id: "ssc-c", name: "গতি" }] },
  { id: "legacy", name: "Physics", chapters: [{ id: "old", name: "ভেক্টর" }, { id: "unique", name: "Old chapter" }, { id: "hidden", name: "Hidden", hiddenFromCatalog: true }] },
  { id: "chem", name: "HSC · রসায়ন ১ম পত্র", curriculumLevel: "HSC", chapters: [{ id: "chem-c", name: "রসায়ন" }] },
  { id: "gm", name: "General Math", chapters: [] },
];

describe("resource subject and chapter choices", () => {
  it("shows only the batch curriculum, grouped by subject with both papers", () => {
    const groups = resourceSubjectGroups(subjects, "12");
    expect(groups.map((group) => group.label)).toEqual(["Physics", "Chemistry"]);
    expect(groups[0].chapters).toEqual([{ id: "p1c", name: "১ম পত্র · ভেক্টর" }, { id: "p2c", name: "২য় পত্র · তাপগতিবিদ্যা" }, { id: "unique", name: "Old chapter" }]);
    expect(groups[1].chapters.map((chapter) => chapter.id)).toEqual(["chem-c"]);
    expect(resourceSubjectGroups(subjects, "10")[0].chapters.map((chapter) => chapter.id)).toContain("ssc-c");
  });
  it("groups revision chapters by subject without SSC or HSC in the labels", () => {
    const groups = revisionSubjectGroups(subjects, ["10", "12"]);
    expect(groups.map((group) => group.label)).toEqual(["Physics", "Chemistry"]);
    expect(groups[0].chapters.map((chapter) => chapter.id)).toEqual(expect.arrayContaining(["ssc-c", "p1c", "p2c"]));
    expect(groups[0].chapters.every((chapter) => !chapter.name.includes("SSC") && !chapter.name.includes("HSC"))).toBe(true);
    expect(groups.find((group) => group.label === "Chemistry")?.chapters.map((chapter) => chapter.id)).toEqual(["chem-c"]);
  });
  it("shows only the two English revision categories, including revision-only chapters", () => {
    const english = { id: "english", name: "English", chapters: [
      { id: "grammar", name: "Grammar", hiddenFromCatalog: true },
      { id: "passage", name: "Passage/Written Part", hiddenFromCatalog: true },
      { id: "other", name: "Other chapter" },
    ] };
    const group = revisionSubjectGroups([english], ["10"]).find((item) => item.label === "English");
    expect(group?.chapters).toEqual([{ id: "grammar", name: "Grammar" }, { id: "passage", name: "Passage/Written Part" }]);
  });
  it("retains a saved hidden or duplicate chapter while editing", () => {
    expect(resourceSubjectGroups(subjects, "12", "hidden")[0].chapters.map((chapter) => chapter.id)).toContain("hidden");
    expect(resourceSubjectGroups(subjects, "12", "old")[0].chapters.map((chapter) => chapter.id)).toContain("old");
  });
});
