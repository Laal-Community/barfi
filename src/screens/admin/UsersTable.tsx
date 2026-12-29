// Learners on the admin page. At first only the newest sign-ups show, as cards; "Show all" opens every learner
// (name, username, email, plan) with search, filters, sorting, paging and a CSV download: a table when the column is
// wide, cards on a phone. Data: admin_users() (supabase/migrations/0012_admin_users.sql).
import { memo, useDeferredValue, useMemo, useState } from "react";
import type { ExtraText } from "../../i18n/extra";
import { fd } from "../../lib/text";
import {
  daysSinceLesson, filterUsers, nameOf, newestUsers, planCounts, toCsv, DEFAULT_FILTER, NEWEST_SHOWN,
  type Activity, type AdminUser, type JoinedWithin, type SortKey, type UserFilter,
} from "../../lib/adminUsers";
import { Pick } from "./controls";
import { useWidth } from "./useWidth";
import { SuperBadge } from "../../components/SuperBadge";

type X = ExtraText["admin"];
const PAGE = 25;
/** At this width and above the learners show as a table; below it, as cards. */
const TABLE_MIN = 720;

type Props = { rows: AdminUser[]; x: X; locale: string; providers: string[] };
const dateIn = (df: Intl.DateTimeFormat | null) => (iso: string | null) => (!iso ? "—" : df ? df.format(new Date(iso)) : iso.slice(0, 10));
const useDateFormat = (locale: string) => useMemo(() => { try { return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }); } catch { return null; } }, [locale]);
const planPill = (u: AdminUser, x: X) => <span className={`adm-pill ${u.plan}`}>{u.plan === "plus" ? x.planPlus : x.planFree}</span>;

export default function UsersTable(props: Props) {
  const { rows, x } = props;
  const [all, setAll] = useState(false);
  const counts = useMemo(() => planCounts(rows), [rows]);
  return (
    <section className="adm-users admin-users">
      <div className="adm-plan-sum">
        <span className="adm-pill free">{x.planFree} · {fd(counts.free)}</span>
        <span className="adm-pill plus">{x.planPlus} · {fd(counts.plus)}</span>
        {counts.plus === 0 && <small>{x.allFree}</small>}
      </div>
      {all ? <AllUsers {...props} /> : <NewestUsers {...props} />}
      {rows.length > NEWEST_SHOWN && (
        <div className="adm-show-row">
          <button type="button" className="btn small admin-show-all" aria-expanded={all} onClick={() => setAll((v) => !v)}>
            {all ? x.showLess : `${x.showAll} (${fd(rows.length)})`}
          </button>
        </div>
      )}
    </section>
  );
}

/** The newest sign-ups only, as cards: what the learners tab shows before "Show all". */
function NewestUsers({ rows, x, locale }: Props) {
  const newest = useMemo(() => newestUsers(rows), [rows]);
  const date = dateIn(useDateFormat(locale));
  if (!rows.length) return <p className="adm-card adm-empty">{x.noUsers}</p>;
  return (
    <>
      <small className="adm-muted adm-newest-sum">{x.newestShown(fd(newest.length), fd(rows.length))}</small>
      <ul className="adm-cards">{newest.map((u) => <UserCard key={u.id} u={u} x={x} plan={planPill(u, x)} date={date} />)}</ul>
    </>
  );
}

