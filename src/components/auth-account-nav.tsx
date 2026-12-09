import Link from "next/link";

export function AuthAccountNav({ current }: { current: "login" | "signup" }) {
  return (
    <nav className="auth-account-nav" aria-label="Account">
      <Link href="/login" aria-current={current === "login" ? "page" : undefined}>Log in</Link>
      <Link href="/signup" aria-current={current === "signup" ? "page" : undefined}>Register</Link>
    </nav>
  );
}
