// Learners on the admin page. At first only the newest sign-ups show, as compact cards that fit a phone; "Show all"
// opens every learner (name, username, email, plan) with search, filters, sorting, paging and a CSV download, in a
// table that scrolls inside its own box. Data: admin_users() (supabase/migrations/0012_admin_users.sql); the page
// already has every row for the growth charts, so the full list reuses them and is only built when it is opened.
import { useMemo, useState } from "react";
import type { ExtraText } from "../../i18n/extra";
import { fd } from "../../lib/text";
import {
  daysSinceLesson, filterUsers, nameOf, newestUsers, planCounts, toCsv, DEFAULT_FILTER, NEWEST_SHOWN,
  type Activity, type AdminUser, type JoinedWithin, type SortKey, type UserFilter,
} from "../../lib/adminUsers";

type X = ExtraText["admin"];
const PAGE = 25;
const SORTS = [["created_at", "colJoined"], ["last_sign_in_at", "colLastSeen"], ["name", "colName"], ["level", "colLevel"],
  ["total_xp", "colXp"], ["streak", "colStreak"], ["lessons_30d", "colLessons"]] as const satisfies readonly (readonly [SortKey, keyof X])[];
type Props = { rows: AdminUser[]; x: X; locale: string; providers: string[] };
const dateIn = (locale: string) => (iso: string | null) => { if (!iso) return "—"; try { return new Date(iso).toLocaleDateString(locale, { dateStyle: "medium" }); } catch { return iso; } };

export default function UsersTable(props: Props) {
  const { rows, x } = props;
  const [all, setAll] = useState(false);
  const more = rows.length > NEWEST_SHOWN;
  const toggle = (
    <button type="button" className="btn small admin-show-all" aria-expanded={all} onClick={() => setAll((v) => !v)}>
      {all ? x.showLess : `${x.showAll} (${fd(rows.length)})`}
    </button>
  );
  return (
    <section className="admin-users">
      {all ? <AllUsers {...props} /> : <NewestUsers {...props} />}
      {more && <div className="admin-show-row">{toggle}</div>}
    </section>
  );
}

/** The newest sign-ups only, as cards: what the admin page shows before "Show all". */
function NewestUsers({ rows, x, locale }: Props) {
  const newest = useMemo(() => newestUsers(rows), [rows]);
  const date = dateIn(locale);
  if (!rows.length) return <p className="card muted admin-empty">{x.noUsers}</p>;
  return (
    <>
      <small className="muted admin-newest-sum">{x.newestShown(fd(newest.length), fd(rows.length))}</small>
      <ul className="card admin-user-list">
        {newest.map((u) => <UserCard key={u.id} u={u} x={x} date={date} />)}
      </ul>
    </>
  );
}

/** One learner as a compact card: name, username, email, plan, sign-up date and sign-in method. */
function UserCard({ u, x, date }: { u: AdminUser; x: X; date: (iso: string | null) => string }) {
  return (
    <li className="admin-user-row">
      <div className="admin-user-main">
        <strong className="admin-user-name" dir="auto">{nameOf(u)}</strong>
        {u.username && u.display_name.trim() && <small className="muted" dir="ltr">@{u.username}</small>}
        <span dir="ltr" className="admin-email admin-user-email">{u.email ?? "—"}</span>
      </div>
      <div className="admin-user-meta">
        <span className={`plan-pill ${u.plan}`}>{u.plan === "plus" ? x.planPlus : x.planFree}</span>
        <small className="muted">{date(u.created_at)}</small>
        <small className="muted">{u.provider}</small>
      </div>
    </li>
  );
}

