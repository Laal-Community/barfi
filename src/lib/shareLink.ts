// Sharing an invite link: the phone's share sheet, the browser's, or copying the link (used by the normal and the pro
// invite cards).
import { isNative } from "./platform";

export async function copyText(s: string) {
  try { await navigator.clipboard.writeText(s); } catch {
    const el = document.createElement("textarea"); el.value = s; document.body.appendChild(el); el.select(); document.execCommand("copy"); el.remove();
  }
}

/** Share `text` with `url`. Returns "copied" when it fell back to copying the link. */
export async function shareLink(text: string, url: string, dialogTitle: string): Promise<"shared" | "copied" | "cancel"> {
  if (isNative()) {
    try { const { Share } = await import("@capacitor/share"); await Share.share({ title: "Barfi", text, url, dialogTitle }); return "shared"; }
    catch (e) { if (String((e as Error)?.message ?? e).toLowerCase().includes("cancel")) return "cancel"; }
  } else if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try { await navigator.share({ title: "Barfi", text, url }); return "shared"; }
    catch (e) { if ((e as Error)?.name === "AbortError") return "cancel"; }
  }
  await copyText(url);
  return "copied";
}
