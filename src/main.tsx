/* eslint react-refresh/only-export-components: off */
import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { initializeStorage } from "./services/storage";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";
import "./styles.css";

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } { return { hasError: true }; }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Mellow AI encountered a rendering error", error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) return <main className="fatal-screen"><div><img src="/mellow-icon.png" alt="" /><h1>Let’s try that again.</h1><p>Mellow AI ran into a small problem while opening this screen.</p><button type="button" onClick={() => window.location.reload()}>Reload Mellow AI</button></div></main>;
    return this.props.children;
  }
}

function Bootstrap() {
  const [ready, setReady] = useState(false);
  useEffect(() => { void initializeStorage().catch((error: unknown) => console.error("Could not initialize local storage", error)).finally(() => setReady(true)); }, []);
  if (!ready) return <main className="loading-screen"><img src="/mellow-icon.png" alt="" /><span>Opening your workspace…</span></main>;
  return <App />;
}

createRoot(document.getElementById("root")!).render(<AppErrorBoundary><Bootstrap /></AppErrorBoundary>);
