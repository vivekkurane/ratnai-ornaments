"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/**
 * Cloudflare Turnstile bot check. The widget adds a hidden
 * `cf-turnstile-response` input inside the form, which the server verifies.
 * Changing `resetSignal` issues a fresh token (tokens are single-use).
 */
export function Turnstile({
  siteKey,
  language,
  resetSignal,
  onStatusChange,
}: {
  siteKey: string;
  language: string;
  resetSignal: number;
  onStatusChange?: (ready: boolean) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [loaded, setLoaded] = useState(
    () => typeof window !== "undefined" && Boolean(window.turnstile),
  );
  const statusRef = useRef(onStatusChange);
  useEffect(() => {
    statusRef.current = onStatusChange;
  });

  useEffect(() => {
    const api = window.turnstile;
    if (!loaded || !api || !container.current || widgetId.current) return;
    widgetId.current = api.render(container.current, {
      sitekey: siteKey,
      language,
      theme: "light",
      size: "flexible",
      callback: () => statusRef.current?.(true),
      "expired-callback": () => statusRef.current?.(false),
      "error-callback": () => statusRef.current?.(false),
    });
    return () => {
      if (widgetId.current) api.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [loaded, siteKey, language]);

  useEffect(() => {
    if (resetSignal && widgetId.current) {
      statusRef.current?.(false);
      window.turnstile?.reset(widgetId.current);
    }
  }, [resetSignal]);

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setLoaded(true)}
      />
      <div ref={container} className="min-h-[65px]" />
    </>
  );
}
