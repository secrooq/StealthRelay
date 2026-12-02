"use client";

import { useState } from "react";
import Link from "next/link";
import TurnstileWidget from "./TurnstileWidget";
import { Loader2, CheckCircle2, ArrowRight } from "lucide-react";

interface SovereignNewsletterBannerProps {
  title?: string;
  description?: string;
  category?: string;
  pricingLink?: { href: string; label: string };
  className?: string;
}

export default function SovereignNewsletterBanner({
  title = "Subscribe to Security Bulletins",
  description = "Receive zero-day vulnerability disclosures, post-quantum cryptography advisories, and sovereign workspace releases. Delivered directly to your inbox with zero tracking.",
  category = "POST-QUANTUM INTEL // ZERO TRACKING",
  pricingLink = { href: "/pricing", label: "Explore Pricing & Plans" },
  className = ""
}: SovereignNewsletterBannerProps) {
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    if (!turnstileToken) {
      setStatus({ type: "error", message: "Please complete the anti-bot security challenge below." });
      return;
    }

    setLoading(true);
    setStatus(null);

    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, turnstileToken }),
      });

      const data = await res.json();

      if (res.ok) {
        setStatus({ type: "success", message: data.message || "Secure channel established. Check your inbox soon." });
        setEmail("");
      } else {
        setStatus({ type: "error", message: data.error || "Subscription aborted. Please try again." });
      }
    } catch (error) {
      setStatus({ type: "error", message: "Network interference detected. Verification failed." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className={`py-14 sm:py-20 bg-[#FCFCFA] border-y border-[#EAE7DF] ${className}`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Inside card: Warm Cream (#F5F3EC), outside is Cream White (#FCFCFA) */}
        <div className="bg-[#F5F3EC] border border-[#E8E4D9] rounded-2xl sm:rounded-3xl p-7 sm:p-11 lg:p-14 shadow-2xs">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8 lg:gap-12">
            
            {/* Left side: Heading, description, and link */}
            <div className="flex-1 max-w-2xl text-left">
              {category && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECE8DF] border border-[#DDD8CC] text-slate-700 font-mono text-[11px] font-bold tracking-wider uppercase mb-3.5 shadow-2xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{category}</span>
                </div>
              )}
              <h3 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#111111] tracking-tight leading-snug">
                {title}
              </h3>
              <p className="text-slate-600 text-sm sm:text-base leading-relaxed mt-2.5 font-normal">
                {description}
              </p>
              {pricingLink && (
                <div className="mt-5 flex items-center gap-4 text-xs font-semibold">
                  <Link
                    href={pricingLink.href}
                    className="inline-flex items-center gap-1.5 text-[#111111] hover:text-black font-bold group"
                  >
                    <span>{pricingLink.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              )}
            </div>

            {/* Right side: Email input + Get Bulletins + Turnstile */}
            <div className="w-full lg:w-[420px] shrink-0">
              <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row items-center gap-2 bg-white border border-[#DDD8CC] p-1.5 rounded-2xl shadow-2xs focus-within:border-[#111111] transition-all">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your confidential email"
                    className="w-full sm:flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#111111] outline-none placeholder:text-slate-400 font-sans"
                    disabled={loading}
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full sm:w-auto px-5 py-3 bg-[#111111] hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer transition shadow-2xs flex items-center justify-center gap-2 whitespace-nowrap active:scale-[0.98] disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Syncing...</span>
                      </>
                    ) : (
                      "Get Bulletins"
                    )}
                  </button>
                </div>

                {/* Cloudflare Turnstile Anti-Bot Challenge */}
                <div className="flex justify-start pt-1">
                  <TurnstileWidget onVerify={setTurnstileToken} />
                </div>

                {status && (
                  <div
                    className={`p-3 rounded-xl text-xs border font-sans ${
                      status.type === "success"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-rose-50 border-rose-200 text-rose-700"
                    } flex items-center gap-2`}
                  >
                    {status.type === "success" && <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />}
                    <span>{status.message}</span>
                  </div>
                )}
              </form>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
}
