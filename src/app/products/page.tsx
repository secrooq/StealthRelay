import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ShieldCheck, Lock } from "lucide-react";
import { ALL_16_SOVEREIGN_PRODUCTS } from "@/data/products16";

export const metadata: Metadata = {
  title: "All Encrypted Products — StealthRelay",
  description:
    "Explore the complete StealthRelay zero-knowledge suite: Stealth Relay, Stealth Vault, Stealth Vanish, Stealth Pass, Notes, Chat, Meetings, CRM, Sign, and Bookings.",
};

export default function ProductsDirectoryPage() {
  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] py-14 sm:py-20 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E5E7EB] text-xs font-mono font-semibold text-neutral-700">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Zero-Knowledge Workspace Suite</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[#111111]">
            16 Encrypted Apps. One Sovereign Vault.
          </h1>
          <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
            Every StealthRelay module encrypts payloads client-side inside browser memory before transit — unified under one workspace and shared storage pool.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ALL_16_SOVEREIGN_PRODUCTS.map((product) => (
            <div
              key={product.id}
              className="bg-white border border-[#E5E7EB] hover:border-[#111111] rounded-2xl p-5 flex flex-col justify-between transition shadow-2xs"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 font-semibold">
                    {product.categoryLabel}
                  </span>
                  <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                </div>
                <h2 className="text-base font-bold text-[#111111]">{product.title}</h2>
                <p className="text-xs text-neutral-600 leading-relaxed">{product.tagline}</p>
              </div>
              <div className="pt-4 mt-4 border-t border-neutral-100 flex items-center justify-between gap-2">
                <Link
                  href={product.productHref}
                  className="text-xs font-semibold text-[#111111] hover:underline inline-flex items-center gap-1"
                >
                  <span>Architecture</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
                <Link
                  href={product.href}
                  className="px-2.5 py-1 rounded-lg bg-[#111111] hover:bg-black text-white text-[11px] font-semibold transition"
                >
                  Open App
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
