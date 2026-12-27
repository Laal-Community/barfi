// Text Barfi: type any question, Barfi answers in text in the chosen language (Dari, Pashto or English).
// No time limit, no session. The chat is kept on this device only (src/tutor/chat.ts) and can be cleared; it is never
// sent to Supabase or stored on the server. Answers are rendered as React text (formatReply), never as HTML.
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CHAT_PLACEHOLDER, type TutorText } from "../../i18n/tutor";
import { askBarfi, clearChat, formatReply, loadChat, saveChat, MAX_CHAT_INPUT, type ChatDeps, type ChatLang, type ChatMsg, type ChatResult } from "../chat";
import { TIcon } from "./icons";
import { superText, type SuperText } from "../../i18n/superPlan";
import { useTutorPlan } from "../plan";
import { Art } from "../../components/ui";

const CHAT_LANGS: ChatLang[] = ["fa", "ps", "en"];
const dirOf = (l: ChatLang | undefined) => (l === "en" ? "ltr" : "rtl");
const toLocalDigits = (n: number, l: string) => (l === "en" ? String(n) : String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]));
let seq = 0;
const newId = () => `${Date.now().toString(36)}-${(seq++).toString(36)}`;

export interface TextBarfiProps {
  tt: TutorText;
  uiLang: "fa" | "ps";
  chatLang: ChatLang;
  onChatLang(l: ChatLang): void;
  /** Barfi Super strings (limits, upsell) and the way to the Buy Super page. */
  st?: SuperText;
  onBuySuper?(): void;
  /** For tests: replaces the network call. */
  ask?: (lang: ChatLang, history: Pick<ChatMsg, "role" | "text">[], deps?: ChatDeps, onText?: (soFar: string) => void) => Promise<ChatResult>;
}

