import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";

const path = "/admin/batch-payments";
const money = new Intl.NumberFormat("en-BD", {
  style: "currency", currency: "BDT", currencyDisplay: "narrowSymbol",
});
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka",
});

export async function AdminBatchPayments({ batchId }: { batchId?: string }) {
  const batches = await db.batch.findMany({
    where: { id: batchId },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      studentFees: {
        where: { user: { role: "STUDENT" } },
        orderBy: [{ user: { name: "asc" } }, { dueDate: "asc" }, { id: "asc" }],
        select: {
          id: true, title: true, amountMinor: true, dueDate: true,
          user: { select: { name: true, studentCode: true } },
          payments: {
            orderBy: [{ paidAt: "desc" }, { id: "asc" }],
            select: { id: true, amountMinor: true, paidAt: true },
          },
        },
      },
    },
  });
  const selected = batchId ? batches[0] : undefined;
  if (batchId && !selected) notFound();

  return (
    <div className="stack">
      <header className="page-head">
        {selected && <Link className="underline" href={path}>All batch payments</Link>}
        <h1>{selected ? selected.name : "Batch payments"}</h1>
      </header>
      <section className="card stack" aria-label="Batch payment totals">
        {batches.length ? (
          <div className="table-scroll" role="region" aria-label="Amounts received and due" tabIndex={0}>
            <table>
              <thead><tr><th scope="col">Batch</th><th scope="col">Received</th><th scope="col">Outstanding</th></tr></thead>
              <tbody>{batches.map((batch) => {
                const charged = batch.studentFees.reduce((sum, fee) => sum + fee.amountMinor, 0);
                const paid = batch.studentFees.flatMap((fee) => fee.payments).reduce((sum, payment) => sum + payment.amountMinor, 0);
                return <tr key={batch.id}>
                  <th scope="row">
                    <span className="block">{batch.name}</span>
                    {!selected && <Link
                      className="btn secondary small mt-2 normal-case tracking-normal whitespace-nowrap"
                      href={path + "/" + encodeURIComponent(batch.id)}
                      aria-label={`View payments for ${batch.name}`}
                    >
                      View payments <ArrowRight size={15} aria-hidden="true" />
                    </Link>}
                  </th>
                  <td>{money.format(paid / 100)}</td><td>{money.format((charged - paid) / 100)}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        ) : <p>No batches yet.</p>}
      </section>
      {selected && <section className="card stack" aria-labelledby="batch-student-payments">
        <h2 id="batch-student-payments">Student payments</h2>
        {selected.studentFees.length ? (
          <div className="table-scroll" role="region" aria-label="Student fee payments" tabIndex={0}>
            <table>
              <thead><tr><th scope="col">Student</th><th scope="col">Fee</th><th scope="col">Payments received</th><th scope="col">Outstanding</th></tr></thead>
              <tbody>{selected.studentFees.map((fee) => {
                const paid = fee.payments.reduce((sum, payment) => sum + payment.amountMinor, 0);
                return <tr key={fee.id}>
                  <th scope="row">{fee.user.name}{fee.user.studentCode && <small className="block">{fee.user.studentCode}</small>}</th>
                  <td>{fee.title}<small className="block">Due {date.format(new Date(fee.dueDate + "T00:00:00+06:00"))}</small></td>
                  <td>{fee.payments.length ? <ul>{fee.payments.map((payment) => <li key={payment.id}>
                    {money.format(payment.amountMinor / 100)} · {date.format(payment.paidAt)}
                  </li>)}</ul> : "No payments yet"}</td>
                  <td>{money.format((fee.amountMinor - paid) / 100)}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        ) : <p>No student fees have been assigned to this batch.</p>}
      </section>}
    </div>
  );
}
