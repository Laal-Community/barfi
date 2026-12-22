// Catches a crash while drawing the app, reports it (lib/errorReport, when reporting is on) and shows a short "something
// broke" card with a button that opens the app again, instead of a blank screen. Progress lives in the store and the
// cloud, so reloading loses nothing.
import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportError } from "../lib/errorReport";
import { useOps } from "../i18n/ops";
import { CastMoment } from "./CastMoment";

function Crashed() {
  const c = useOps().crash;
  return (
    <div className="crash-card" role="alert" style={{ maxWidth: 420, margin: "18vh auto 0", padding: "24px 20px", textAlign: "center" }}>
      <CastMoment kind="error" who="barfi" className="crash-cast" />
      <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>{c.title}</h1>
      <p style={{ margin: "0 0 18px", opacity: 0.8 }}>{c.body}</p>
      <button type="button" className="btn primary" onClick={() => location.reload()}>{c.reload}</button>
    </div>
  );
}

export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) {
    // The component stack says where it broke; keep it under the error's own stack.
    if (info.componentStack && error instanceof Error) {
      try { error.stack = `${error.stack ?? ""}\n--- component stack ---${info.componentStack}`; } catch { /* read-only stack */ }
    }
    reportError(error, "react");
  }
  render() { return this.state.failed ? <Crashed /> : this.props.children; }
}
