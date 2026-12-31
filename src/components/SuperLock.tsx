// The sheet a free learner sees on a Super-only perk (lib/superPerks.ts): mistakes practice, or a second jump exam in
// one week. It says what Super gives there and opens the Buy Super page; "Later" closes it. Uses the streak sheet's
// look (streak-sheet in game.css). Escape closes it too.
import { useEffect } from "react";
import { Art, Icon } from "./ui";
import { useSuperText } from "../i18n/superPlan";
import { useHasPerks } from "../lib/superPlan";

export type SuperLockKind = "mistakes" | "jump";

export function SuperLockSheet({ kind, onClose, onBuy }: { kind: SuperLockKind; onClose(): void; onBuy(): void }) {
  const st = useSuperText();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const title = kind === "jump" ? st.lockJumpTitle : st.lockMistakesTitle;
  const body = kind === "jump" ? st.lockJumpBody : st.lockMistakesBody;
  return (
    <div className="streak-sheet super-lock" role="dialog" aria-modal="true" aria-labelledby="super-lock-title" data-testid="super-lock"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card streak-sheet-card">
        <div className="ss-hero"><span className="super-lock-ic" aria-hidden="true"><Art name="sparkles" /><Icon name="lock" /></span></div>
        <h2 id="super-lock-title">{title}</h2>
        <p>{body}</p>
        <button className="btn primary wide" autoFocus onClick={onBuy} data-testid="super-lock-buy">{st.lockCta}</button>
        <button className="btn ghost wide" onClick={onClose}>{st.lockLater}</button>
      </div>
    </div>
  );
}

/** The small "Super" chip on a locked perk. */
export function SuperChip() {
  const st = useSuperText();
  return <span className="super-chip"><Art name="sparkles" className="art-lead" />{st.superOnly}</span>;
}

/** Under the jump button: how many jump exams the free plan has (nothing for Super). */
export function JumpQuota() {
  const st = useSuperText(), sup = useHasPerks();
  return sup ? null : <small className="jump-quota" data-testid="jump-quota">{st.jumpWeekly}</small>;
}
