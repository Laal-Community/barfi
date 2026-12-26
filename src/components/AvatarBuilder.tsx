import { useState } from "react";
import { Avatar, COUNTS, PALETTE, isHex, randomAvatar, type AvatarConfig } from "./Avatar";
import { useT, Art } from "./ui";
import { sfx } from "../lib/sound";
import { fd } from "../lib/text";
import { useStore } from "../store";
import { ownedAccessories } from "../lib/shop";

type Part = Exclude<keyof AvatarConfig, "bgHex" | "bgArt">;

export function AvatarBuilder({ value, onChange }: { value: AvatarConfig; onChange(a: AvatarConfig): void }) {
  const t = useT();
  const [tab, setTab] = useState<Part>("skin");
  const owned = useStore((s) => s.owned);
  const accs = ownedAccessories(owned ?? []);
  // Accessories come from the gem shop; the tab shows only once the learner owns one.
  const parts: Part[] = ["skin", "hair", "hairColor", "head", "headColor", "eyes", "mouth", "glasses", "jewel", "shirt", "bg", ...(accs.length > 1 ? ["acc" as const] : [])];
  const set = (k: Part, v: number) => { sfx.select(); onChange({ ...value, [k]: v, ...(k === "bg" ? { bgHex: undefined } : {}) }); };
  const colors = (PALETTE as Record<string, string[]>)[tab];
  const names: Partial<Record<Part, string[]>> = { hair: t.hairNames, head: t.headNames, eyes: t.eyeNames, mouth: t.mouthNames, glasses: t.glassesNames, jewel: t.jewelNames, acc: t.accNames };
  const choices = tab === "acc" ? accs : Array.from({ length: COUNTS[tab as keyof typeof COUNTS] ?? 0 }, (_, i) => i);
  return (
    <div className="builder">
      <div className="builder-preview">
        <Avatar a={value} size={150} />
        <button type="button" className="btn ghost small" onClick={() => { sfx.select(); onChange({ ...randomAvatar(), acc: value.acc }); }}><Art name="dice" className="art-lead" />{t.randomize}</button>
      </div>
      <div className="builder-tabs" role="tablist">
        {parts.map((p) => <button key={p} type="button" role="tab" aria-selected={tab === p} className={tab === p ? "active" : ""} onClick={() => setTab(p)}>{t.avatarParts[p]}</button>)}
      </div>
      <div className="builder-options">
        {colors
          ? <>
            {colors.map((c, i) => { const on = value[tab] === i && !(tab === "bg" && isHex(value.bgHex)); return <button key={c} type="button" aria-label={`${t.avatarParts[tab]} ${fd(i + 1)}`} aria-pressed={on} className={`swatch ${on ? "selected" : ""}`} style={{ background: c }} onClick={() => set(tab, i)} />; })}
            {tab === "bg" && <>
              {/* The learner's own colour: the native picker, so it works the same on the web and in the apps. */}
              <label className={`swatch swatch-custom ${isHex(value.bgHex) ? "selected" : ""}`} style={isHex(value.bgHex) ? { background: value.bgHex } : undefined} title={t.customColor}>
                <span aria-hidden>+</span>
                <input type="color" aria-label={t.customColor} value={isHex(value.bgHex) ? value.bgHex : "#3b78c2"} onChange={(e) => onChange({ ...value, bgHex: e.target.value })} />
              </label>
              <p className="builder-sub">{t.bgArtTitle}</p>
              {Array.from({ length: COUNTS.bgArt }, (_, i) => (
                <button key={`art${i}`} type="button" aria-pressed={(value.bgArt ?? 0) === i} aria-label={t.bgArtNames[i]} className={`part-opt ${(value.bgArt ?? 0) === i ? "selected" : ""}`} onClick={() => { sfx.select(); onChange({ ...value, bgArt: i }); }}>
                  <Avatar a={{ ...value, bgArt: i }} size={58} /><small>{t.bgArtNames[i]}</small>
                </button>
              ))}
            </>}
          </>
          : choices.map((i) => (
            <button key={i} type="button" aria-pressed={(value[tab] ?? 0) === i} aria-label={names[tab]?.[i] ?? `${t.avatarParts[tab]} ${fd(i + 1)}`} className={`part-opt ${(value[tab] ?? 0) === i ? "selected" : ""}`} onClick={() => set(tab, i)}>
              <Avatar a={{ ...value, [tab]: i }} size={58} /><small>{names[tab]?.[i]}</small>
            </button>
          ))}
      </div>
    </div>
  );
}
