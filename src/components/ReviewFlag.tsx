// The admin review mode's bar in the lesson header (lib/review): "⚠ problem" opens a one-sentence note for the card
// on screen, "Next ›" skips the card without answering. Notes stay on this device until shared from the Content tab.
import { useState } from "react";
import type { Course } from "../content";
import type { Step } from "../exercises/common";
import type { PathItem } from "../lib/path";
import { useLang } from "./ui";
import { addNote, reviewText, stepIdOf, stepShows } from "../lib/review";
import { useToasts } from "./Celebrate";
import { fd } from "../lib/text";

export function ReviewFlag({ course, it, steps, pos, onSkip }: { course: Course; it: PathItem | null; steps: Step[]; pos: number; onSkip(): void }) {
  const lang = useLang(), rt = reviewText(lang);
  const toast = useToasts((s) => s.push);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const step = steps[pos];
  const save = () => {
    const note = text.trim();
    if (!note || !it) return;
    const l = lang === "ps" ? "ps" : "fa";
    const title = it.kind === "lesson" ? course.lessons[it.id]?.title ?? it.id : `${it.kind} · ${course.units[it.unit]?.title ?? it.chapter}`;
    addNote({
      at: new Date().toISOString(), course: course.id, lang: l,
      itemId: it.id, itemKind: it.kind, itemTitle: title, unitId: it.chapter,
      lessonFile: it.kind === "lesson" ? `content/courses/${course.id}/lessons/${it.id}/${l}.json` : null,
      unitFile: `content/courses/${course.id}/units/${it.chapter}/${l}.json`,
      card: pos + 1, cards: steps.length, stepKind: step?.kind ?? "", stepId: stepIdOf(step), shows: stepShows(step), note,
    });
    setText(""); setOpen(false);
    toast({ kind: "text", icon: "sparkles", text: rt.saved });
  };
  return (
    <>
      <div className="review-bar" data-testid="review-bar">
        <span className="review-badge">{rt.badge} {fd(pos + 1)}/{fd(steps.length)}</span>
        <button type="button" className="btn small review-flag" onClick={() => setOpen(true)} data-testid="review-flag">{rt.flag}</button>
        <button type="button" className="btn small ghost review-skip" onClick={onSkip} data-testid="review-skip">{rt.skip}</button>
      </div>
      {open && (
        <div className="modal" onClick={() => setOpen(false)}>
          <div className="modal-card review-sheet" role="dialog" aria-modal="true" aria-labelledby="review-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="review-title">{rt.title}</h3>
            <p className="muted review-shows" dir="auto">{stepShows(step)}</p>
            <textarea className="answer-input review-note" dir="auto" rows={3} autoFocus value={text} placeholder={rt.placeholder}
              onChange={(e) => setText(e.target.value)} data-testid="review-note" />
            <button type="button" className="btn primary" disabled={!text.trim()} onClick={save} data-testid="review-save">{rt.save}</button>
            <button type="button" className="btn ghost" onClick={() => setOpen(false)}>{rt.cancel}</button>
          </div>
        </div>
      )}
    </>
  );
}
