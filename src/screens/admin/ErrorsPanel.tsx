// App errors on the admin page: crashes reported by the app (website and Android) and the serverless functions,
// grouped by error, most recent first, with count, last seen, page and version; the stack opens on demand.
// Data: admin_errors(p_days) (supabase/migrations/0014_client_errors.sql). Without that function on the server yet it
// says which migration to run.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { OpsText } from "../../i18n/ops";
import { fd } from "../../lib/text";
import type { AdminError } from "../../lib/admin";
import { adminErrors, errorTotals, headline, ERROR_RANGE_DAYS, type ErrorGroup, type ErrorRange } from "../../lib/adminErrors";
import { Seg } from "./controls";

type E = OpsText["errors"];

export default function ErrorsPanel({ e, locale, failedText, retryText, loadingText, reload }: {
  e: E; locale: string; failedText: string; retryText: string; loadingText: string; reload: number;
}) {
  const [range, setRange] = useState<ErrorRange>("7d");
  const [rows, setRows] = useState<ErrorGroup[] | null>(null);
  const [error, setError] = useState<AdminError | null>(null);
  const load = useCallback(async () => {
    setError(null);
    const r = await adminErrors(ERROR_RANGE_DAYS[range]);
    if (r.ok) setRows(r.data); else { setRows(null); setError(r.error); }
  }, [range]);
  useEffect(() => { void load(); }, [load, reload]);
  const df = useMemo(() => { try { return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }); } catch { return null; } }, [locale]);
  const when = (iso: string) => (df ? df.format(new Date(iso)) : iso.slice(0, 16));

  if (error === "missing") return <p className="adm-card adm-note bad adm-migrate" role="status">{e.missing}</p>;
  if (error) return <p className="adm-note bad" role="status">{failedText} <button className="adm-link" onClick={() => void load()}>{retryText}</button></p>;

  const tot = rows ? errorTotals(rows) : null;
  return (
    <section className="adm-errors admin-errors">
      <div className="adm-controls">
        <Seg label={e.range} value={range} onChange={(v) => setRange(v as ErrorRange)}
          options={[["1d", e.range1], ["7d", e.range7], ["30d", e.range30]]} />
      </div>
      {!rows ? <p className="adm-muted">{loadingText}</p> : !rows.length ? <p className="adm-card adm-empty">{e.empty}</p> : (
        <>
          <small className="adm-muted adm-updated">{e.total(fd(tot!.groups), fd(tot!.count))}</small>
          <ul className="adm-cards">
            {rows.map((g) => (
              <li key={g.fingerprint} className="adm-card adm-user adm-error">
                <div className="adm-user-head">
                  <span className="adm-count" title={e.count}>{e.times(fd(g.count))}</span>
                  <b className="adm-grow adm-err-msg" dir="ltr" title={g.message}>{headline(g.message)}</b>
                </div>
                <div className="adm-dates">
                  <span>{e.lastSeen}: {when(g.last_seen)}</span>
                  <span>{e.route}: <code dir="ltr">{g.route ?? "—"}</code></span>
                  <span>{e.version}: <code dir="ltr">{g.app_version ?? "—"}</code></span>
                  <span>{e.platform}: {g.platform}{g.source ? ` · ${g.source}` : ""}</span>
                  {g.users > 0 && <span>{e.usersN(fd(g.users))}</span>}
                </div>
                {g.stack && (
                  <details className="adm-stack">
                    <summary>{e.showStack}</summary>
                    <pre dir="ltr">{g.stack}</pre>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
