"use client";

import { useEffect, useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { PublicHeader } from "./public-header";

export function GuardianLogin() {
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await signIn("guardian", {
        email: form.get("email"),
        password: form.get("password"),
        redirect: false,
      });
      if (result?.ok) {
        window.location.assign("/guardian");
        return;
      }
      setError("Check the student email and Guardian password, then try again.");
    } catch {
      setError("Could not sign in. Please try again.");
    }
    setBusy(false);
  }

  return <div className="spark-login" lang="en">
    <PublicHeader />
    <main className="login-main">
      <section className="login-art" aria-label="Spark Academy">
        <img src="/login-learning-journey.webp" alt="" width="995" height="853" />
      </section>
      <section className="login-card" aria-labelledby="guardian-login-title">
        <h1 id="guardian-login-title">Guardian login</h1>
        <p>Use the student’s registered email and the Guardian password provided by the academy.</p>
        {error && <div role="alert" className="error">{error}</div>}
        <form className="login-fields" method="post" onSubmit={submit}>
          <label className="sr-only" htmlFor="guardian-email">Student email</label>
          <input id="guardian-email" name="email" type="email" className="login-input" placeholder="Student email" autoComplete="username" maxLength={254} required />
          <label className="sr-only" htmlFor="guardian-password">Guardian password</label>
          <input id="guardian-password" name="password" type="password" className="login-input" placeholder="Guardian password" autoComplete="current-password" maxLength={128} required />
          <button className="login-submit" disabled={!hydrated || busy}>{busy ? "Logging in…" : "Log in"}</button>
        </form>
        <p className="login-register"><Link href="/login">Student login</Link></p>
      </section>
    </main>
  </div>;
}
