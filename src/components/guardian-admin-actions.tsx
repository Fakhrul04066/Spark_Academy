"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export function GuardianAdminActions({ studentId, ready }: { studentId: string; ready: boolean }) {
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [status, setStatus] = useState("");
  const [revealed, setRevealed] = useState(false);
  const output = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function run(action: "reveal" | "generate" | "reset") {
    if (action === "reset" && !window.confirm("Reset this Guardian password and sign out existing Guardian sessions?")) return;
    const field = output.current!;
    field.value = "";
    setRevealed(false);
    setStatus("");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/guardian-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, action }),
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (action === "reveal") {
        field.value = result.password;
        setRevealed(true);
      } else {
        setStatus(action === "reset" ? "Password reset." : "Password generated.");
        router.refresh();
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not manage Guardian access.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    const field = output.current!;
    try {
      if (!revealed) return;
      await navigator.clipboard.writeText(field.value);
      field.value = "";
      setRevealed(false);
      setStatus("Password copied.");
    } catch {
      field.select();
      setStatus("Copy the selected password manually.");
    }
  }

  return <div className="stack">
    <div className="flex flex-wrap gap-2">
      {ready ? <>
        <button type="button" className="btn secondary small" disabled={!hydrated || busy} onClick={() => run("reveal")}>Reveal</button>
        <button type="button" className="btn secondary small" disabled={!hydrated || busy || !revealed} onClick={copy}>Copy</button>
        <button type="button" className="btn secondary small" disabled={!hydrated || busy} onClick={() => run("reset")}>Reset</button>
      </> : <button type="button" className="btn secondary small" disabled={!hydrated || busy} onClick={() => run("generate")}>Generate</button>}
    </div>
    <input ref={output} hidden={!revealed} readOnly aria-label="Guardian password" autoComplete="off" />
    {status && <p role="status">{status}</p>}
  </div>;
}
