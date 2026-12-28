import { describe, expect, it } from "vitest";
import { planStudentIdRepairs } from "../src/lib/student-id-backfill";

describe("existing student ID repairs", () => {
  it("keeps matching IDs and assigns only students with one unambiguous prefix", () => {
    const plan = planStudentIdRepairs([
      { id: "existing", studentCode: "2710003", prefixes: ["2710"] },
      { id: "empty", studentCode: null, prefixes: ["2710"] },
      { id: "wrong", studentCode: "wrong", prefixes: ["2710"] },
      { id: "multiple", studentCode: null, prefixes: ["2710", "2711"] },
      { id: "unknown", studentCode: null, prefixes: ["2710", null] },
      { id: "reserved", studentCode: "2710004", prefixes: [] },
    ]);
    expect(plan.changes).toEqual([{ id: "empty", oldCode: null, newCode: "2710005" }, { id: "wrong", oldCode: "wrong", newCode: "2710006" }]);
    expect(plan.needsReview).toEqual(["multiple", "unknown"]);
  });
  it("preserves known IDs from a previous batch and reviews unknown numeric prefixes", () => {
    const plan = planStudentIdRepairs([
      { id: "previous", studentCode: "2710001", prefixes: ["2711"] },
      { id: "class10", studentCode: "2810002", prefixes: ["2810"] },
      { id: "unknown", studentCode: "2910002", prefixes: ["2710"] },
    ]);
    expect(plan.changes).toEqual([]);
    expect(plan.needsReview).toEqual(["unknown"]);
  });
  it("preserves existing revision IDs", () => {
    expect(planStudentIdRepairs([
      { id: "ssc", studentCode: "SR27001", prefixes: ["SR27"] },
      { id: "hsc", studentCode: "HR27001", prefixes: ["HR27"] },
    ]).changes).toEqual([]);
  });
  it("keeps an existing ID matching any enrolled batch", () => {
    expect(planStudentIdRepairs([{ id: "one", studentCode: "2712001", prefixes: ["2711", "2712"] }]).changes).toEqual([]);
  });
});
