"use client";

import { useEffect, useRef, useState } from "react";
import { PASSWORD_MIN_LENGTH } from "@/lib/password-policy";
import { useRouter } from "next/navigation";

export function GuardianAdminActions({ studentId, ready }: { studentId: string; ready: boolean }) {
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [status, setStatus] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [editingPassword, setEditingPassword] = useState(false);
  const output = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function run(action: "reveal" | "generate" | "reset" | "set", password?: string) {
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
        body: JSON.stringify({ studentId, action, password }),
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (action === "reveal") {
        field.value = result.password;
        setRevealed(true);
      } else {
        if (action === "set") setEditingPassword(false);
        setStatus(action === "set" ? "Guardian password saved." : action === "reset" ? "Password reset." : "Password generated.");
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
      <button type="button" className="btn secondary small" disabled={!hydrated || busy}
        aria-expanded={editingPassword} onClick={() => {
          if (output.current) output.current.value = "";
          setRevealed(false);
          setStatus("");
          setEditingPassword((current) => !current);
        }}>Set password</button>
    </div>
    {editingPassword && <form className="stack" onSubmit={(event) => {
      event.preventDefault();
      const password = new FormData(event.currentTarget).get("password");
      if (typeof password === "string") void run("set", password);
    }}>
      <label className="label">New Guardian password
        <input className="input" name="password" type="password" autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH} maxLength={72} required disabled={busy} />
      </label>
      <p className="muted">At least {PASSWORD_MIN_LENGTH} characters. Saving signs out existing Guardian sessions.</p>
      <button type="submit" className="btn small" disabled={busy}>Save password</button>
    </form>}
    <input ref={output} hidden={!revealed} readOnly aria-label="Guardian password" autoComplete="off" />
    {status && <p role="status">{status}</p>}
  </div>;
}
