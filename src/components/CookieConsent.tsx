"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Cookie, Check, SlidersHorizontal } from "lucide-react";

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
    clarity?: (...args: any[]) => void;
  }
}

interface ConsentState {
  necessary: boolean;
  analytics: boolean;
  marketing: boolean;
  timestamp?: number;
}

export default function CookieConsent() {
  const [isVisible, setIsVisible] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [analyticsAllowed, setAnalyticsAllowed] = useState(true);
  const [marketingAllowed, setMarketingAllowed] = useState(false);
  const pathname = usePathname();

  const isEnclaveRoute = 
    pathname?.startsWith('/meeting') || 
    pathname?.startsWith('/embed') || 
    pathname?.startsWith('/stealthadmin') || 
    pathname?.startsWith('/admin');

  useEffect(() => {
    try {
      const stored = localStorage.getItem("stealth_cookie_consent_v2");
      if (!stored && !isEnclaveRoute) {
        const timer = setTimeout(() => setIsVisible(true), 1200);
        return () => clearTimeout(timer);
      } else if (stored) {
        const parsed: ConsentState = JSON.parse(stored);
        setAnalyticsAllowed(parsed.analytics);
        setMarketingAllowed(parsed.marketing);
        if (typeof window !== "undefined" && typeof window.gtag === "function") {
          window.gtag("consent", "update", {
            ad_storage: parsed.marketing ? "granted" : "denied",
            analytics_storage: parsed.analytics ? "granted" : "denied",
            ad_user_data: parsed.marketing ? "granted" : "denied",
            ad_personalization: parsed.marketing ? "granted" : "denied"
          });
        }
        if (typeof window !== "undefined" && typeof window.clarity === "function") {
          window.clarity("consent", Boolean(parsed.analytics));
        }
      }
    } catch {
      setIsVisible(true);
    }

    const handleReopen = () => {
      setShowPreferences(true);
      setIsVisible(true);
    };

    window.addEventListener("stealth-open-cookie-preferences", handleReopen);
    return () => window.removeEventListener("stealth-open-cookie-preferences", handleReopen);
  }, [pathname, isEnclaveRoute]);

  const applyConsentSignals = (analytics: boolean, marketing: boolean) => {
    const consentPayload: ConsentState = {
      necessary: true,
      analytics,
      marketing,
      timestamp: Date.now()
    };

    try {
      localStorage.setItem("stealth_cookie_consent_v2", JSON.stringify(consentPayload));
      localStorage.setItem("stealth_consent_given", "true");
    } catch (e) {
      console.warn("[Consent] Could not write to localStorage:", e);
    }

    // Google Consent Mode v2 Update Signal
    if (typeof window !== "undefined" && typeof window.gtag === "function") {
      window.gtag("consent", "update", {
        ad_storage: marketing ? "granted" : "denied",
        analytics_storage: analytics ? "granted" : "denied",
        ad_user_data: marketing ? "granted" : "denied",
        ad_personalization: marketing ? "granted" : "denied"
      });
    }

    // Microsoft Clarity Consent Signal
    if (typeof window !== "undefined" && typeof window.clarity === "function") {
      window.clarity("consent", Boolean(analytics));
    }

    setIsVisible(false);
    setShowPreferences(false);
  };

  const handleAcceptAll = () => {
    setAnalyticsAllowed(true);
    setMarketingAllowed(true);
    applyConsentSignals(true, true);
  };

  const handleRejectNonEssential = () => {
    setAnalyticsAllowed(false);
    setMarketingAllowed(false);
    applyConsentSignals(false, false);
  };

  const handleSaveCustom = () => {
    applyConsentSignals(analyticsAllowed, marketingAllowed);
  };

  if (!isVisible || isEnclaveRoute) return null;

  return (
    <aside 
      aria-label="Cookie and Privacy Consent Banner"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-xl z-[999] animate-in slide-in-from-bottom-5 duration-300"
    >
      <div className="bg-white/95 backdrop-blur-md border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xl shadow-black/10 text-[#111111]">
        
        {/* Banner Header */}
        <div className="flex items-start gap-3.5 mb-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0 mt-0.5 text-emerald-700">
            <Cookie className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#111111]">
                Privacy &amp; Cookie Consent
              </h3>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                GCM v2
              </span>
            </div>
            <p className="text-xs text-slate-600 font-sans leading-relaxed">
              We use strictly necessary technical cookies to operate our zero-knowledge cryptographic fabric. With your permission, we also use aggregated analytics and attribution signals to improve stability. You can customize your preferences anytime.
            </p>
          </div>
        </div>

        {/* Granular Preferences Accordion */}
        {showPreferences && (
          <div className="mt-4 pt-4 border-t border-[#E5E7EB] space-y-3 animate-in fade-in duration-200">
            {/* Strictly Necessary (Locked) */}
            <div className="flex items-start justify-between gap-4 p-3 rounded-xl bg-slate-50 border border-[#E5E7EB]">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900">Strictly Necessary</span>
                  <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                    Always Active
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Essential for cryptographic key derivation in memory, CSRF defense, and session integrity.
                </p>
              </div>
              <input 
                type="checkbox" 
                checked 
                disabled 
                className="mt-1 h-4 w-4 rounded text-emerald-600 bg-slate-200 border-slate-300 cursor-not-allowed"
              />
            </div>

            {/* Analytics */}
            <div className="flex items-start justify-between gap-4 p-3 rounded-xl bg-white border border-[#E5E7EB]">
              <div>
                <span className="text-xs font-semibold text-slate-900">Performance &amp; Analytics</span>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Aggregated telemetry via Google Analytics 4 &amp; Microsoft Clarity to diagnose latency and UX. Zero PII.
                </p>
              </div>
              <input 
                type="checkbox" 
                checked={analyticsAllowed} 
                onChange={(e) => setAnalyticsAllowed(e.target.checked)}
                className="mt-1 h-4 w-4 rounded text-emerald-600 border-slate-300 focus:ring-emerald-500 cursor-pointer"
              />
            </div>

            {/* Marketing & Ads */}
            <div className="flex items-start justify-between gap-4 p-3 rounded-xl bg-white border border-[#E5E7EB]">
              <div>
                <span className="text-xs font-semibold text-slate-900">Marketing &amp; Attribution</span>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Anonymous ad conversion attribution for Google Ads campaigns. Never sold or linked to files.
                </p>
              </div>
              <input 
                type="checkbox" 
                checked={marketingAllowed} 
                onChange={(e) => setMarketingAllowed(e.target.checked)}
                className="mt-1 h-4 w-4 rounded text-emerald-600 border-slate-300 focus:ring-emerald-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 text-[11px] text-slate-500 font-mono">
            <Link href="/cookie-policy" className="hover:text-black underline underline-offset-2">
              Cookie Policy
            </Link>
            <span>•</span>
            <Link href="/privacy" className="hover:text-black underline underline-offset-2">
              Privacy Policy
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {!showPreferences ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowPreferences(true)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-black bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 inline mr-1" />
                  Customize
                </button>
                <button
                  type="button"
                  onClick={handleRejectNonEssential}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-black bg-white hover:bg-slate-50 border border-[#E5E7EB] rounded-lg transition"
                >
                  Essential Only
                </button>
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#111111] hover:bg-black rounded-lg transition shadow-xs flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Accept All
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowPreferences(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-black transition"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleSaveCustom}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#111111] hover:bg-black rounded-lg transition shadow-xs"
                >
                  Save Preferences
                </button>
              </>
            )}
          </div>
        </div>

      </div>
    </aside>
  );
}
