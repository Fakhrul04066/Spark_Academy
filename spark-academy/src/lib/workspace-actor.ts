import type { Actor } from "@/lib/auth";

// The browser's workspace only narrows an authenticated admin's permissions.
export function workspaceActor(account: Actor, requestUrl: string, referer: string | null): Actor {
  if (account.role !== "ADMIN" || !referer) return account;
  try {
    const source = new URL(referer);
    if (source.origin === new URL(requestUrl).origin && (source.pathname === "/teacher" || source.pathname.startsWith("/teacher/")))
      return { ...account, role: "TEACHER" };
  } catch { /* Invalid referrers leave the authenticated role unchanged. */ }
  return account;
}
