// The admin page: sign-in stats and growth charts, every learner with their plan, sales, app errors and the list of
// admins, on tabs so a phone shows one thing at a time. Only shown when is_admin() says so; every action is checked
// again on the server (supabase/migrations/0005_admin.sql, 0012_admin_users.sql, 0013_admin_sales.sql,
// 0014_client_errors.sql, 0015_protect_first_admin.sql, 0020_super_barfi.sql for the Super Barfi tab). Sales and errors load when their tab opens and say which migration to run if the server
// does not have them yet. Loaded on demand, with its own stylesheet.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useT, useLang, Art } from "../components/ui";
import { useX } from "../i18n/extra";
import { useOps } from "../i18n/ops";
import { fd } from "../lib/text";
import { useCloud } from "../lib/supabase";
import { adminAdd, adminList, adminRemove, adminStats, looksLikeEmail, type AdminRow, type AdminStats } from "../lib/admin";
import { adminUsers, providersOf, type AdminUser } from "../lib/adminUsers";
import { recentSignups } from "../lib/adminRecent";
import UsersTable from "./admin/UsersTable";
import GrowthCharts from "./admin/GrowthCharts";
import SalesPanel from "./admin/SalesPanel";
import ErrorsPanel from "./admin/ErrorsPanel";
import { Seg } from "./admin/controls";
import AdminsList from "./admin/AdminsList";
import ContentPanel, { contentTabLabel } from "./admin/ContentPanel";
import SuperPanel from "./admin/SuperPanel";
import DiscountPanel from "./admin/DiscountPanel";
import { planText } from "../i18n/plans";
import { superText } from "../i18n/superPlan";
import { isProtectedAdmin } from "../lib/adminConfig";
import { SuperBadge } from "../components/SuperBadge";
import "./admin/admin.css";

type Tab = "overview" | "users" | "super" | "codes" | "sales" | "errors" | "content" | "admins";

