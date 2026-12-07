"use client";

import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";

export function GuardianSignOut() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return <button type="button" disabled={!hydrated} aria-label="Sign out" className="btn secondary small"
    onClick={() => signOut({ callbackUrl: "/guardian/login" })}>
    <LogOut size={15} />
  </button>;
}
