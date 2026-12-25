import { describe, expect, it } from "vitest";
import { curriculum } from "../src/lib/curriculum-data";

describe("academy curriculum", () => {
  it("contains the supplied subjects and chapter counts in order without duplicate names within a subject", () => {
    expect(curriculum.map(({ level, subject, chapters }) => [level, subject, chapters.length])).toEqual([
      ["SSC", "পদার্থবিজ্ঞান", 14], ["SSC", "রসায়ন", 12], ["SSC", "জীববিজ্ঞান", 14],
      ["SSC", "সাধারণ গণিত", 17], ["SSC", "উচ্চতর গণিত", 14],
      ["HSC", "পদার্থবিজ্ঞান ১ম পত্র", 10], ["HSC", "পদার্থবিজ্ঞান ২য় পত্র", 11],
      ["HSC", "রসায়ন ১ম পত্র", 5], ["HSC", "রসায়ন ২য় পত্র", 5],
      ["HSC", "জীববিজ্ঞান ১ম পত্র", 12], ["HSC", "জীববিজ্ঞান ২য় পত্র", 12],
      ["HSC", "উচ্চতর গণিত ১ম পত্র", 10], ["HSC", "উচ্চতর গণিত ২য় পত্র", 10],
      ["HSC", "তথ্য ও যোগাযোগ প্রযুক্তি", 6],
    ]);
    for (const { chapters } of curriculum) expect(new Set(chapters).size).toBe(chapters.length);
  });
});
