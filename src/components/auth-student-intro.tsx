import { Sparkles } from "lucide-react";
import { BrandWordmark } from "./brand";

export function AuthStudentIntro({ mode }: { mode: "login" | "signup" }) {
  return (
    <aside className="auth-student-intro">
      <BrandWordmark />
      <div className="auth-door-story">
        <div className={`auth-door-scene auth-door-scene-${mode}`} aria-hidden="true">
          <div className="auth-door-floor" />
          <div className="auth-door-frame">
            <div className="auth-door-opening" />
            <div className="auth-door-leaf">
              <span className="auth-door-handle" />
            </div>
          </div>
          <Sparkles className="auth-door-spark" />
        </div>
        <p>{mode === "login" ? "Your next success is calling." : "Open the door to what you can become."}</p>
      </div>
    </aside>
  );
}