export function TextBarfi({ tt, uiLang, chatLang, onChatLang, st = superText(uiLang), onBuySuper = () => {}, ask = askBarfi }: TextBarfiProps) {
  const quota = useTutorPlan((p) => p.chat);
  const freeLeft = quota?.plan === "free" ? quota.remaining : null;
  const [limited, setLimited] = useState(false);
  const [msgs, setMsgs] = useState<ChatMsg[]>(loadChat);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  /** Barfi's answer while it is still being written (streamed); null before the first word arrives. */
  const [streamed, setStreamed] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const alive = useRef(true);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => { alive.current = false; }, []);
  useEffect(() => { saveChat(msgs); }, [msgs]);
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [msgs.length, pending, problem, streamed !== null]);

  const tooLong = draft.trim().length > MAX_CHAT_INPUT;

  async function run(history: ChatMsg[]) {
    setPending(true); setProblem(null); setLimited(false); setStreamed(null);
    const r = await ask(chatLang, history, undefined, (soFar) => { if (alive.current) setStreamed(soFar); });
    if (!alive.current) return;
    setPending(false); setStreamed(null);
    if (r.ok) setMsgs([...history, { id: newId(), role: "barfi", text: r.reply, lang: chatLang }]);
    else if (r.problem === "limit") setLimited(true);
    else setProblem(r.problem === "super-busy" ? st.superBusy : r.problem === "sign-in" ? st.signIn : r.problem === "too-long" ? tt.chatTooLong(toLocalDigits(MAX_CHAT_INPUT, uiLang)) : tt.problems[r.problem as keyof TutorText["problems"]] ?? tt.problems.error);
  }

  function send() {
    const text = draft.trim();
    if (!text || pending || tooLong || freeLeft === 0) return;
    const history = [...msgs, { id: newId(), role: "user" as const, text }];
    setMsgs(history); setDraft("");
    void run(history);
  }
  const retry = () => { if (!pending && msgs[msgs.length - 1]?.role === "user") void run(msgs); };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } };
  const doClear = () => { clearChat(); setMsgs([]); setProblem(null); setConfirmClear(false); };

  return (
    <section className="card tb-chat" data-testid="text-barfi" aria-label={tt.tabText}>
      <div className="tb-tools">
        <div className="tb-langs" role="radiogroup" aria-label={tt.chatLangLabel}>
          <span className="tb-langs-label"><TIcon name="globe" />{tt.chatLangLabel}</span>
          {CHAT_LANGS.map((l) => (
            <button key={l} type="button" role="radio" aria-checked={chatLang === l} data-testid={`chat-lang-${l}`} className={`tb-lang ${chatLang === l ? "on" : ""}`}
              lang={l === "en" ? "en" : l} dir={dirOf(l)} onClick={() => onChatLang(l)}>{tt.chatLangs[l]}</button>
          ))}
        </div>
        {msgs.length > 0 && !confirmClear && (
          <button type="button" className="tb-clear" data-testid="chat-clear" onClick={() => setConfirmClear(true)} aria-label={tt.chatClear} title={tt.chatClear}><TIcon name="trash" /></button>
        )}
      </div>
      {confirmClear && (
        <div className="tb-confirm" role="alertdialog" aria-label={tt.chatClearConfirm}>
          <span>{tt.chatClearConfirm}</span>
          <button type="button" className="btn small danger" data-testid="chat-clear-yes" onClick={doClear}>{tt.chatClear}</button>
          <button type="button" className="btn small ghost" onClick={() => setConfirmClear(false)}>{tt.back}</button>
        </div>
      )}

      <div className="tb-log" role="log" aria-live="polite" data-testid="chat-log">
        {msgs.length === 0 && <Bubble role="barfi" text={tt.chatHello} dir="rtl" who={tt.barfi} />}
        {msgs.map((m) => <Bubble key={m.id} role={m.role} text={m.text} dir={m.role === "barfi" ? dirOf(m.lang) : "auto"} who={m.role === "barfi" ? tt.barfi : tt.you} />)}
        {pending && streamed && <div data-testid="chat-streaming"><Bubble role="barfi" text={streamed} dir={dirOf(chatLang)} who={tt.barfi} /></div>}
        {pending && !streamed && <div className="tb-msg barfi tb-typing" data-testid="chat-thinking" role="status"><span className="tb-dots" aria-hidden="true"><i /><i /><i /></span>{tt.chatThinking}</div>}
        {problem && (
          <p className="tutor-notice" role="alert" data-testid="chat-problem">
            <span>{problem}</span>
            {msgs[msgs.length - 1]?.role === "user" && <button type="button" className="link-btn" onClick={retry}>{tt.chatRetry}</button>}
          </p>
        )}
        {(limited || freeLeft === 0) && (
          <div className="super-upsell card" role="alert" data-testid="chat-limit">
            <strong><Art name="sparkles" className="art-lead" />{st.chatLimitTitle}</strong>
            <p>{st.chatLimitBody}</p>
            <button type="button" className="btn primary wide" data-testid="get-super" onClick={onBuySuper}>{st.getSuper}</button>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="tb-compose">
        <textarea data-testid="chat-input" value={draft} rows={1} dir={draft ? "auto" : dirOf(chatLang)} lang={draft ? undefined : chatLang} placeholder={CHAT_PLACEHOLDER[chatLang] ?? tt.chatPlaceholder} aria-label={CHAT_PLACEHOLDER[chatLang] ?? tt.chatPlaceholder} enterKeyHint="send"
          onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} aria-invalid={tooLong} />
        <button type="button" className="tb-send" data-testid="chat-send" disabled={!draft.trim() || pending || tooLong || freeLeft === 0} onClick={send} aria-label={tt.chatSend} title={tt.chatSend}><TIcon name="send" /></button>
      </div>
      {freeLeft !== null && freeLeft > 0 && <p className="tb-hint th-free" data-testid="chat-free-left">{st.msgsLeft(toLocalDigits(freeLeft, uiLang))}</p>}
      {tooLong && <p className="tb-hint" role="status">{tt.chatTooLong(toLocalDigits(MAX_CHAT_INPUT, uiLang))}</p>}
      <p className="th-privacy"><TIcon name="lock" />{tt.chatSaved}</p>
    </section>
  );
}

const ARABIC_SCRIPT = /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/;
/** A line with any Dari/Pashto letters reads right-to-left; a line only in Latin letters (an English example) left-to-right,
 *  so its full stop and question mark stay in place inside a Dari or Pashto answer. */
export const lineDir = (l: { spans: { text: string }[] }) => (ARABIC_SCRIPT.test(l.spans.map((s) => s.text).join("")) ? "rtl" : "ltr");

function Bubble({ role, text, dir, who }: { role: "user" | "barfi"; text: string; dir: "rtl" | "ltr" | "auto"; who: string }) {
  // the screen-reader label sits outside the text so it never decides the text's direction
  if (role === "user") return <div className="tb-msg user"><span className="sr-only">{who}: </span><span className="tb-text" dir={dir}>{text}</span></div>;
  const lines = formatReply(text);
  return (
    <div className="tb-msg barfi" dir={dir}>
      <span className="sr-only">{who}: </span>
      {lines.map((l, i) => (
        <p key={i} className={l.kind === "li" ? "tb-li" : undefined}>
          {l.kind === "li" && <span className="tb-mark">{l.marker}</span>}
          <span className="tb-line" dir={lineDir(l)}>{l.spans.map((s, j) => (s.bold ? <strong key={j}>{s.text}</strong> : <span key={j}>{s.text}</span>))}</span>
        </p>
      ))}
    </div>
  );
}
