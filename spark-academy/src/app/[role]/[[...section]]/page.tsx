import { QaAccessForm, QaPage } from "@/components/qa-page";
import { db } from "@/lib/db";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { navigation } from "@/lib/navigation";
import { Shell } from "@/components/shell";
import { Workspace } from "@/components/workspace";
import { BillingAdmin } from "@/components/billing";
import { TeacherPayments } from "@/components/teacher-payments";
import { GiftWinners } from "@/components/gift-spin";
import { registerGiftEligibility } from "@/services/gift-spin";
import { readPaymentSummary } from "@/services/teacher-payments";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ role: string; section?: string[] }>;
}) {
  const { role, section } = await params;
  const key = role.toUpperCase() as keyof typeof navigation;
  if (!(key in navigation)) notFound();
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== key && !(user.role === "ADMIN" && key === "TEACHER")) redirect("/" + user.role.toLowerCase());
  if (key === "STUDENT") await registerGiftEligibility(user.id);
  const module = section?.[0] || "dashboard";
  if (key === "TEACHER" && module === "subjects") redirect("/teacher/profile");
  if (!navigation[key].some(([k]) => k === module) && module !== "attempt")
    notFound();
  const qa = module === "questions";
  const photo = await db.user.findUnique({ where: { id: user.id }, select: { avatarKey: true, updatedAt: true, profilePhoto: { select: { updatedAt: true } } } });
  return (
    <Shell role={key} canSwitchWorkspace={user.role === "ADMIN"} name={user.name} initialAvatar={(photo?.profilePhoto || photo?.avatarKey) ? "/api/avatar?v=" + (photo.profilePhoto?.updatedAt ?? photo.updatedAt).getTime() : undefined}>
      {qa && key === "ADMIN" && <QaAccessForm batches={await db.batch.findMany({
        orderBy: { name: "asc" }, select: { id: true, name: true },
      })} />}
      {key === "ADMIN" && module === "dashboard" && <GiftWinners />}
      {module === "payment-summary" && key === "ADMIN" ? <PaymentSummary summary={await readPaymentSummary(user)} /> : module === "payments" && key === "ADMIN" ? <BillingAdmin batches={await db.batch.findMany({
        orderBy: { name: "asc" }, select: { id: true, name: true, enrollments: { where: { user: { role: "STUDENT" } },
          select: { user: { select: { id: true, name: true, studentCode: true, email: true } } } } },
      })} /> : module === "teacher-payments" ? <TeacherPayments teachers={key === "ADMIN" ? await db.user.findMany({
        where: { role: { in: ["TEACHER", "ADMIN"] }, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, teacherCode: true },
      }) : undefined} /> : qa ? <QaPage student={key === "STUDENT"} admin={key === "ADMIN"} /> : <Workspace
        role={key}
        name={user.name}
        module={module}
        recordId={section?.[1]}
      />}
    </Shell>
  );
}

function PaymentSummary({ summary }: { summary: { studentPaidMinor: number; teacherPaidMinor: number; teacherUnpaidMinor: number; netMinor: number } }) {
  const taka = (value: number) => `৳${(value / 100).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;
  return <div className="stack">
    <div className="page-head"><span className="eyebrow">SPARK ACADEMY / ADMIN</span><h1 className="mt-2">Total payments</h1><p>Recorded payments received and paid.</p></div>
    <div className="grid four">
      <div className="card"><h2>Received from students</h2><strong className="text-2xl">{taka(summary.studentPaidMinor)}</strong></div>
      <div className="card"><h2>Paid to teachers</h2><strong className="text-2xl">{taka(summary.teacherPaidMinor)}</strong></div>
      <div className="card"><h2>Unpaid to teachers</h2><strong className="text-2xl">{taka(summary.teacherUnpaidMinor)}</strong></div>
      <div className="card"><h2>Payment balance</h2><strong className="text-2xl" style={{ color: summary.netMinor < 0 ? "#e85461" : summary.netMinor > 0 ? "#20a65b" : "var(--foreground)" }}>{taka(summary.netMinor)}</strong></div>
    </div>
  </div>;
}
