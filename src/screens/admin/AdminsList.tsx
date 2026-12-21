// The Admins tab's list: the protected first admin always first and without a remove button (it looks like any
// other row otherwise), then the rest in server order. The last admin can't be removed either.
import type { AdminRow } from "../../lib/admin";
import { isProtectedAdmin, orderAdmins } from "../../lib/adminConfig";

interface Props {
  admins: AdminRow[] | null; me: string; busy: boolean;
  youText: string; removeText: string; lastAdminText: string;
  onRemove(email: string): void;
}

export default function AdminsList({ admins, me, busy, youText, removeText, lastAdminText, onRemove }: Props) {
  const rows = orderAdmins(admins ?? []);
  const last = rows.length <= 1;
  return (
    <ul className="adm-card adm-list">
      {rows.map((a) => (
        <li key={a.email}>
          <span dir="ltr" className="adm-mail">{a.email}{a.email === me ? ` (${youText})` : ""}</span>
          {!isProtectedAdmin(a.email) && (
            <button className="adm-link danger" disabled={busy || last} title={last ? lastAdminText : undefined} onClick={() => onRemove(a.email)}>{removeText}</button>
          )}
        </li>
      ))}
    </ul>
  );
}
