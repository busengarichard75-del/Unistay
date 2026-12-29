// src/components/ErrorBoundary.tsx
"use client";

import { Component, ReactNode } from "react";
import { AlertTriangle, RefreshCw, Phone } from "lucide-react";
import { logClientError } from "@/lib/errorLogger";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: string | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: error.message };
  }

  componentDidMount() {
    if (typeof window === "undefined") return;
    window.addEventListener("error", this.handleGlobalError);
    window.addEventListener("unhandledrejection", this.handleUnhandledRejection);
  }

  componentWillUnmount() {
    if (typeof window === "undefined") return;
    window.removeEventListener("error", this.handleGlobalError);
    window.removeEventListener(
      "unhandledrejection",
      this.handleUnhandledRejection
    );
  }

  handleGlobalError = (event: ErrorEvent) => {
    logClientError({
      message: event.message || "Unhandled error",
      stack: event.error?.stack,
      name: event.error?.name,
      url: event.filename,
    });
  };

  handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const message =
      typeof reason === "string"
        ? reason
        : reason?.message || "Unhandled promise rejection";

    logClientError({
      message,
      stack: reason?.stack,
      name: reason?.name,
    });
  };

  componentDidCatch(error: Error, errorInfo: any) {
    console.error("❌ ErrorBoundary caught:", error, errorInfo);

    // ⭐ Log to admin error monitor
    logClientError({
      message: error?.message || "Unknown error",
      stack: error?.stack,
      name: error?.name,
      extra: { componentStack: errorInfo?.componentStack?.slice(0, 1000) },
    });

    // Auto-recover once from stale chunk errors after a new deployment
    const isChunkError =
      error?.name === "ChunkLoadError" ||
      error?.message?.includes("Failed to load chunk") ||
      error?.message?.includes("Loading chunk");

    if (isChunkError && typeof window !== "undefined") {
      const reloadKey = "pezazm_chunk_reload_attempted";
      if (!sessionStorage.getItem(reloadKey)) {
        sessionStorage.setItem(reloadKey, "1");
        window.location.reload();
      }
    }
  }

  handleRetry = () => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("pezazm_chunk_reload_attempted");
    }
    window.location.reload();
  };

  handleContact = () => {
    window.open(
      "mailto:pezaaccommodation@gmail.com?subject=pezazm%20Error%20Report"
    );
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const msg = this.state.error?.message || "";

      const isChunkError =
        this.state.error?.name === "ChunkLoadError" ||
        msg.includes("Failed to load chunk") ||
        msg.includes("Loading chunk");

      const isNetworkError =
        msg.includes("network") ||
        msg.includes("offline") ||
        msg.includes("fetch");

      const isFirestoreError =
        msg.includes("Firestore") || msg.includes("firestore");

      let userMessage =
        "Something went wrong on pezazm. We've logged the issue and will look into it.";

      if (isChunkError) {
        userMessage =
          "A new version of pezazm is available. Please refresh the page to load the latest update.";
      } else if (isNetworkError) {
        userMessage =
          "You appear to be offline or having network issues. Please check your internet connection and try again.";
      } else if (isFirestoreError) {
        userMessage =
          "We're having trouble connecting to our servers. Please try again in a few moments.";
      } else if (msg.includes("404") || msg.includes("not found")) {
        userMessage =
          "The page you're looking for doesn't exist or has been removed.";
      } else if (msg.includes("permission")) {
        userMessage =
          "You don't have permission to view this page. Please log in.";
      }

      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
            <div className="mb-4 flex items-center gap-3 text-red-600">
              <AlertTriangle size={28} />
              <h2 className="text-xl font-bold">
                {isChunkError ? "Update Available" : "Something went wrong"}
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-gray-600">
              {userMessage}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={this.handleRetry}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--nexora-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--nexora-primary-hover)]"
              >
                <RefreshCw size={16} />
                {isChunkError ? "Refresh Page" : "Try Again"}
              </button>
              <button
                onClick={this.handleContact}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-200"
              >
                <Phone size={16} />
                Contact Support
              </button>
            </div>
            <p className="mt-4 text-center text-xs text-gray-400">
              pezazm.com · Error: {msg.slice(0, 80)}...
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}