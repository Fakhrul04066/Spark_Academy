import { describe, expect, it } from "vitest";
import { annualStudentIdPrefix, nextStudentId, nextStudentIdForPrefix } from "../src/lib/student-id";

describe("student ID sequence", () => {
  it("uses the highest existing sequence for the year and class", () => {
    expect(nextStudentId("28", "12", ["2812001", "2812003", "2712009", "bad"])).toBe("2812004");
    expect(nextStudentId("27", "09", [])).toBe("2709001");
    expect(nextStudentId("27", "11", [])).toBe("2711001");
  });
  it("starts 2027 early and rolls over at midnight in Dhaka", () => {
    expect(annualStudentIdPrefix("2710", new Date("2026-12-28T00:00:00Z"))).toBe("2710");
    expect(annualStudentIdPrefix("2711", new Date("2027-12-31T17:59:59Z"))).toBe("2711");
    expect(annualStudentIdPrefix("2711", new Date("2027-12-31T18:00:00Z"))).toBe("2811");
    expect(annualStudentIdPrefix("SR27", new Date("2027-12-31T18:00:00Z"))).toBe("SR28");
    expect(annualStudentIdPrefix("HR27", new Date("2026-12-28T00:00:00Z"))).toBe("HR27");
  });
  it("counts revision IDs independently by year and type", () => {
    expect(nextStudentIdForPrefix("SR27", ["SR27001", "SR27003", "SR28002", "HR27009"])).toBe("SR27004");
    expect(nextStudentIdForPrefix("HR27", [])).toBe("HR27001");
  });
  it("rejects incomplete prefixes and full sequences", () => {
    expect(() => nextStudentId("2028", "12", [])).toThrow();
    expect(() => nextStudentId("27", "11", ["2711999"])).toThrow();
  });
});