export default function Admin({ onBack }: { onBack(): void }) {
  const t = useT(), x = useX().admin, ops = useOps(), lang = useLang();
  const me = useCloud((c) => c.user?.email?.toLowerCase() ?? "");
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [admins, setAdmins] = useState<AdminRow[] | null>(null);
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const locale = lang === "ps" ? "ps-AF" : "fa-AF";
  const dtf = useMemo(() => { try { return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }); } catch { return null; } }, [locale]);
  const when = (iso: string) => (dtf ? dtf.format(new Date(iso)) : iso);
  const providers = useMemo(() => (users ? providersOf(users) : []), [users]);
  const recent = useMemo(() => recentSignups(users, stats?.recent), [users, stats]);

  const load = useCallback(async () => {
    setFailed(false); setBusy(true); setReload((n) => n + 1);
    const [s, a, u] = await Promise.all([adminStats(), adminList(), adminUsers()]);
    setBusy(false);
    if (s.ok) setStats(s.data); if (a.ok) setAdmins(a.data); if (u.ok) setUsers(u.data);
    if (!s.ok || !a.ok || !u.ok) setFailed(true);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!looksLikeEmail(email)) return setNote({ ok: false, text: x.invalidEmail });
    setBusy(true);
    const r = await adminAdd(email);
    setBusy(false);
    if (r.ok) { setEmail(""); setNote({ ok: true, text: x.added }); void load(); }
    else setNote({ ok: false, text: r.error === "invalid" ? x.invalidEmail : x.failed });
  };
  const remove = async (target: string) => {
    if (isProtectedAdmin(target)) return;
    if ((admins?.length ?? 0) <= 1) return setNote({ ok: false, text: x.lastAdmin });
    if (!confirm(x.confirmRemove(target))) return;
    setBusy(true);
    const r = await adminRemove(target);
    setBusy(false);
    if (r.ok) { setNote({ ok: true, text: x.removed }); void load(); }
    else setNote({ ok: false, text: r.error === "last" ? x.lastAdmin : x.failed });
  };

  const stat = (val: number | undefined, label: string) => (
    <div className="adm-card adm-stat"><strong>{val === undefined ? "–" : fd(val)}</strong><span>{label}</span></div>
  );
  const loading = <p className="adm-muted">{x.loading}</p>;

  return (
    <div className="adm admin-page">
      <button className="link-btn back-link" onClick={onBack}>‹ {t.profile}</button>
      <div className="adm-head">
        <h1 className="page-title"><Art name="shield" className="art-lead" />{x.title}</h1>
        <button type="button" className="adm-btn" disabled={busy} onClick={() => void load()} aria-label={x.refresh}>{busy ? "…" : "↻"}</button>
      </div>
      {stats?.at && <small className="adm-muted adm-updated">{x.updated(when(stats.at))}</small>}
      {failed && <p className="adm-note bad" role="status">{x.failed} <button className="adm-link" onClick={() => void load()}>{x.retry}</button></p>}

      <div className="adm-tabs">
        <Seg label={x.title} value={tab} onChange={(v) => setTab(v as Tab)}
          options={[["overview", x.tabOverview], ["users", users ? `${x.users} · ${fd(users.length)}` : x.users], ["super", superText(lang).admin.tab], ["codes", planText(lang).admin.codes.tab], ["sales", ops.sales.tab], ["errors", ops.errors.tab], ["content", contentTabLabel(lang)], ["admins", x.admins]]} />
      </div>

      {tab === "overview" && (
        <>
          <div className="adm-stats">
            {stat(stats?.total, x.totalAccounts)}
            {stat(stats?.new_24h, x.new24h)}
            {stat(stats?.new_7d, x.new7d)}
            {stat(stats?.active_24h, x.active24h)}
            {stat(stats?.active_7d, x.active7d)}
          </div>
          <h2 className="adm-h2">{x.growth}</h2>
          {users ? <GrowthCharts rows={users} x={x} locale={locale} providers={providers} /> : !failed && loading}
          <h2 className="adm-h2">{x.recentSignups}</h2>
          <ul className="adm-card adm-list recent">
            {recent.map((r) => (
              <li key={r.key} className="adm-recent">
                <div className="adm-recent-id">
                  {r.name && <b dir="auto">{r.name}<SuperBadge userId={r.key} /></b>}
                  <span dir="ltr" className="adm-mailrow" title={r.email}><span className="adm-mail">{r.email || "—"}</span>{r.provider && <small>· {r.provider}</small>}</span>
                </div>
                <small className="adm-recent-date">{when(r.created_at)}</small>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === "users" && (users ? <UsersTable rows={users} x={x} locale={locale} providers={providers} /> : !failed && loading)}

      {tab === "super" && <SuperPanel lang={lang} locale={locale} reload={reload} retryText={x.retry} loadingText={x.loading} />}
      {tab === "codes" && <DiscountPanel lang={lang} locale={locale} reload={reload} retryText={x.retry} loadingText={x.loading} />}

      {tab === "sales" && <SalesPanel s={ops.sales} locale={locale} failedText={x.failed} retryText={x.retry} loadingText={x.loading} reload={reload} />}

      {tab === "errors" && <ErrorsPanel e={ops.errors} locale={locale} failedText={x.failed} retryText={x.retry} loadingText={x.loading} reload={reload} />}

      {tab === "content" && <ContentPanel />}

      {tab === "admins" && (
        <>
          <AdminsList admins={admins} me={me} busy={busy} youText={x.you} removeText={x.remove} lastAdminText={x.lastAdmin} onRemove={(e) => void remove(e)} />
          <form className="adm-add" onSubmit={add}>
            <input className="adm-input" size={1} type="email" dir="ltr" inputMode="email" autoComplete="off" placeholder={x.emailPlaceholder} aria-label={x.emailPlaceholder}
              value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} />
            <button className="btn primary small" disabled={busy || !email.trim()}>{x.addAdmin}</button>
          </form>
        </>
      )}
      {note && <p className={`adm-note ${note.ok ? "ok" : "bad"}`} role="status">{note.text}</p>}
    </div>
  );
}
