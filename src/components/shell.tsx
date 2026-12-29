"use client";
import "./teacher-workspace.css";
import Link from "next/link";
import { Brand } from "./brand";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  BookOpen,
  ClipboardCheck,
  ChartNoAxesCombined,
  CalendarDays,
  Headphones,
  MessageCircle,
  Users,
  Files,
  LogOut,
  Menu,
  Sun,
  Moon,
  Bell,
} from "lucide-react";
import { navigation } from "@/lib/navigation";
import { GiftSpin } from "./gift-spin";
const icons: Record<string, typeof BookOpen> = {
  dashboard: LayoutDashboard,
  exams: ClipboardCheck,
  results: ChartNoAxesCombined,
  progress: ChartNoAxesCombined,
  attendance: CalendarDays,
  routines: CalendarDays,
  questions: Headphones,
  students: Users,
  teachers: Users,
  resources: Files,
};
export function Shell({
  role,
  name,
  initialAvatar,
  canSwitchWorkspace = false,
  children,
}: {
  role: keyof typeof navigation;
  name: string;
  initialAvatar?: string;
  canSwitchWorkspace?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  useEffect(() => {
    if (role !== "STUDENT" && role !== "ADMIN") return;
    let active = true;
    const refresh = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const response = await fetch("/api/notifications?page=1", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (active && Number.isInteger(data.unreadCount) && data.unreadCount >= 0) setUnreadNotifications(data.unreadCount);
      } catch { /* Keep the last known count if the connection is unavailable. */ }
    };
    void refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("notifications-updated", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("notifications-updated", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [role]);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("spark-workspace-theme");
      if (saved === "light" || saved === "dark") setTheme(saved);
    } catch {}
  }, []);
  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try { localStorage.setItem("spark-workspace-theme", next); } catch {}
  }
  const [avatar, setAvatar] = useState(initialAvatar || "");
  const [displayName, setDisplayName] = useState(name);
  useEffect(() => { setAvatar(initialAvatar || ""); setDisplayName(name); }, [initialAvatar, name]);
  useEffect(() => {
    const update = (event: Event) => {
      const detail = (event as CustomEvent<{ avatar?: string; name?: string }>).detail;
      if (detail?.avatar) setAvatar(detail.avatar);
      if (detail?.name) setDisplayName(detail.name);
    };
    window.addEventListener("profile-updated", update);
    return () => window.removeEventListener("profile-updated", update);
  }, []);
  const pathname = usePathname();
  const base = "/" + role.toLowerCase();
  const section = pathname.split("/")[2] || "dashboard";
  const qaBoard = section === "questions" && role !== "ADMIN";
  const sectionName = section === "questions"
    ? "Q&A"
    : section === "resources" && role !== "ADMIN"
      ? "Spark Hub"
    : navigation[role].find(([key]) => key === (section === "attempt" ? "exams" : section))?.[1] ?? "Dashboard";
  return (
    <div className="app-shell" data-workspace-role={role.toLowerCase()} data-theme={theme} lang="en">
      {role === "STUDENT" && <GiftSpin />}
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <Brand />
        <button
          type="button"
          aria-label="Close navigation"
          className="btn secondary small mobile-menu"
          onClick={() => setOpen(false)}
        >
          Close menu ×
        </button>
        <div className="eyebrow px-3">{role.toLowerCase()} workspace</div>
        <nav>
          {navigation[role].filter(([key]) =>
            key === "attendance"
              ? role === "TEACHER"
              : !(key === "resources" && role !== "ADMIN") &&
                !["settings", "notifications", "progress"].includes(key) &&
                (key !== "routines" || role === "ADMIN"),
          ).map(([key, label]) => {
            const Icon = icons[key] || BookOpen;
            const href = key === "dashboard" ? base : `${base}/${key}`;
            return (
              <Link
                key={key}
                href={href}
                onClick={() => setOpen(false)}
                className={pathname === href || (role !== "ADMIN" && key === "lessons" && section === "resources") ? "active" : ""}
              >
                <Icon size={17} />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div>
        <header className="topbar">
          <div className="topbar-section">
            <button
              aria-label="Toggle navigation"
              aria-expanded={open}
              className="btn secondary small mobile-menu"
              onClick={() => setOpen(!open)}
            >
              <Menu size={18} />
            </button>
            {qaBoard ? (
              <h1 className="topbar-qa-title">
                <span aria-hidden="true"><MessageCircle size={17} /></span>
                Q&amp;A
              </h1>
            ) : (
              <span className="topbar-section-name" title={sectionName}>{sectionName}</span>
            )}
          </div>
          <div className="topbar-actions">
            {(role === "STUDENT" || role === "ADMIN") && <Link className="btn secondary small notification-bell" href={`${base}/notifications`} aria-label={unreadNotifications ? `Notifications, ${unreadNotifications} unread` : "Notifications"} title="Notifications">
              <Bell size={17} aria-hidden="true" />
              {unreadNotifications > 0 && <span className="notification-bell-count" aria-hidden="true">{unreadNotifications > 99 ? "99+" : unreadNotifications}</span>}
            </Link>}
            {canSwitchWorkspace && <Link className="btn secondary small" href={role === "ADMIN" ? "/teacher" : "/admin"}>
              {role === "ADMIN" ? "Teacher workspace" : "Admin workspace"}
            </Link>}
            <button
              type="button"
              className="btn secondary small"
              aria-label={theme === "dark" ? "Switch to day mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Day mode" : "Dark mode"}
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <Link className="avatar" href={`${base}/${role === "ADMIN" ? "settings" : "profile"}`} aria-label="My profile">
              {avatar ? <img src={avatar} alt="Your profile photo" onError={() => setAvatar("")} /> : displayName.slice(0, 1)}
            </Link>
            <div className="user-name">
              <strong className="text-xs">{displayName}</strong>
              <p className="text-[10px] capitalize">{role.toLowerCase()}</p>
            </div>
            <button
              aria-label="Sign out"
              className="btn secondary small"
              onClick={() => signOut({ callbackUrl: "/login" })}
            >
              <LogOut size={15} />
            </button>
          </div>
        </header>
        <main className="content">{children}</main>
        <footer className="px-8 pb-5 footnote">
          © Spark Academy. All rights reserved.
        </footer>
      </div>
    </div>
  );
}
