"use client";

import { useEffect, useState, type CSSProperties } from "react";
import "./gift-spin.css";

const prizes: Record<string, string> = {
  QNA: "7 days free Q&A",
  PEN: "A pen",
  PENCIL: "A pencil",
  DISCOUNT: "10% discount for one month",
};

export function GiftSpin() {
  const [event, setEvent] = useState<{ active: boolean; prize?: string | null; endsAt?: string; batches?: { id: string; name: string }[] } | null>(null);
  const [batchId, setBatchId] = useState("");
  const [busy, setBusy] = useState(false);
  const [wheelAngle, setWheelAngle] = useState<number | null>(null);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/gift-spin", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then(setEvent).catch(() => {});
  }, []);
  useEffect(() => {
    if (!event?.endsAt) return;
    const remaining = new Date(event.endsAt).getTime() - Date.now();
    if (remaining <= 0) { setClosed(true); return; }
    const timer = setTimeout(() => setClosed(true), remaining);
    return () => clearTimeout(timer);
  }, [event?.endsAt]);
  if (!event?.active || closed) return null;
  if (event.prize) return <GiftResult prize={event.prize} close={() => setClosed(true)} />;
  async function spin() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/gift-spin", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Please try again.");
      const angles: Record<string, number> = { QNA: 1035, PEN: 945, PENCIL: 855, DISCOUNT: 765 };
      setWheelAngle(angles[result.prize] ?? 1080);
      await new Promise((resolve) => setTimeout(resolve, 1800));
      setEvent((current) => current ? { ...current, prize: result.prize } : current);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally { setBusy(false); }
  }
  return <div className="gift-backdrop" role="dialog" aria-modal="true" aria-labelledby="gift-title">
    <div className="gift-modal">
      <p className="gift-eyebrow">A surprise from Spark Academy</p>
      <h2 id="gift-title">Welcome! Spin for a gift</h2>
      <p>Pick your course, then spin to reveal your welcome gift.</p>
      <div className="gift-wheel-wrap" aria-hidden="true">
        <span className="gift-pointer" />
        <div className="gift-wheel" style={{ "--gift-angle": `${wheelAngle ?? 0}deg` } as CSSProperties}><span>7 days<br />Q&A</span><span>Pen</span><span>Pencil</span><span>Discount</span><b>✦</b></div>
      </div>
      <label className="gift-label">Your course
        <select value={batchId} onChange={(event) => setBatchId(event.target.value)} disabled={busy}>
          <option value="">Select a course</option>
          {event.batches?.map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
        </select>
      </label>
      {error && <p className="gift-error" role="alert">{error}</p>}
      <button className="gift-button" type="button" disabled={!batchId || busy} onClick={spin}>{busy ? "Revealing your gift…" : "Spin the wheel"}</button>
      <p className="gift-footnote">One spin per student, today only.</p>
    </div>
  </div>;
}

export function GiftWinners() {
  const [gifts, setGifts] = useState<{ prize: string; claimedAt: string; batch: string; user: { name: string; email: string; studentCode: string | null } }[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/gift-spin", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Could not load gifts.");
      setGifts((await response.json()).gifts);
    }).catch(() => setError("Could not load gifts."));
  }, []);
  return <section className="card stack">
    <h2>Welcome gift winners</h2>
    {error && <p role="alert">{error}</p>}
    {!gifts ? <p>Loading…</p> : gifts.length === 0 ? <p>No gifts claimed yet.</p> : <div className="table-scroll">
      <table><thead><tr><th>Student</th><th>Course</th><th>Gift</th><th>Claimed</th></tr></thead>
        <tbody>{gifts.map((gift) => <tr key={gift.user.email}>
          <td>{gift.user.name}<br /><small>{gift.user.email}{gift.user.studentCode ? ` · ${gift.user.studentCode}` : ""}</small></td>
          <td>{gift.batch}</td><td>{prizes[gift.prize] ?? gift.prize}</td>
          <td>{new Date(gift.claimedAt).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</td>
        </tr>)}</tbody>
      </table></div>}
  </section>;
}

export function GiftResult({ prize, close }: { prize: string; close: () => void }) {
  return <div className="gift-backdrop" role="dialog" aria-modal="true" aria-labelledby="gift-won">
    <div className="gift-modal">
      <p className="gift-eyebrow">A gift for you</p>
      <h2 id="gift-won">Congratulations!</h2>
      <p className="gift-prize">{prizes[prize]}</p>
      <p>{prize === "QNA" ? "Your 7-day Q&A access is active for your selected course." : "Contact the Spark Academy team to claim your gift."}</p>
      <button className="gift-button" type="button" onClick={close}>Continue</button>
    </div>
  </div>;
}
