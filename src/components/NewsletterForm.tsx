"use client";

import { useState } from "react";
import TurnstileWidget from "./TurnstileWidget";
import { Loader2, CheckCircle2 } from "lucide-react";

export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    if (!turnstileToken) {
      setStatus({ type: "error", message: "Please complete the anti-bot security challenge." });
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
        setStatus({ type: "success", message: data.message || "Secure link established. Check your inbox soon." });
        setEmail("");
      } else {
        setStatus({ type: "error", message: data.error || "Synchronization aborted. Please try again." });
      }
    } catch (error) {
      setStatus({ type: "error", message: "Network interference detected. Verification failed." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-2 bg-white border border-[#E5E7EB] p-1.5 rounded-2xl shadow-xs transition-all duration-200 focus-within:border-[#111111]">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your confidential email address"
            className="flex-1 bg-transparent border-none outline-none text-[#111111] px-4 py-3 text-sm placeholder:text-slate-400 font-sans focus:ring-0"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading}
            className="sm:w-auto w-full px-6 py-3 bg-[#111111] hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-[0.98]"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Syncing...</span>
              </>
            ) : (
              "Get Security Bulletins"
            )}
          </button>
        </div>

        {/* Turnstile Injection Zone */}
        <div className="mt-1 flex justify-center">
          <TurnstileWidget onVerify={setTurnstileToken} />
        </div>

        {status && (
          <div
            className={`mt-2 p-3.5 rounded-xl text-xs border font-sans ${
              status.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-700"
            } flex items-center gap-2.5`}
          >
            {status.type === "success" && <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />}
            <span>{status.message}</span>
          </div>
        )}
      </form>
    </div>
  );
}