/** Every learner, with search, filters, sorting, paging and CSV. */
function AllUsers({ rows, x, locale, providers }: Props) {
  const [f, setF] = useState<UserFilter>(DEFAULT_FILTER);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  // unknown width (no layout yet): the table; a phone measures itself before the first paint
  const [box, width] = useWidth<HTMLDivElement>(TABLE_MIN);
  // typing stays instant; the list follows a moment later on slow phones
  const q = useDeferredValue(f.q);
  const shown = useMemo(() => filterUsers(rows, { ...f, q }), [rows, f.plan, f.joined, f.activity, f.provider, f.sort, f.desc, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const at = Math.min(page, pages - 1);
  const set = <K extends keyof UserFilter>(k: K, v: UserFilter[K]) => { setF((o) => ({ ...o, [k]: v })); setPage(0); };
  const sortBy = (k: SortKey) => { setF((o) => ({ ...o, sort: k, desc: o.sort === k ? !o.desc : k !== "name" })); setPage(0); };
  const date = dateIn(useDateFormat(locale));
  const active = (["plan", "joined", "activity", "provider"] as const).filter((k) => f[k] !== DEFAULT_FILTER[k]).length;
  const dirty = active > 0 || f.q !== "" || f.sort !== DEFAULT_FILTER.sort || f.desc !== DEFAULT_FILTER.desc;
  // the table needs both a wide column and a wide screen: on a phone it is always cards, whatever was measured
  const wide = width >= TABLE_MIN && (typeof window === "undefined" || !window.matchMedia || !window.matchMedia(`(max-width: ${TABLE_MIN - 1}px)`).matches);
  const slice = shown.slice(at * PAGE, at * PAGE + PAGE);

  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(shown)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `barfi-learners-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const th = (k: SortKey, label: string) => (
    <th aria-sort={f.sort === k ? (f.desc ? "descending" : "ascending") : "none"}>
      <button type="button" onClick={() => sortBy(k)}>{label}{f.sort === k ? (f.desc ? " ▾" : " ▴") : ""}</button>
    </th>
  );
  const plan = (u: AdminUser) => planPill(u, x);

  return (
    <div ref={box} className="adm-all">

      <div className="adm-search-row">
        <input className="adm-input admin-search" size={1} type="search" enterKeyHint="search" placeholder={x.search} aria-label={x.search}
          value={f.q} onChange={(e) => set("q", e.target.value)} />
        <button type="button" className={`adm-btn ${open ? "on" : ""}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {x.filters}{active > 0 && <em className="adm-badge">{fd(active)}</em>}
        </button>
      </div>

      {open && (
        <div className="adm-filter-grid">
          <Pick label={x.plan} value={f.plan} onChange={(v) => set("plan", v as UserFilter["plan"])}
            options={[["all", x.planAll], ["free", x.planFree], ["plus", x.planPlus]]} />
          <Pick label={x.joined} value={f.joined} onChange={(v) => set("joined", v as JoinedWithin)}
            options={[["all", x.joinedAll], ["1d", x.joined1d], ["7d", x.joined7d], ["30d", x.joined30d], ["90d", x.joined90d]]} />
          <Pick label={x.activity} value={f.activity} onChange={(v) => set("activity", v as Activity)}
            options={[["all", x.activityAll], ["active7", x.active7], ["active30", x.active30], ["idle30", x.idle30], ["never", x.never]]} />
          <Pick label={x.provider} value={f.provider} onChange={(v) => set("provider", v)}
            options={[["all", x.providerAll], ...providers.map((p) => [p, p] as [string, string])]} />
          <Pick label={x.sortBy} value={f.sort} onChange={(v) => set("sort", v as SortKey)}
            options={[["created_at", x.colJoined], ["last_sign_in_at", x.colLastSeen], ["name", x.colName], ["level", x.colLevel], ["total_xp", x.colXp], ["streak", x.colStreak], ["lessons_30d", x.colLessons]]} />
          <Pick label="⇅" value={f.desc ? "desc" : "asc"} onChange={(v) => set("desc", v === "desc")}
            options={[["desc", x.sortDesc], ["asc", x.sortAsc]]} />
        </div>
      )}

      <div className="adm-bar">
        <small>{x.usersShown(fd(shown.length), fd(rows.length))}</small>
        <span>
          {dirty && <button type="button" className="adm-link" onClick={() => { setF(DEFAULT_FILTER); setPage(0); }}>{x.clear}</button>}
          <button type="button" className="adm-link" disabled={!shown.length} onClick={download}>{x.exportCsv}</button>
        </span>
      </div>

      {!shown.length ? <p className="adm-card adm-empty">{x.noUsers}</p> : wide ? (
        <div className="adm-card adm-table-wrap admin-users-scroll">
          <table className="adm-table">
            <thead>
              <tr>
                {th("name", x.colName)}<th>{x.colEmail}</th><th>{x.colPlan}</th>
                {th("level", x.colLevel)}{th("total_xp", x.colXp)}{th("streak", x.colStreak)}{th("lessons_30d", x.colLessons)}
                {th("created_at", x.colJoined)}{th("last_sign_in_at", x.colLastSeen)}
              </tr>
            </thead>
            <tbody>
              {slice.map((u) => (
                <tr key={u.id}>
                  <td><div className="adm-name"><b>{nameOf(u)}<SuperBadge userId={u.id} /></b>{u.username && u.display_name.trim() && <small dir="ltr">@{u.username}</small>}</div></td>
                  <td className="adm-mail" dir="ltr" title={u.email ?? ""}>{u.email ?? "—"}<small> · {u.provider}</small></td>
                  <td>{plan(u)}</td>
                  <td>{fd(u.level)}</td><td>{fd(u.total_xp)}</td><td>{fd(u.streak)}</td>
                  <td title={daysSinceLesson(u) === null ? x.never : undefined}>{fd(u.lessons_30d)}</td>
                  <td>{date(u.created_at)}</td><td>{date(u.last_sign_in_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="adm-cards">{slice.map((u) => <UserCard key={u.id} u={u} x={x} plan={plan(u)} date={date} />)}</ul>
      )}

      {pages > 1 && (
        <nav className="adm-pager" aria-label={x.page(fd(at + 1), fd(pages))}>
          <button type="button" className="adm-btn" disabled={at === 0} onClick={() => setPage(at - 1)} aria-label={x.prev}>‹</button>
          <small>{x.page(fd(at + 1), fd(pages))}</small>
          <button type="button" className="adm-btn" disabled={at >= pages - 1} onClick={() => setPage(at + 1)} aria-label={x.next}>›</button>
        </nav>
      )}
    </div>
  );
}

const UserCard = memo(function UserCard({ u, x, plan, date }: { u: AdminUser; x: X; plan: React.ReactNode; date(iso: string | null): string }) {
  const since = daysSinceLesson(u);
  return (
    <li className="adm-card adm-user admin-user-row">
      <div className="adm-user-head">
        <span className="adm-avatar" aria-hidden="true">{(nameOf(u).replace(/^@/, "")[0] ?? "?").toUpperCase()}</span>
        <div className="adm-user-id">
          <b className="admin-user-name" dir="auto">{nameOf(u)}<SuperBadge userId={u.id} /></b>
          {u.username && u.display_name.trim() && <small dir="ltr">@{u.username}</small>}
        </div>
        {plan}
      </div>
      <div className="adm-mailrow" dir="ltr" title={u.email ?? ""}><span className="adm-mail">{u.email ?? "—"}</span><small>· {u.provider}</small></div>
      <dl className="adm-facts">
        <div><dt>{x.colLevel}</dt><dd>{fd(u.level)}</dd></div>
        <div><dt>{x.colXp}</dt><dd>{fd(u.total_xp)}</dd></div>
        <div><dt>{x.colStreak}</dt><dd>{fd(u.streak)}</dd></div>
        <div><dt>{x.colLessons}</dt><dd>{fd(u.lessons_30d)}</dd></div>
      </dl>
      <div className="adm-dates">
        <span>{x.colJoined}: {date(u.created_at)}</span>
        {u.last_sign_in_at && <span>{x.colLastSeen}: {date(u.last_sign_in_at)}</span>}
        <span>{x.lastLesson}: {since === null ? x.never : date(u.last_lesson)}</span>
      </div>
    </li>
  );
});
