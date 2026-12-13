import Link from "next/link";
import { QaAccessForm, QaPage } from "@/components/qa-page";
import { db } from "@/lib/db";
import { notFound, redirect } from "next/navigation";
import { currentUser, hasTeachingAssignment } from "@/lib/auth";
import { navigation } from "@/lib/navigation";
import { Shell } from "@/components/shell";
import { Workspace } from "@/components/workspace";
import { BillingAdmin } from "@/components/billing";
import { AdminBatchPayments } from "@/components/admin-batch-payments";
import { TeacherPayments } from "@/components/teacher-payments";
import { AdminBatchProgress } from "@/components/admin-batch-progress";
import { GuardianAdmin } from "@/components/guardian-admin";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ role: string; section?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { role, section } = await params;
  const key = role.toUpperCase() as keyof typeof navigation;
  if (!(key in navigation)) notFound();
  const user = await currentUser();
  if (!user) redirect("/login");
  const canTeach = user.role === "ADMIN" && await hasTeachingAssignment(user.id);
  if (user.role !== key && !(canTeach && key === "TEACHER")) redirect("/" + user.role.toLowerCase());
  const module = section?.[0] || "dashboard";
  if (key === "TEACHER" && module === "subjects") redirect("/teacher/profile");
  if (!navigation[key].some(([k]) => k === module) && module !== "attempt")
    notFound();
  const batchId = module === "batch-progress" ? (await searchParams).batchId : undefined;
  if (key === "ADMIN" && module === "class-records") redirect("/admin/teacher-payments/classes");
  const teacherPayments = key === "ADMIN" && module === "teacher-payments";
  const showClasses = teacherPayments && section?.[1] === "classes";
  const qa = module === "questions";
  const photo = await db.user.findUnique({
    where: { id: user.id },
    select: { avatarKey: true, updatedAt: true, profilePhoto: { select: { updatedAt: true } } },
  });
  const photoVersion = photo?.profilePhoto?.updatedAt ?? (photo?.avatarKey ? photo.updatedAt : undefined);
  return (
    <Shell key={key} role={key} name={user.name} canSwitchWorkspace={canTeach} initialAvatar={photoVersion ? "/api/avatar?v=" + photoVersion.getTime() : undefined}>
      {qa && key === "ADMIN" && <QaAccessForm batches={await db.batch.findMany({
        orderBy: { name: "asc" }, select: { id: true, name: true },
      })} />}
      {teacherPayments && <nav aria-label="Teacher payments sections" className="flex flex-wrap gap-2 mb-5">
        <Link className={`btn ${showClasses ? "secondary" : ""}`} href="/admin/teacher-payments" aria-current={showClasses ? undefined : "page"}>Payment summary</Link>
        <Link className={`btn ${showClasses ? "" : "secondary"}`} href="/admin/teacher-payments/classes" aria-current={showClasses ? "page" : undefined}>Class records</Link>
      </nav>}
      {showClasses ? <Workspace role={key} name={user.name} module="class-records" /> :
      module === "batch-payments" && key === "ADMIN" ? <AdminBatchPayments batchId={section?.[1]} /> :
      module === "batch-progress" && key === "ADMIN" ? <AdminBatchProgress batchId={typeof batchId === "string" ? batchId : undefined} /> :
      module === "guardian-access" && key === "ADMIN" ? <GuardianAdmin query={await searchParams} /> :
      module === "payments" && key === "ADMIN" ? <BillingAdmin students={await db.user.findMany({
        where: { role: "STUDENT" },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: {
          id: true, name: true, studentCode: true, email: true, className: true,
          enrollments: { orderBy: { batch: { name: "asc" } }, select: { batch: { select: { id: true, name: true } } } },
        },
      })} /> : module === "teacher-payments" ? <TeacherPayments teachers={key === "ADMIN" ? await db.user.findMany({
        where: { OR: [
          { role: "TEACHER" },
          { role: "ADMIN", OR: [{ assignments: { some: {} } }, { classRecords: { some: {} } }] },
        ] }, orderBy: { name: "asc" }, select: { id: true, name: true, teacherCode: true },
      }) : undefined} /> : qa ? <QaPage student={key === "STUDENT"} admin={key === "ADMIN"} /> : <Workspace
        role={key}
        name={user.name}
        module={module}
        recordId={section?.[1]}
      />}
    </Shell>
  );
}
