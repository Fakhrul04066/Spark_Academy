import { dhakaDate } from "./domain";

/** Resolve the configured batch prefix to the current Dhaka calendar year. */
export function annualStudentIdPrefix(template: string, now = new Date()): string {
  const numeric = /^(\d{2})(\d{2})$/.exec(template);
  const revision = /^(SR|HR)(\d{2})$/.exec(template);
  if (!numeric && !revision) throw new Error("Use a prefix such as 2710, SR27 or HR27.");
  const baseYear = 2000 + Number(numeric ? numeric[1] : revision![2]);
  const currentYear = Number(dhakaDate(now).slice(0, 4));
  const year = Math.max(baseYear, currentYear);
  if (year > 2099) throw new Error("Student ID year is outside the supported range.");
  const suffix = String(year % 100).padStart(2, "0");
  return numeric ? suffix + numeric[2] : revision![1] + suffix;
}

export function nextStudentIdForPrefix(prefix: string, existing: readonly string[]): string {
  if (!/^(?:\d{4}|(?:SR|HR)\d{2})$/.test(prefix)) throw new Error("Invalid student ID prefix.");
  const sequence = existing.reduce((highest, code) => {
    if (code.length !== 7 || !code.startsWith(prefix) || !/^\d{3}$/.test(code.slice(4))) return highest;
    return Math.max(highest, Number(code.slice(4)));
  }, 0) + 1;
  if (sequence > 999) throw new Error("This student ID series is full.");
  return prefix + String(sequence).padStart(3, "0");
}

/** Backwards-compatible numeric prefix helper. */
export function nextStudentId(year: string, classCode: string, existing: readonly string[]): string {
  if (!/^\d{2}$/.test(year) || !/^\d{2}$/.test(classCode)) throw new Error("Student ID needs a two-digit year and class code.");
  return nextStudentIdForPrefix(year + classCode, existing);
}
