"use client";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { PublicHeader } from "./public-header";
import { AuthAccountNav } from "./auth-account-nav";
import { AuthStudentIntro } from "./auth-student-intro";
import { GoogleSignInButton } from "./google-signin-button";
import type { UseFormRegister, FieldErrors } from "react-hook-form";
type Values = { email: string; password: string };
export function LoginView({ register, errors, submit, busy, error, showPassword, toggle }: { register: UseFormRegister<Values>; errors: FieldErrors<Values>; submit: React.FormEventHandler<HTMLFormElement>; busy: boolean; error: string; showPassword: boolean; toggle: () => void }) {
return <div className="spark-login auth-redesign" lang="en">
  <PublicHeader />
  <main className="auth-layout">
    <AuthStudentIntro mode="login" />
    <section className="auth-panel" aria-labelledby="login-title">
      <AuthAccountNav current="login" />
      <div className="auth-panel-body">
      <h1 id="login-title">Log in to Spark Academy</h1>
      {error && <div role="alert" className="error">{error}</div>}
      <form className="login-fields" onSubmit={submit} noValidate>
        <div><label className="auth-field-label" htmlFor="login-email">Email or phone number</label><input id="login-email" className="login-input" autoComplete="username" aria-invalid={!!errors.email} aria-describedby={errors.email ? "login-email-error" : undefined} {...register("email")}/>{errors.email && <span id="login-email-error" className="login-field-error">Enter your email or phone number</span>}</div>
        <div><label className="auth-field-label" htmlFor="login-password">Password</label><div className="login-password"><input id="login-password" className="login-input" type={showPassword ? "text" : "password"} autoComplete="current-password" aria-invalid={!!errors.password} aria-describedby={errors.password ? "login-password-error" : undefined} {...register("password")}/><button type="button" onClick={toggle} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>{showPassword ? <EyeOff/> : <Eye/>}</button></div>{errors.password && <span id="login-password-error" className="login-field-error">Password is required</span>}</div>
        <div className="login-options"><label><input type="checkbox" name="remember"/><span>Remember Me</span></label><Link href="/forgot-password">Forgot password?</Link></div>
        <button type="submit" className="login-submit" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      </form>
      <GoogleSignInButton disabled={busy} />
      </div>
    </section>
  </main>
</div>;
}
