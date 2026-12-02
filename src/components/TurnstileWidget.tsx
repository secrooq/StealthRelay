"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { TURNSTILE_SITE_KEY } from "@/lib/constants";

interface TurnstileWidgetProps {
  onVerify: (token: string) => void;
  theme?: "light" | "dark" | "auto";
  resetKey?: string | number;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: string | HTMLElement,
        params: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        }
      ) => string;
      reset?: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

export default function TurnstileWidget({
  onVerify,
  theme = "light",
  resetKey = 0,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | undefined>(undefined);
  const onVerifyRef = useRef(onVerify);
  const prevResetKeyRef = useRef(resetKey);
  const [isReady, setIsReady] = useState(
    () => typeof window !== "undefined" && Boolean(window.turnstile?.render)
  );
  const [siteKey, setSiteKey] = useState(() => TURNSTILE_SITE_KEY || "");
  const siteKeyRef = useRef(siteKey);
  const [isVerified, setIsVerified] = useState(false);
  const [hasError, setHasError] = useState(false);

  // Keep latest callback ref without triggering Turnstile widget teardown on parent re-renders.
  useEffect(() => {
    onVerifyRef.current = onVerify;
  }, [onVerify]);

  useEffect(() => {
    siteKeyRef.current = siteKey;
  }, [siteKey]);

  useEffect(() => {
    let active = true;
    async function fetchConfig() {
      try {
        const res = await fetch("/api/auth/turnstile-config", { cache: "no-store" });
        const data = await res.json();
        const remoteKey = typeof data?.siteKey === "string" ? data.siteKey.trim() : "";
        if (!active) return;
        if (remoteKey && remoteKey !== siteKeyRef.current) {
          setSiteKey(remoteKey);
          setHasError(false);
        } else if (!remoteKey && !siteKeyRef.current) {
          setHasError(true);
        }
      } catch (err) {
        if (!active) return;
        if (!siteKeyRef.current) {
          console.error("Failed to load Turnstile config:", err);
          setHasError(true);
        }
      }
    }
    void fetchConfig();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const checkReady = () => {
      if (typeof window !== "undefined" && typeof window.turnstile?.render === "function") {
        setIsReady(true);
        return true;
      }
      return false;
    };

    if (!checkReady()) {
      const interval = setInterval(() => {
        if (checkReady()) clearInterval(interval);
      }, 150);
      return () => clearInterval(interval);
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!isReady || !container || !window.turnstile?.render || !siteKey) return;

    if (widgetIdRef.current) {
      try {
        window.turnstile.remove(widgetIdRef.current);
      } catch {}
      widgetIdRef.current = undefined;
    }
    container.innerHTML = "";

    let widgetId: string | undefined;

    try {
      widgetId = window.turnstile.render(container, {
        sitekey: siteKey,
        theme,
        callback: (token: string) => {
          setIsVerified(true);
          setHasError(false);
          onVerifyRef.current(token);
        },
        "expired-callback": () => {
          setIsVerified(false);
          onVerifyRef.current("");
        },
        "error-callback": () => {
          setHasError(true);
        },
      });
      widgetIdRef.current = widgetId;
    } catch (e) {
      console.warn("[TURNSTILE] Render exception:", e);
      setHasError(true);
    }

    return () => {
      if (window.turnstile && widgetId) {
        try {
          window.turnstile.remove(widgetId);
        } catch {}
      }
      if (container) {
        container.innerHTML = "";
      }
      widgetIdRef.current = undefined;
    };
  }, [isReady, siteKey, theme]);

  useEffect(() => {
    if (prevResetKeyRef.current === resetKey) return;
    prevResetKeyRef.current = resetKey;
    setIsVerified(false);
    onVerifyRef.current("");
    if (typeof window !== "undefined" && window.turnstile?.reset && widgetIdRef.current) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {}
    }
  }, [resetKey]);

  return (
    <div className="turnstile-container flex flex-col items-center justify-center my-1 w-full min-h-[65px]">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onLoad={() => {
          if (typeof window !== "undefined" && typeof window.turnstile?.render === "function") {
            setIsReady(true);
          }
        }}
        onError={() => {
          setHasError(true);
        }}
      />
      <div ref={containerRef} className="flex justify-center" />
      {hasError && !isVerified && (
        <div className="mt-2 text-center">
          <p className="text-[11px] text-rose-600 font-medium">
            Security challenge unavailable. Reload page or verify network access.
          </p>
        </div>
      )}
    </div>
  );
}
