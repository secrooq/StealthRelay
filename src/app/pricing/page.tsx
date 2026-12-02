"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ShieldCheck,
  Check,
  Lock,
  Sparkles,
  ArrowRight,
  HelpCircle,
  Zap,
  Globe2,
  ChevronDown,
  X,
  Layers,
  CreditCard,
  Tag,
} from "lucide-react";
import {
  computeScaledTierLimits,
  isDowngradePlan,
  normalizeStealthPlan,
  type StealthTierId,
} from "@/lib/plans";
import { saveCheckoutIntent } from "@/lib/checkoutIntent";

type TierConfig = {
  id: string;
  planCode: StealthTierId;
  name: string;
  badge: string;
  tagline: string;
  monthlyPrice: number;
  annualMonthlyPrice: number;
  annualTotal: number;
  usersSummary: string;
  workspacesPerSeat: number;
  maxWorkspaces: number;
  maxSeats: number;
  maxUsers: number;
  storageGb: number;
  storageDisplay: string;
  description: string;
  ctaLabel: string;
  highlighted?: boolean;
  popularTag?: string;
  features: string[];
};

export default function PricingPage() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();

  const [billingPeriod, setBillingPeriod] = useState<"annual" | "monthly">("annual");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const [currentPlan, setCurrentPlan] = useState<StealthTierId | null>(null);
  const [currentCycle, setCurrentCycle] = useState<string>("yearly");
  const [currentSeats, setCurrentSeats] = useState<number>(1);
  const [currentMaxWorkspaces, setCurrentMaxWorkspaces] = useState<number>(1);
  const [promoBanner, setPromoBanner] = useState<{ code: string; name: string; discountType: string; discountValue: number } | null>(null);

  // Plan seat selection modal before proceeding to payment/signup
  const [selectedTierForPurchase, setSelectedTierForPurchase] = useState<TierConfig | null>(null);
  const [seatsToBuy, setSeatsToBuy] = useState<number>(1);

  useEffect(() => {
    if (authStatus !== "authenticated") {
      setCurrentPlan(null);
      setCurrentSeats(1);
      setCurrentMaxWorkspaces(1);
      return;
    }
    fetch("/api/billing/manage", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && !data.error && data.plan) {
          setCurrentPlan(normalizeStealthPlan(data.plan));
          setCurrentCycle(data.billingCycle === "monthly" ? "monthly" : "yearly");
          setCurrentSeats(Math.max(1, Number(data.seats || 1)));
          setCurrentMaxWorkspaces(Math.max(1, Number(data.maxWorkspaces || 1)));
        }
      })
      .catch(() => {});
  }, [authStatus]);

  const isAnnual = billingPeriod === "annual";
  const cycleQuery = isAnnual ? "yearly" : "monthly";

  const tiers: TierConfig[] = [
    {
      id: "free",
      planCode: "FREE",
      name: "Free",
      badge: "INDIVIDUAL",
      tagline: "Zero-knowledge starter workspace.",
      monthlyPrice: 0,
      annualMonthlyPrice: 0,
      annualTotal: 0,
      usersSummary: "1 WS • 1 User",
      workspacesPerSeat: 1,
      maxWorkspaces: 1,
      maxSeats: 1,
      maxUsers: 1,
      storageGb: 2,
      storageDisplay: "2 GB Combined Storage",
      description: "Every StealthRelay product unlocked in one private 2 GB workspace.",
      ctaLabel: "Start Free Forever",
      features: [
        "1 Workspace included",
        "1 User per workspace",
        "2 GB Combined Stealth Vault Storage",
        "All 16 StealthRelay Products Included",
        "Zero-Knowledge Multi-Region Encryption",
        "Community Support",
      ],
    },
    {
      id: "starter",
      planCode: "STARTER",
      name: "Starter",
      badge: "SMALL TEAMS",
      tagline: "Collaborative multi-workspace suite.",
      monthlyPrice: 19,
      annualMonthlyPrice: 15,
      annualTotal: 180,
      usersSummary: "3 WS • 5 Users/WS",
      workspacesPerSeat: 3,
      maxWorkspaces: 3,
      maxSeats: 20,
      maxUsers: 5,
      storageGb: 100,
      storageDisplay: "100 GB Combined Storage",
      description: "Includes 3 workspaces, up to 5 users/workspace, and 100 GB combined storage per seat. Scales proportionally when buying extra seats.",
      ctaLabel: "Upgrade to Starter",
      features: [
        "3 Workspaces per seat (6 WS for 2 seats)",
        "Up to 5 Users/WS (5 max/seat, 10 max for 2 seats)",
        "100 GB Combined Storage/seat (200 GB for 2 seats)",
        "All 16 StealthRelay Products Included",
        "Multi-Workspace Admin View",
        "Direct Email Support",
      ],
    },
    {
      id: "pro",
      planCode: "PRO",
      name: "Pro",
      badge: "GROWING TEAMS",
      tagline: "High-capacity team sovereignty.",
      monthlyPrice: 49,
      annualMonthlyPrice: 41,
      annualTotal: 492,
      usersSummary: "5 WS • 10 Users/WS",
      workspacesPerSeat: 5,
      maxWorkspaces: 5,
      maxSeats: 20,
      maxUsers: 10,
      storageGb: 500,
      storageDisplay: "500 GB Combined Storage",
      description: "Includes 5 workspaces, up to 10 users/workspace, and 500 GB combined storage per seat. Scales proportionally with additional seats.",
      ctaLabel: "Get Pro Access",
      highlighted: true,
      popularTag: "MOST POPULAR",
      features: [
        "5 Workspaces per seat (10 WS for 2 seats)",
        "Up to 10 Users/WS (10 max/seat, 20 max for 2 seats)",
        "500 GB Combined Storage/seat (1 TB for 2 seats)",
        "All 16 StealthRelay Products Included",
        "Custom Email Domains & Priority Sharing",
        "Priority 4-Hour Support",
      ],
    },
    {
      id: "enterprise",
      planCode: "ELITE",
      name: "Enterprise",
      badge: "ENTERPRISE",
      tagline: "Full-scale multi-workspace governance.",
      monthlyPrice: 99,
      annualMonthlyPrice: 79,
      annualTotal: 948,
      usersSummary: "10 WS • 30 Users/WS",
      workspacesPerSeat: 10,
      maxWorkspaces: 10,
      maxSeats: 50,
      maxUsers: 30,
      storageGb: 3072,
      storageDisplay: "3 TB Combined Storage",
      description: "Includes 10 workspaces, up to 30 users/workspace, and 3 TB combined storage per seat with full RBAC & governance.",
      ctaLabel: "Deploy Enterprise",
      features: [
        "10 Workspaces per seat (20 WS for 2 seats)",
        "Up to 30 Users/WS (30 max/seat, 60 max for 2 seats)",
        "3 TB Combined Storage/seat (6 TB for 2 seats)",
        "All 16 StealthRelay Products Included",
        "Full RBAC Governance & Multi-Workspace Control",
        "Dedicated 1:1 Support",
      ],
    },
  ];

  const handleSelectPlan = (tier: TierConfig) => {
    if (currentPlan && isDowngradePlan(currentPlan, tier.planCode)) {
      return;
    }

    if (tier.planCode === "FREE") {
      if (authStatus === "authenticated") {
        router.push("/overview");
      } else {
        void import("@/lib/checkoutIntent").then(({ saveCheckoutIntent }) =>
          saveCheckoutIntent({ callbackUrl: "/overview" })
        );
        router.push("/register");
      }
      return;
    }

    setSeatsToBuy(
      currentPlan === tier.planCode ? Math.min(tier.maxSeats, currentSeats + 1) : 1
    );
    setSelectedTierForPurchase(tier);
  };

  const faqs = [
    {
      q: "How do Plan Seats scale workspaces, users, and storage?",
      a: "Every paid seat multiplies your workspaces, total user quota, and combined Vault storage proportionally. For example, 1 Starter seat ($15/mo yearly) includes 3 workspaces, 5 users/ws, and 100 GB combined storage; 2 Starter seats ($30/mo yearly) give 6 workspaces, up to 10 total users (max 5/ws), and 200 GB combined storage. Pro includes 5 workspaces & 500 GB/seat, and Enterprise includes 10 workspaces & 3 TB/seat.",
    },
    {
      q: "Are all StealthRelay products included on every plan?",
      a: "Yes. Free, Starter, Pro, and Enterprise all unlock all 16 encrypted StealthRelay workspace applications. All files, docs, notes, passwords, meetings, and CRM data share your plan's combined Stealth Vault storage pool.",
    },
    {
      q: "Can I apply promo coupons or upgrade later?",
      a: "Yes! Enter any active promo coupon during checkout (site-wide or account-specific) to have Stripe automatically discount your total. You can upgrade plans or add seats anytime; downgrading to a lower tier is disabled to protect encrypted Vault pools.",
    },
    {
      q: "What payment methods are supported?",
      a: "All major credit & debit cards via Stripe Checkout and inline encrypted billing in Account Settings.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] pt-10 pb-24 px-4 sm:px-6 lg:px-8 font-sans">
      {/* Header Section */}
      <div className="max-w-4xl mx-auto text-center space-y-4 mb-10">
        {promoBanner && (
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
            <Tag className="w-3.5 h-3.5 text-emerald-600" />
            <span>
              {promoBanner.name}: Save{" "}
              {promoBanner.discountType === "PERCENT"
                ? `${promoBanner.discountValue}%`
                : `$${promoBanner.discountValue}`}{" "}
              with code <code className="font-mono font-black px-1.5 py-0.5 rounded bg-emerald-100">{promoBanner.code}</code> at checkout
            </span>
          </div>
        )}

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F3F2EE] border border-[#E5E5E2] text-xs font-mono font-semibold text-[#555552]">
          <Lock className="w-3.5 h-3.5 text-emerald-600" />
          <span>ZERO-KNOWLEDGE SUBSCRIPTION PLANS</span>
        </div>

        <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-[#111111]">
          Sovereign pricing that scales with your Vault
        </h1>

        <p className="text-sm sm:text-base text-[#555552] max-w-2xl mx-auto leading-relaxed">
          Every plan unlocks the full StealthRelay workspace suite. Starter starts with 3 workspaces, Pro with 5, and Enterprise with 10 — buy extra seats anytime to multiply workspaces, users, and storage.
        </p>

        {/* Signed-In Current Plan Banner */}
        {authStatus === "authenticated" && currentPlan && (
          <div
            data-testid="pricing-current-plan-banner"
            className="inline-flex flex-wrap items-center justify-center gap-2.5 px-4 py-2 rounded-2xl bg-white border border-[#E5E5E2] text-xs shadow-2xs"
          >
            <span className="text-neutral-500">
              Signed in as <strong className="text-[#111111]">{session?.user?.email}</strong>
            </span>
            <span className="text-neutral-300">•</span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono font-bold text-[11px]">
              Current Plan: {tiers.find((t) => t.planCode === currentPlan)?.name || currentPlan} ({currentSeats} {currentSeats === 1 ? "seat" : "seats"} • {currentMaxWorkspaces} WS • {currentCycle})
            </span>
            <span className="text-neutral-400 text-[11px]">• Upgrades &amp; additional seats enabled</span>
          </div>
        )}

        {/* Billing Cycle Toggle */}
        <div className="pt-2 flex flex-col items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-full bg-[#EFECE6] border border-[#E2DFD7]">
            <button
              type="button"
              id="pricing-toggle-annual"
              onClick={() => setBillingPeriod("annual")}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                isAnnual
                  ? "bg-[#111111] text-white shadow-xs"
                  : "text-neutral-600 hover:text-[#111111]"
              }`}
            >
              <span>Annual Billing</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider ${
                  isAnnual
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                Save up to 21%
              </span>
            </button>
            <button
              type="button"
              id="pricing-toggle-monthly"
              onClick={() => setBillingPeriod("monthly")}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                !isAnnual
                  ? "bg-[#111111] text-white shadow-xs"
                  : "text-neutral-600 hover:text-[#111111]"
              }`}
            >
              Monthly Billing
            </button>
          </div>
          <p className="text-[11px] font-mono text-[#777774]">
            {isAnnual
              ? "Annual rates per seat: $15/mo Starter (3 WS) • $41/mo Pro (5 WS) • $79/mo Enterprise (10 WS)"
              : "Monthly rates per seat: $19/mo Starter (3 WS) • $49/mo Pro (5 WS) • $99/mo Enterprise (10 WS)"}
          </p>
        </div>
      </div>

      {/* 4-Column Pricing Cards Grid */}
      <div
        id="pricing-tiers-grid"
        className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch mb-16"
      >
        {tiers.map((tier) => {
          const displayPrice = isAnnual ? tier.annualMonthlyPrice : tier.monthlyPrice;
          const isCurrent = Boolean(currentPlan && currentPlan === tier.planCode);
          const isDowngrade = Boolean(currentPlan && isDowngradePlan(currentPlan, tier.planCode));
          const isPaidCurrentCanAddSeats = isCurrent && tier.planCode !== "FREE" && currentSeats < tier.maxSeats;
          const buttonDisabled = isDowngrade || (isCurrent && !isPaidCurrentCanAddSeats);

          return (
            <div
              key={tier.id}
              id={`pricing-card-${tier.id}`}
              className={`relative flex flex-col justify-between rounded-2xl bg-white p-6 transition-all duration-200 ${
                isCurrent
                  ? "border-2 border-emerald-600 shadow-lg ring-4 ring-emerald-500/10"
                  : tier.highlighted && !isDowngrade
                  ? "border-2 border-[#111111] shadow-xl ring-4 ring-neutral-900/5"
                  : isDowngrade
                  ? "border border-[#E5E5E2] opacity-70"
                  : "border border-[#E5E5E2] shadow-xs hover:border-neutral-300"
              }`}
            >
              {isCurrent ? (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-mono font-bold uppercase tracking-widest flex items-center gap-1 shadow-xs whitespace-nowrap">
                  <Check className="w-3 h-3" />
                  <span>YOUR CURRENT PLAN</span>
                </div>
              ) : tier.popularTag && !isDowngrade ? (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#111111] text-white text-[10px] font-mono font-bold uppercase tracking-widest flex items-center gap-1 shadow-xs whitespace-nowrap">
                  <Sparkles className="w-3 h-3 text-emerald-400" />
                  <span>{tier.popularTag}</span>
                </div>
              ) : null}

              <div>
                {/* Top Badge */}
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span
                    className={`inline-block text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-md ${
                      tier.id === "enterprise"
                        ? "bg-[#111111] text-white"
                        : tier.highlighted
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-neutral-100 text-neutral-600"
                    }`}
                  >
                    {tier.badge}
                  </span>
                  {isDowngrade && (
                    <span className="text-[10px] font-mono font-semibold text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded">
                      No Downgrade
                    </span>
                  )}
                </div>

                {/* Tier Name & Tagline */}
                <h2 className="text-2xl font-black text-[#111111] tracking-tight">
                  {tier.name}
                </h2>
                <p className="text-xs text-[#777774] mt-0.5 min-h-[18px]">
                  {tier.tagline}
                </p>

                {/* Price Display */}
                <div className="mt-5 pb-5 border-b border-[#F0EFED]">
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-black tracking-tight text-[#111111]">
                      ${displayPrice}
                    </span>
                    {tier.monthlyPrice > 0 ? (
                      <span className="text-xs text-[#777774] font-medium">
                        / seat / mo
                      </span>
                    ) : (
                      <span className="text-xs text-[#777774] font-medium">
                        forever
                      </span>
                    )}
                  </div>

                  {tier.monthlyPrice > 0 ? (
                    <div className="mt-1 text-[11px] font-mono">
                      {isAnnual ? (
                        <span className="text-emerald-700 font-semibold">
                          Paid yearly (${tier.annualTotal}/yr) • or ${tier.monthlyPrice}/mo
                        </span>
                      ) : (
                        <span className="text-[#777774]">
                          Paid monthly • or ${tier.annualMonthlyPrice}/mo yearly
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="mt-1 text-[11px] font-mono text-[#777774]">
                      No credit card required
                    </div>
                  )}

                  {/* Highlighted Capacity Summary */}
                  <div className="mt-3.5 px-3 py-2 rounded-xl bg-[#F7F6F2] border border-[#E6E4DD] text-[11px] font-mono font-bold text-[#222220] flex items-center justify-between gap-2">
                    <span>{tier.usersSummary}</span>
                    <span className="text-emerald-700 shrink-0">{tier.storageDisplay}</span>
                  </div>
                </div>

                <p className="text-xs text-[#555552] mt-4 leading-relaxed">
                  {tier.description}
                </p>

                <div className="mt-5 space-y-2.5">
                  <ul className="space-y-2.5">
                    {tier.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs text-[#222220]">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span className="leading-snug font-medium">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* CTA Button */}
              <div className="mt-6 pt-4 border-t border-[#F0EFED]">
                <button
                  type="button"
                  data-pricing-cta={tier.planCode}
                  disabled={buttonDisabled}
                  onClick={() => handleSelectPlan(tier)}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:cursor-not-allowed ${
                    isDowngrade
                      ? "bg-neutral-100 text-neutral-400 border border-neutral-200"
                      : isCurrent && !isPaidCurrentCanAddSeats
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : isPaidCurrentCanAddSeats
                      ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
                      : tier.highlighted || tier.id === "enterprise"
                      ? "bg-[#111111] text-white hover:bg-black shadow-sm"
                      : "bg-[#F3F2EE] text-[#111111] hover:bg-[#E5E4DF] border border-neutral-300/60"
                  }`}
                >
                  <span>
                    {isDowngrade
                      ? "Downgrade Disabled"
                      : isPaidCurrentCanAddSeats
                      ? "Add More Seats"
                      : isCurrent
                      ? "Current Plan (Active)"
                      : currentPlan && tier.planCode !== "FREE"
                      ? `Upgrade to ${tier.name}`
                      : tier.ctaLabel}
                  </span>
                  {!buttonDisabled && <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Seat Quantity & Payment Modal */}
      {selectedTierForPurchase && (() => {
        const scaled = computeScaledTierLimits(selectedTierForPurchase.planCode, seatsToBuy);
        const scaledStorageLabel =
          scaled.storageGb >= 1024 ? `${Number((scaled.storageGb / 1024).toFixed(1))} TB` : `${scaled.storageGb} GB`;
        return (
        <div
          data-testid="pricing-workspace-modal"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E5E5E2] rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-mono uppercase text-emerald-700 font-bold">
                  {currentPlan ? `Upgrade to ${selectedTierForPurchase.name}` : `Subscribe to ${selectedTierForPurchase.name}`}
                </div>
                <h3 className="text-lg font-black text-[#111111] mt-0.5">
                  How many {selectedTierForPurchase.name} seats do you need?
                </h3>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  1 seat includes {selectedTierForPurchase.workspacesPerSeat} workspaces, {selectedTierForPurchase.maxUsers} users/ws &amp; {selectedTierForPurchase.storageDisplay}. Buying extra seats multiplies every quota.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTierForPurchase(null)}
                className="p-1.5 rounded-xl hover:bg-neutral-100 text-neutral-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAFAFA] border border-[#EBEBEB] space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111111] flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-neutral-500" />
                  <span>Plan Seats</span>
                </span>
                <span className="font-mono text-[11px] text-neutral-500">
                  1 – {selectedTierForPurchase.maxSeats} seats
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSeatsToBuy((n) => Math.max(1, n - 1))}
                  className="w-10 h-10 rounded-xl bg-white border border-[#EBEBEB] font-bold text-sm hover:bg-neutral-100 cursor-pointer"
                >
                  -
                </button>
                <input
                  type="number"
                  min={1}
                  max={selectedTierForPurchase.maxSeats}
                  value={seatsToBuy}
                  aria-label="Number of plan seats"
                  onChange={(e) => {
                    const v = parseInt(e.target.value || "1", 10) || 1;
                    setSeatsToBuy(Math.max(1, Math.min(selectedTierForPurchase.maxSeats, v)));
                  }}
                  className="flex-1 text-center font-mono font-bold text-base bg-white border border-[#EBEBEB] rounded-xl py-2"
                />
                <button
                  type="button"
                  onClick={() => setSeatsToBuy((n) => Math.min(selectedTierForPurchase.maxSeats, n + 1))}
                  className="w-10 h-10 rounded-xl bg-white border border-[#EBEBEB] font-bold text-sm hover:bg-neutral-100 cursor-pointer"
                >
                  +
                </button>
              </div>

              <div className="pt-2 border-t border-[#EBEBEB] space-y-1.5 text-xs">
                <div className="flex justify-between text-neutral-600">
                  <span>Workspaces Included</span>
                  <span className="font-mono font-bold text-[#111111]">
                    {scaled.maxWorkspaces} Workspaces ({scaled.workspacesPerSeat}/seat)
                  </span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>Team Capacity</span>
                  <span className="font-mono font-semibold text-[#111111]">
                    Up to {scaled.maxTotalUsers} users ({scaled.maxUsersPerWorkspace}/ws)
                  </span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>Combined Stealth Vault</span>
                  <span className="font-mono font-semibold text-emerald-700">
                    {scaledStorageLabel} total
                  </span>
                </div>
                <div className="flex justify-between text-neutral-600 pt-1 border-t border-[#F0EFED]">
                  <span>Total Price ({isAnnual ? "Billed Yearly" : "Billed Monthly"})</span>
                  <span className="font-mono font-black text-sm text-[#111111]">
                    ${isAnnual ? scaled.yearlyMonthlyUsd : scaled.monthlyUsd}/mo
                    {isAnnual ? ` ($${scaled.yearlyTotalUsd}/yr)` : ""}
                  </span>
                </div>
              </div>
            </div>

            {authStatus === "authenticated" ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  data-testid="pricing-modal-proceed-btn"
                  onClick={async () => {
                    await saveCheckoutIntent({
                      plan: selectedTierForPurchase.planCode,
                      billing: cycleQuery === "monthly" ? "monthly" : "yearly",
                      seats: scaled.seats,
                      workspaces: scaled.maxWorkspaces,
                      couponCode: promoBanner?.code || undefined,
                      callbackUrl: "/checkout",
                    });
                    router.push("/checkout");
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Proceed to Card Payment</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <p className="text-[11px] text-center text-neutral-500">
                  Signed in as <strong>{session?.user?.email}</strong>
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  data-testid="pricing-modal-signup-btn"
                  onClick={async () => {
                    const { saveCheckoutIntent } = await import("@/lib/checkoutIntent");
                    await saveCheckoutIntent({
                      plan: selectedTierForPurchase.planCode,
                      billing: cycleQuery === "monthly" ? "monthly" : "yearly",
                      seats: scaled.seats,
                      workspaces: scaled.maxWorkspaces,
                      couponCode: promoBanner?.code || undefined,
                      callbackUrl: "/checkout",
                    });
                    router.push("/register");
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Create Account &amp; Continue to Payment</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const { saveCheckoutIntent } = await import("@/lib/checkoutIntent");
                    await saveCheckoutIntent({
                      plan: selectedTierForPurchase.planCode,
                      billing: cycleQuery === "monthly" ? "monthly" : "yearly",
                      seats: scaled.seats,
                      workspaces: scaled.maxWorkspaces,
                      couponCode: promoBanner?.code || undefined,
                      callbackUrl: "/checkout",
                    });
                    router.push("/login");
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#FAFAFA] hover:bg-neutral-100 border border-[#EBEBEB] text-[#111111] text-xs font-bold cursor-pointer"
                >
                  Already have an account? Sign In &amp; Pay
                </button>
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* Frequently Asked Questions */}
      <div className="max-w-3xl mx-auto mb-14">
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 text-neutral-700 text-xs font-bold mb-2 border border-neutral-200">
            <HelpCircle className="w-3.5 h-3.5 text-neutral-600" />
            <span>FAQ</span>
          </div>
          <h2 className="text-2xl font-black text-[#111111]">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-2.5">
          {faqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div
                key={index}
                className="rounded-2xl border border-[#E5E5E2] bg-white transition-all overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full py-4 px-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-neutral-50/50 transition"
                >
                  <span className="text-sm font-bold text-[#111111]">{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-neutral-500 shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 pt-1 text-xs sm:text-sm text-[#555552] leading-relaxed border-t border-neutral-100">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Assurance Banner */}
      <div className="max-w-4xl mx-auto text-center space-y-3 pt-6 border-t border-neutral-200">
        <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-[#777774]">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>NIST FIPS 203 ML-KEM-1024 + GF(2^8) Shamir</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-emerald-600" />
            <span>Unified Multi-Region Encrypted Vault Storage</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Globe2 className="w-4 h-4 text-emerald-600" />
            <span>Zero Plaintext Metadata Retained</span>
          </span>
        </div>
      </div>
    </div>
  );
}
