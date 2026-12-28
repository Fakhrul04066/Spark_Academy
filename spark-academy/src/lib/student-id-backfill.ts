import { annualStudentIdPrefix, nextStudentIdForPrefix } from "./student-id";

type Student = { id: string; studentCode: string | null; prefixes: (string | null)[] };

/** Prepare a safe repair plan. Ambiguous or unconfigured enrollments need review. */
export function planStudentIdRepairs(students: readonly Student[]) {
  const occupied = students.flatMap((student) => student.studentCode ? [student.studentCode] : []);
  const knownPrefixes = new Set(["2709", "2710", "2808", "2810", "2711", "2712", "2812", ...students.flatMap((student) => student.prefixes.filter((prefix): prefix is string => !!prefix))]);
  const changes: { id: string; oldCode: string | null; newCode: string }[] = [];
  const needsReview: string[] = [];
  for (const student of students) {
    if (!student.prefixes.length) continue;
    const prefixes = [...new Set(student.prefixes.filter((prefix): prefix is string => !!prefix))];
    const current = student.studentCode;
    if (current && /^(?:\d{7}|(?:SR|HR)\d{5})$/.test(current) && current.slice(4) !== "000") {
      if (!knownPrefixes.has(current.slice(0, 4)) && !/^(?:SR|HR)\d{5}$/.test(current)) needsReview.push(student.id);
      continue;
    }
    if (student.prefixes.some((prefix) => !prefix) || prefixes.length !== 1) {
      needsReview.push(student.id);
      continue;
    }
    const prefix = annualStudentIdPrefix(prefixes[0]);
    const newCode = nextStudentIdForPrefix(prefix, occupied);
    occupied.push(newCode);
    changes.push({ id: student.id, oldCode: current, newCode });
  }
  return { changes, needsReview };
}
