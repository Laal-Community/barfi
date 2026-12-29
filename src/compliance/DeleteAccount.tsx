// "Delete my account and data" (launch checklist, data deletion): a signed-in learner erases their account and
// everything saved with it from inside the app (lib/sync deleteMyAccount → public.delete_my_account, migration 0022).
// Asks first in the app's own dialog, with a confirmation the learner must tick; "keep" is the default focus.
import { useState } from "react";
import { useComplianceT } from "../i18n/compliance";
import { useEscape } from "../lib/escape";
import { useBack } from "../lib/back";

const sync = () => import("../lib/sync");

export function DeleteAccountButton() {
  const c = useComplianceT();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  if (done) return <p className="account-msg ok" role="status">{c.deleted}</p>;
  return (
    <>
      <button type="button" className="btn ghost danger small delete-account-btn" onClick={() => setOpen(true)}>{c.deleteOpen}</button>
      {open && <DeleteAccountDialog onClose={() => setOpen(false)} onDeleted={() => { setOpen(false); setDone(true); }} />}
    </>
  );
}

export function DeleteAccountDialog({ onClose, onDeleted, run }: {
  onClose(): void; onDeleted(): void;
  /** Tests pass their own; the app calls lib/sync. */
  run?: () => Promise<{ ok: true } | { ok: false; problem: "missing" | "admin" | "network" | "other" }>;
}) {
  const c = useComplianceT();
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => { if (!busy) onClose(); };
  useEscape(true, close);
  useBack(true, close);
  async function go() {
    if (!sure || busy) return;
    setBusy(true); setError(null);
    try {
      const r = await (run ? run() : (await sync()).deleteMyAccount());
      if (r.ok) onDeleted(); else setError(c.deleteErrors[r.problem]);
    } catch { setError(c.deleteErrors.other); } finally { setBusy(false); }
  }
  return (
    <div className="modal" onClick={close}>
      <div className="modal-card delete-account-card" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-body" onClick={(e) => e.stopPropagation()}>
        <h3 id="delete-title">{c.deleteTitle}</h3>
        <p id="delete-body">{c.deleteBody}</p>
        <ul className="delete-list">{c.deleteList.map((x) => <li key={x}>{x}</li>)}</ul>
        <label className="check-line">
          <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} disabled={busy} />
          <span>{c.deleteConfirmLabel}</span>
        </label>
        {error && <p className="account-msg bad" role="alert">{error}</p>}
        <button type="button" className="btn primary" autoFocus onClick={close} disabled={busy}>{c.deleteKeep}</button>
        <button type="button" className="btn ghost danger" disabled={!sure || busy} onClick={() => void go()}>{busy ? c.deleting : c.deleteConfirm}</button>
      </div>
    </div>
  );
}
