// @vitest-environment jsdom
// Launch checklist: the cookie notice asks only when there is something to ask (analytics on in the build) and gives
// "allow" and "no" the same weight; a "no" never loads Google Analytics. The delete-account dialog needs a tick
// before it deletes, keeps "keep" as the default, closes on Escape, and shows the server's problem in words.
// Onboarding asks the age group before the name, and a learner under 13 cannot continue without a parent's consent.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ConsentBanner } from "./ConsentBanner";
import { DeleteAccountDialog } from "./DeleteAccount";
import { CONSENT_KEY, readConsent, setAnalyticsConsent, useConsent, needsConsentQuestion } from "../lib/consent";
import { COMPLIANCE_TEXT } from "../i18n/compliance";
import { useStore } from "../store";
import { Onboarding } from "../screens/Onboarding";
import { ProgressSchema } from "../lib/progress";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const fa = COMPLIANCE_TEXT.fa;

let el: HTMLDivElement, root: Root;
beforeEach(() => {
  localStorage.clear();
  useConsent.setState({ consent: null });
  useStore.setState({ language: "fa" });
  el = document.createElement("div"); document.body.append(el); root = createRoot(el);
});
afterEach(() => { act(() => root.unmount()); el.remove(); });
const buttons = () => [...el.querySelectorAll("button")];
const byText = (t: string) => buttons().find((b) => b.textContent?.includes(t))!;

describe("cookie notice", () => {
  it("asks only when analytics is on and nothing was answered", () => {
    expect(needsConsentQuestion(null, false)).toBe(false);
    expect(needsConsentQuestion(null, true)).toBe(true);
    expect(needsConsentQuestion({ analytics: false, at: 1, v: 1 }, true)).toBe(false);
    act(() => root.render(<ConsentBanner enabled={false} />));
    expect(el.querySelector(".consent-banner")).toBeNull();
  });

  it("offers allow and no with the same look, links the cookie policy, and remembers a no without loading GA", () => {
    act(() => root.render(<ConsentBanner enabled />));
    const allow = byText(fa.consentAccept), no = byText(fa.consentDecline);
    expect(allow.className).toBe(no.className);
    expect(el.querySelector("a")?.getAttribute("href")).toContain("cookies");
    act(() => no.click());
    expect(readConsent()?.analytics).toBe(false);
    expect(JSON.parse(localStorage.getItem(CONSENT_KEY)!).analytics).toBe(false);
    expect(document.getElementById("barfi-gtag")).toBeNull();
    expect(el.querySelector(".consent-banner")).toBeNull();
  });

  it("a later yes is saved too", () => {
    act(() => setAnalyticsConsent(true));
    expect(readConsent()?.analytics).toBe(true);
  });
});

describe("delete my account", () => {
  it("does nothing until the learner ticks the box, then deletes once", async () => {
    const run = vi.fn().mockResolvedValue({ ok: true });
    const onDeleted = vi.fn();
    act(() => root.render(<DeleteAccountDialog onClose={() => {}} onDeleted={onDeleted} run={run} />));
    expect(document.activeElement?.textContent).toBe(fa.deleteKeep);
    const del = byText(fa.deleteConfirm);
    expect(del.disabled).toBe(true);
    act(() => (el.querySelector("input[type=checkbox]") as HTMLInputElement).click());
    expect(del.disabled).toBe(false);
    await act(async () => { del.click(); });
    expect(run).toHaveBeenCalledTimes(1);
    expect(onDeleted).toHaveBeenCalled();
  });

  it("explains a server without the function yet, and closes on Escape", async () => {
    const run = vi.fn().mockResolvedValue({ ok: false, problem: "missing" });
    const onClose = vi.fn();
    act(() => root.render(<DeleteAccountDialog onClose={onClose} onDeleted={() => {}} run={run} />));
    act(() => (el.querySelector("input[type=checkbox]") as HTMLInputElement).click());
    await act(async () => { byText(fa.deleteConfirm).click(); });
    expect(el.querySelector("[role=alert]")?.textContent).toBe(fa.deleteErrors.missing);
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(onClose).toHaveBeenCalled();
  });
});

describe("age question in onboarding", () => {
  it("comes before the name, and under 13 needs a parent's consent", () => {
    useStore.setState({ language: "fa", profile: null });
    act(() => root.render(<Onboarding />));
    expect(el.textContent).toContain(fa.ageQ);
    const next = () => el.querySelector(".session-foot .btn") as HTMLButtonElement;
    expect(next().disabled).toBe(true);
    act(() => byText(fa.ages.u13).click());
    expect(el.textContent).toContain(fa.parentTitle);
    expect(next().disabled).toBe(true);
    act(() => (el.querySelector(".parent-consent input[type=checkbox]") as HTMLInputElement).click());
    expect(next().disabled).toBe(false);
    act(() => byText(fa.ages["16+"]).click());
    expect(el.querySelector(".parent-consent")).toBeNull();
    expect(next().disabled).toBe(false);
  });

  it("keeps the age group and parent's consent in saved progress, and drops junk", () => {
    const p = ProgressSchema.parse({ profile: { name: "M", level: 0, reason: 0, goal: 1, age: "u13", parentConsent: true } });
    expect(p.profile).toMatchObject({ age: "u13", parentConsent: true });
    const q = ProgressSchema.parse({ profile: { name: "M", level: 0, reason: 0, goal: 1, age: "12" } });
    expect(q.profile?.age).toBeUndefined();
  });
});