/** Every learner, with search, filters, sorting, paging and CSV, in a table that scrolls inside its own box. */
function AllUsers({ rows, x, locale, providers }: Props) {
  const [f, setF] = useState<UserFilter>(DEFAULT_FILTER);
  const [page, setPage] = useState(0);
  const shown = useMemo(() => filterUsers(rows, f), [rows, f]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const at = Math.min(page, pages - 1);
  const counts = planCounts(rows);
  const set = <K extends keyof UserFilter>(k: K, v: UserFilter[K]) => { setF((o) => ({ ...o, [k]: v })); setPage(0); };
  const sortBy = (k: SortKey) => { setF((o) => ({ ...o, sort: k, desc: o.sort === k ? !o.desc : k !== "name" })); setPage(0); };
  const date = dateIn(locale);
  const dirty = JSON.stringify(f) !== JSON.stringify(DEFAULT_FILTER);

  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(shown)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `barfi-learners-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const th = (k: SortKey, label: string) => (
    <th aria-sort={f.sort === k ? (f.desc ? "descending" : "ascending") : "none"}>
      <button className="link-btn" onClick={() => sortBy(k)}>{label}{f.sort === k ? (f.desc ? " ▾" : " ▴") : ""}</button>
    </th>
  );

  return (
    <>
      <div className="admin-plan-sum">
        <span className="plan-pill free">{x.planFree}: {fd(counts.free)}</span>
        <span className="plan-pill plus">{x.planPlus}: {fd(counts.plus)}</span>
        {counts.plus === 0 && <small className="muted">{x.allFree}</small>}
      </div>
      <input className="answer-input admin-search" type="search" placeholder={x.search} aria-label={x.search}
        value={f.q} onChange={(e) => set("q", e.target.value)} />
      <div className="admin-filters">
        <label>{x.plan}
          <select value={f.plan} onChange={(e) => set("plan", e.target.value as UserFilter["plan"])}>
            <option value="all">{x.planAll}</option><option value="free">{x.planFree}</option><option value="plus">{x.planPlus}</option>
          </select>
        </label>
        <label>{x.joined}
          <select value={f.joined} onChange={(e) => set("joined", e.target.value as JoinedWithin)}>
            <option value="all">{x.joinedAll}</option><option value="1d">{x.joined1d}</option><option value="7d">{x.joined7d}</option>
            <option value="30d">{x.joined30d}</option><option value="90d">{x.joined90d}</option>
          </select>
        </label>
        <label>{x.activity}
          <select value={f.activity} onChange={(e) => set("activity", e.target.value as Activity)}>
            <option value="all">{x.activityAll}</option><option value="active7">{x.active7}</option><option value="active30">{x.active30}</option>
            <option value="idle30">{x.idle30}</option><option value="never">{x.never}</option>
          </select>
        </label>
        <label>{x.provider}
          <select value={f.provider} onChange={(e) => set("provider", e.target.value)}>
            <option value="all">{x.providerAll}</option>
            {providers.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        {/* On a phone the list is cards with no column headers to tap, so sorting is a menu. */}
        <label className="admin-narrow-only">{x.sortBy}
          <select value={f.sort} onChange={(e) => { const k = e.target.value as SortKey; setF((o) => ({ ...o, sort: k, desc: k !== "name" })); setPage(0); }}>
            {SORTS.map(([k, label]) => <option key={k} value={k}>{x[label]}</option>)}
          </select>
        </label>
      </div>
      <div className="admin-table-bar">
        <small className="muted">{x.usersShown(fd(shown.length), fd(rows.length))}</small>
        <span>
          {dirty && <button className="link-btn" onClick={() => { setF(DEFAULT_FILTER); setPage(0); }}>{x.clear}</button>}
          <button className="link-btn" disabled={!shown.length} onClick={download}>{x.exportCsv}</button>
        </span>
      </div>

      {!shown.length ? <p className="card muted admin-empty">{x.noUsers}</p> : <>
        <ul className="card admin-user-list admin-users-scroll admin-narrow-only">
          {shown.slice(at * PAGE, at * PAGE + PAGE).map((u) => <UserCard key={u.id} u={u} x={x} date={date} />)}
        </ul>
        <div className="card admin-table-wrap admin-users-scroll admin-wide-only">
          <table className="admin-table">
            <thead>
              <tr>
                {th("name", x.colName)}<th>{x.colEmail}</th><th>{x.colPlan}</th>
                {th("level", x.colLevel)}{th("total_xp", x.colXp)}{th("streak", x.colStreak)}{th("lessons_30d", x.colLessons)}
                {th("created_at", x.colJoined)}{th("last_sign_in_at", x.colLastSeen)}
              </tr>
            </thead>
            <tbody>
              {shown.slice(at * PAGE, at * PAGE + PAGE).map((u) => {
                const d = daysSinceLesson(u);
                return (
                  <tr key={u.id}>
                    <td><strong dir="auto">{nameOf(u)}</strong>{u.username && u.display_name.trim() && <>{" "}<small className="muted" dir="ltr">@{u.username}</small></>}</td>
                    <td dir="ltr" className="admin-email">{u.email ?? "—"}<small className="muted"> · {u.provider}</small></td>
                    <td><span className={`plan-pill ${u.plan}`}>{u.plan === "plus" ? x.planPlus : x.planFree}</span>
                      {u.plan === "plus" && u.plus_until && <small className="muted"> {x.plusUntil(date(u.plus_until))}</small>}</td>
                    <td>{fd(u.level)}</td><td>{fd(u.total_xp)}</td><td>{fd(u.streak)}</td>
                    <td title={d === null ? x.never : undefined}>{fd(u.lessons_30d)}</td>
                    <td>{date(u.created_at)}</td><td>{date(u.last_sign_in_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </>}
      {pages > 1 && (
        <div className="admin-pager">
          <button className="btn small" disabled={at === 0} onClick={() => setPage(at - 1)}>{x.prev}</button>
          <small className="muted">{x.page(fd(at + 1), fd(pages))}</small>
          <button className="btn small" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>{x.next}</button>
        </div>
      )}
    </>
  );
}
