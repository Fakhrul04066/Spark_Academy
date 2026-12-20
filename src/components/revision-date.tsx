"use client";
import { useEffect, useState } from "react";
import { dhakaDate } from "@/lib/domain";
export function RevisionDate({
  date,
  topic,
  completed,
  onSave,
}: {
  date: string;
  topic: string;
  completed: boolean;
  onSave: (completed: boolean) => Promise<boolean>;
}) {
  const [checked, setChecked] = useState(completed),
    [busy, setBusy] = useState(false);
  useEffect(() => setChecked(completed), [completed]);
  const today = dhakaDate();
  const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" })
    .format(new Date(date + "T00:00:00+06:00"));
  return (
    <label
      className={`revision-date${!checked && date < today ? " is-overdue" : ""}`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={busy}
        aria-label={`Revision ${date} for ${topic}`}
        onChange={async (e) => {
          const next = e.target.checked;
          setChecked(next);
          setBusy(true);
          if (!(await onSave(next))) setChecked(completed);
          setBusy(false);
        }}
      />
      <time dateTime={date}>{day}</time>
      {(busy || !checked) && (
        <small>{busy ? "Saving…" : date < today ? "Overdue" : date === today ? "Today" : "Scheduled"}</small>
      )}
    </label>
  );
}
