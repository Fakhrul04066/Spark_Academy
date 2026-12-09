import { BookOpen, CalendarDays, ClipboardCheck } from "lucide-react";

export function AuthStudyPanel() {
  return (
    <aside className="auth-study-panel" aria-label="Spark Academy study workspace">
      <div className="auth-study-heading">
        <span>SSC &amp; HSC Science</span>
        <h2>Make time for each subject</h2>
      </div>
      <div className="auth-study-sheet" aria-hidden="true">
        <div className="auth-study-sheet-title">
          <BookOpen size={22} />
          <strong>Study planner</strong>
        </div>
        <div className="auth-study-row"><CalendarDays size={18} /><span>Class routine</span><small>Physics</small></div>
        <div className="auth-study-row"><ClipboardCheck size={18} /><span>Chapter exam</span><small>Chemistry</small></div>
        <div className="auth-study-row"><BookOpen size={18} /><span>Revision</span><small>Higher Math</small></div>
      </div>
    </aside>
  );
}
