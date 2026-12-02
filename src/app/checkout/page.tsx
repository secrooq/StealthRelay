'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Layers,
  Lock,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Tag,
  X,
} from 'lucide-react';
import {
  STEALTH_TIER_SPECS,
  clampPlanSeats,
  computeScaledTierLimits,
  isDowngradePlan,
  normalizeStealthPlan,
  type StealthTierId,
} from '@/lib/plans';
import { readCheckoutIntent, saveCheckoutIntent, clearCheckoutIntent } from '@/lib/checkoutIntent';

interface ValidatedCouponPreview {
  code: string;
  name: string;
  discountType: 'PERCENT' | 'FIXED_USD';
  discountValue: number;
  originalSubtotalUsd: number;
  discountUsd: number;
  finalTotalUsd: number;
  equivalentMonthlyUsd: number;
  savingsLabel: string;
}

function CheckoutContent() {
  const { data: session, status: authStatus } = useSession();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [targetTier, setTargetTier] = useState<StealthTierId>(
    normalizeStealthPlan(searchParams.get('plan') || 'STARTER')
  );
  const initialCycle: 'yearly' | 'monthly' =
    (searchParams.get('cycle') || searchParams.get('billing') || 'yearly').toLowerCase() === 'monthly'
      ? 'monthly'
      : 'yearly';
  const initialSeats = clampPlanSeats(
    normalizeStealthPlan(searchParams.get('plan') || 'STARTER'),
    searchParams.get('seats') || searchParams.get('workspaces') || '1'
  );

  const spec = STEALTH_TIER_SPECS[targetTier];

  const [billingCycle, setBillingCycle] = useState<'yearly' | 'monthly'>(initialCycle);
  const [seatsCount, setSeatsCount] = useState<number>(initialSeats);

  // Coupon state
  const [couponInput, setCouponInput] = useState<string>(
    String(searchParams.get('coupon') || '').trim().toUpperCase()
  );
  const [appliedCoupon, setAppliedCoupon] = useState<ValidatedCouponPreview | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [couponError, setCouponError] = useState('');

  useEffect(() => {
    if (searchParams.get('plan')) return;
    void readCheckoutIntent().then((intent) => {
      if (!intent?.plan) return;
      const t = normalizeStealthPlan(intent.plan);
      setTargetTier(t);
      if (intent.billing) setBillingCycle(intent.billing);
      if (intent.seats) {
        setSeatsCount(clampPlanSeats(t, intent.seats));
      } else if (intent.workspaces) {
        const perSeat = Math.max(1, STEALTH_TIER_SPECS[t].workspacesPerSeat);
        setSeatsCount(clampPlanSeats(t, Math.ceil(intent.workspaces / perSeat)));
      }
      if (intent.couponCode && !couponInput) {
        setCouponInput(String(intent.couponCode).trim().toUpperCase());
      }
    });
  }, [searchParams]);

  const [billingProfile, setBillingProfile] = useState<any | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Inline Card Entry
  const [cardBrand, setCardBrand] = useState('Visa');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpMonth, setCardExpMonth] = useState('12');
  const [cardExpYear, setCardExpYear] = useState('2029');
  const [cardHolder, setCardHolder] = useState('');
  const [cardPostal, setCardPostal] = useState('');
  const [selectedCardId, setSelectedCardId] = useState<string>('NEW');

  const [submittingStripe, setSubmittingStripe] = useState(false);
  const [submittingCard, setSubmittingCard] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    setLoadingProfile(true);
    fetch('/api/billing/manage', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && !data.error) {
          setBillingProfile(data);
          if (Array.isArray(data.paymentMethods) && data.paymentMethods.length > 0) {
            const def = data.paymentMethods.find((c: any) => c.isDefault) || data.paymentMethods[0];
            setSelectedCardId(def.id);
          }
          if (data.seats) {
            setSeatsCount((prev) => clampPlanSeats(targetTier, Math.max(prev, Number(data.seats || 1))));
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoadingProfile(false));
  }, [authStatus, targetTier]);

  const currentPlan = billingProfile?.plan ? normalizeStealthPlan(billingProfile.plan) : 'FREE';
  const currentSeats = Math.max(1, Number(billingProfile?.seats || 1));
  const downgradeBlocked = Boolean(billingProfile && isDowngradePlan(currentPlan, targetTier));

  const scaled = computeScaledTierLimits(targetTier, seatsCount);
  const scaledStorageLabel =
    scaled.storageGb >= 1024 ? `${Number((scaled.storageGb / 1024).toFixed(1))} TB` : `${scaled.storageGb} GB`;

  const totalMonthlyUsd = billingCycle === 'yearly' ? scaled.yearlyMonthlyUsd : scaled.monthlyUsd;
  const baseDueTodayUsd = billingCycle === 'yearly' ? scaled.yearlyTotalUsd : scaled.monthlyUsd;
  const dueTodayUsd = appliedCoupon ? appliedCoupon.finalTotalUsd : baseDueTodayUsd;
  const effectiveMonthlyUsd = appliedCoupon ? appliedCoupon.equivalentMonthlyUsd : totalMonthlyUsd;

  const validateCouponCode = async (_rawCode: string) => {
    setAppliedCoupon(null);
    setCouponError('Promo coupon redemption is disabled in the local Open User Edition.');
  };

  useEffect(() => {
    if (!appliedCoupon?.code) return;
    void validateCouponCode(appliedCoupon.code);
  }, [targetTier, billingCycle, seatsCount]);

  useEffect(() => {
    if (couponInput && !appliedCoupon && authStatus === 'authenticated' && targetTier !== 'FREE') {
      void validateCouponCode(couponInput);
    }
  }, [authStatus, targetTier]);

  const handleStripeCheckout = async () => {
    setErrorMsg('Hosted Stripe Checkout is excluded from the Open User Edition. Use inline local card verification below to test tier & workspace quota scaling.');
  };

  const handleInlineCardPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (downgradeBlocked) return;
    setErrorMsg('');
    setSubmittingCard(true);

    try {
      if (targetTier !== 'FREE' && dueTodayUsd > 0 && selectedCardId === 'NEW') {
        const digits = cardNumber.replace(/\D/g, '');
        if (digits.length < 4) {
          throw new Error('Please enter a valid card number (at least last 4 digits for verification).');
        }
        const addRes = await fetch('/api/billing/manage', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'add_card',
            brand: cardBrand,
            last4: digits.slice(-4),
            expMonth: cardExpMonth,
            expYear: cardExpYear,
            holderName: cardHolder.trim() || session?.user?.email?.split('@')[0] || 'Account Owner',
            postalCode: cardPostal.trim(),
            makeDefault: true,
          }),
        });
        const addData = await addRes.json();
        if (!addRes.ok) {
          throw new Error(addData.error || 'Failed to save payment card.');
        }
      }

      const switchRes = await fetch('/api/billing/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'switch_plan',
          plan: targetTier,
          billingCycle,
          seats: seatsCount,
          workspacesCount: scaled.maxWorkspaces,
          couponCode: appliedCoupon?.code || undefined,
        }),
      });
      const switchData = await switchRes.json();
      if (!switchRes.ok) {
        throw new Error(switchData.message || switchData.error || 'Failed to activate upgrade.');
      }

      setSuccessMsg(
        `Activated ${spec.name} (${seatsCount} ${seatsCount === 1 ? 'seat' : 'seats'}, ${scaled.maxWorkspaces} workspaces, ${scaledStorageLabel}). Redirecting to Stealth Overview...`
      );
      void clearCheckoutIntent();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('stealth-workspace-updated'));
      }
      setTimeout(() => {
        router.push(`/overview?billing_success=true&plan=${targetTier}&seats=${seatsCount}&workspaces=${scaled.maxWorkspaces}`);
      }, 1000);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Payment failed.');
      setSubmittingCard(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] py-12 px-4 sm:px-6 font-sans">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-black transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Pricing</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full font-semibold">
            <Lock className="w-3 h-3" />
            <span>Zero-Knowledge Billing Checkout</span>
          </span>
        </div>

        {successMsg ? (
          <div className="bg-white border border-emerald-200 rounded-3xl p-10 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-black text-[#111111]">Payment Confirmed &amp; Plan Upgraded</h1>
            <p className="text-xs sm:text-sm text-neutral-600 max-w-md mx-auto">{successMsg}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Plan & Workspace Quantity Config */}
            <div className="lg:col-span-5 bg-white border border-[#E5E5E2] rounded-2xl p-6 space-y-5 shadow-xs">
              <div>
                <div className="text-[10px] font-mono uppercase text-neutral-400 font-semibold">Order Summary</div>
                <h1 className="text-xl font-black text-[#111111] mt-0.5">StealthRelay {spec.name}</h1>
                <p className="text-xs text-neutral-500 mt-1">
                  {scaled.maxWorkspaces} Workspaces • {scaledStorageLabel} Combined Vault Storage • {scaled.maxTotalUsers} Max Users ({scaled.maxUsersPerWorkspace}/ws)
                </p>
              </div>

              {/* Billing Cycle Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-mono uppercase text-neutral-500 font-semibold block">
                  Billing Cycle
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#FAFAFA] border border-[#EBEBEB] text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('yearly')}
                    className={`py-2 rounded-lg transition cursor-pointer ${
                      billingCycle === 'yearly' ? 'bg-[#111111] text-white' : 'text-neutral-600'
                    }`}
                  >
                    Yearly (${spec.yearlyMonthlyUsd}/seat/mo)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={`py-2 rounded-lg transition cursor-pointer ${
                      billingCycle === 'monthly' ? 'bg-[#111111] text-white' : 'text-neutral-600'
                    }`}
                  >
                    Monthly (${spec.monthlyUsd}/seat/mo)
                  </button>
                </div>
              </div>

              {/* Plan Seats Quantity Selector */}
              {targetTier !== 'FREE' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-mono uppercase text-neutral-500 font-semibold">
                      Number of Plan Seats
                    </label>
                    <span className="text-[11px] font-mono text-neutral-400">
                      {spec.workspacesPerSeat} WS / seat • Max {spec.maxSeats} seats
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSeatsCount((c) => clampPlanSeats(targetTier, c - 1))}
                      className="w-9 h-9 rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] hover:bg-neutral-100 font-bold text-sm cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={spec.maxSeats}
                      value={seatsCount}
                      aria-label="Plan seats quantity"
                      onChange={(e) => {
                        const v = parseInt(e.target.value || '1', 10) || 1;
                        setSeatsCount(clampPlanSeats(targetTier, v));
                      }}
                      className="flex-1 text-center font-mono font-bold text-sm bg-white border border-[#EBEBEB] rounded-xl py-2"
                    />
                    <button
                      type="button"
                      onClick={() => setSeatsCount((c) => clampPlanSeats(targetTier, c + 1))}
                      className="w-9 h-9 rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] hover:bg-neutral-100 font-bold text-sm cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              {/* Promo / Coupon Code Input */}
              {targetTier !== 'FREE' && (
                <div className="space-y-1.5 pt-2 border-t border-[#EBEBEB]">
                  <label className="text-[11px] font-mono uppercase text-neutral-500 font-semibold flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5" />
                    <span>Promo / Coupon Code</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter promo code"
                      className="flex-1 bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-3 py-2 text-xs font-mono uppercase"
                    />
                    {appliedCoupon ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedCoupon(null);
                          setCouponInput('');
                          setCouponError('');
                        }}
                        className="px-3 py-2 rounded-xl border border-[#EBEBEB] bg-white hover:bg-neutral-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={validatingCoupon || !couponInput.trim()}
                        onClick={() => void validateCouponCode(couponInput)}
                        className="px-3.5 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                      >
                        {validatingCoupon ? '...' : 'Apply'}
                      </button>
                    )}
                  </div>
                  {couponError && (
                    <p className="text-[11px] text-rose-600 font-medium">{couponError}</p>
                  )}
                  {appliedCoupon && (
                    <p className="text-[11px] text-emerald-700 font-semibold">
                      Applied {appliedCoupon.code} ({appliedCoupon.savingsLabel}) — saves ${appliedCoupon.discountUsd.toFixed(2)} USD
                    </p>
                  )}
                </div>
              )}

              <div className="pt-4 border-t border-[#EBEBEB] space-y-2 text-xs">
                <div className="flex justify-between text-neutral-600">
                  <span>
                    {seatsCount} × {spec.name} Seat{seatsCount === 1 ? '' : 's'} ({scaled.maxWorkspaces} WS)
                  </span>
                  <span className="font-mono font-semibold text-[#111111]">
                    ${effectiveMonthlyUsd}/mo
                  </span>
                </div>
                {appliedCoupon && (
                  <>
                    <div className="flex justify-between text-neutral-500">
                      <span>Subtotal</span>
                      <span className="font-mono line-through">${baseDueTodayUsd.toFixed(2)} USD</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Discount ({appliedCoupon.code})</span>
                      <span className="font-mono">-${appliedCoupon.discountUsd.toFixed(2)} USD</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between text-neutral-600">
                  <span>Billed {billingCycle === 'yearly' ? 'Annually' : 'Monthly'}</span>
                  <span className="font-mono font-black text-base text-[#111111]">
                    ${dueTodayUsd} USD
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Auth Gate OR Card Payment Panel */}
            <div className="lg:col-span-7 bg-white border border-[#E5E5E2] rounded-2xl p-6 space-y-5 shadow-xs">
              {authStatus === 'loading' || loadingProfile ? (
                <div className="py-12 text-center text-xs text-neutral-500 flex flex-col items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Verifying account &amp; active plan...</span>
                </div>
              ) : authStatus !== 'authenticated' ? (
                <div className="py-6 space-y-5 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-neutral-100 text-[#111111] flex items-center justify-center mx-auto">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-lg font-black text-[#111111]">Create Account or Sign In to Pay</h2>
                    <p className="text-xs text-neutral-500 max-w-md mx-auto">
                      Your <strong>{spec.name} ({seatsCount} seat{seatsCount === 1 ? '' : 's'} • {scaled.maxWorkspaces} workspaces)</strong> selection is saved. Create a zero-password Passkey account or sign in to continue straight to card checkout.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await saveCheckoutIntent({
                          plan: targetTier,
                          billing: billingCycle,
                          seats: seatsCount,
                          workspaces: scaled.maxWorkspaces,
                          couponCode: appliedCoupon?.code || couponInput || undefined,
                          callbackUrl: '/checkout',
                        });
                        router.push('/register');
                      }}
                      data-testid="checkout-create-account-btn"
                      className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Create Account &amp; Pay</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await saveCheckoutIntent({
                          plan: targetTier,
                          billing: billingCycle,
                          seats: seatsCount,
                          workspaces: scaled.maxWorkspaces,
                          couponCode: appliedCoupon?.code || couponInput || undefined,
                          callbackUrl: '/checkout',
                        });
                        router.push('/login');
                      }}
                      data-testid="checkout-signin-btn"
                      className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-neutral-100 border border-[#EBEBEB] text-[#111111] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Sign In</span>
                    </button>
                  </div>
                </div>
              ) : downgradeBlocked ? (
                <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200 space-y-3" data-testid="checkout-downgrade-blocked">
                  <div className="flex items-center gap-2 text-amber-800 font-bold text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Downgrades Not Permitted</span>
                  </div>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    You are signed in as <strong>{session?.user?.email}</strong> on the{' '}
                    <strong>{billingProfile?.tierName || currentPlan} ({currentSeats} seat{currentSeats === 1 ? '' : 's'})</strong> plan. StealthRelay supports upgrading to a higher tier or adding more seats, not downgrading.
                  </p>
                  <Link
                    href="/pricing"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Return to Upgrade Options</span>
                  </Link>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-4">
                    <div>
                      <div className="text-xs font-bold text-[#111111]">
                        Signed in as {session?.user?.email}
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        Current Plan: <strong className="text-[#111111]">{billingProfile?.tierName || 'Free'}</strong>
                      </div>
                    </div>
                    <Layers className="w-4 h-4 text-neutral-400" />
                  </div>

                  {errorMsg && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {targetTier !== 'FREE' && (
                    <div className="space-y-3">
                      <button
                        type="button"
                        data-testid="checkout-stripe-redirect-btn"
                        disabled={submittingStripe}
                        onClick={() => void handleStripeCheckout()}
                        className="w-full py-3 px-4 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>
                          {submittingStripe
                            ? 'Opening Stripe Checkout...'
                            : `Pay $${dueTodayUsd} via Stripe Checkout (Card)`}
                        </span>
                      </button>

                      {(dueTodayUsd <= 0 || billingProfile?.stripeMode === 'UNCONFIGURED') && (
                        <div className="relative flex py-1 items-center">
                          <div className="grow border-t border-[#EBEBEB]" />
                          <span className="shrink mx-3 text-[10px] font-mono uppercase text-neutral-400">
                            Or activate directly
                          </span>
                          <div className="grow border-t border-[#EBEBEB]" />
                        </div>
                      )}
                    </div>
                  )}

                  {(targetTier === 'FREE' || dueTodayUsd <= 0 || billingProfile?.stripeMode === 'UNCONFIGURED') && (
                    <form onSubmit={handleInlineCardPayment} className="space-y-3.5 text-xs">
                    {Array.isArray(billingProfile?.paymentMethods) && billingProfile.paymentMethods.length > 0 && targetTier !== 'FREE' && (
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-mono uppercase text-neutral-500 font-semibold block">
                          Payment Card
                        </label>
                        <select
                          value={selectedCardId}
                          onChange={(e) => setSelectedCardId(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-3 py-2 text-xs text-[#111111]"
                        >
                          {billingProfile.paymentMethods.map((c: any) => (
                            <option key={c.id} value={c.id}>
                              {c.brand} •••• {c.last4} (Exp {c.expMonth}/{c.expYear})
                            </option>
                          ))}
                          <option value="NEW">+ Add a new credit / debit card</option>
                        </select>
                      </div>
                    )}

                    {targetTier !== 'FREE' && dueTodayUsd > 0 && selectedCardId === 'NEW' && (
                      <div className="p-4 rounded-2xl bg-[#FAFAFA] border border-[#EBEBEB] space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                              Cardholder Name
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="Alex Architect"
                              value={cardHolder}
                              onChange={(e) => setCardHolder(e.target.value)}
                              className="w-full bg-white border border-[#EBEBEB] rounded-xl px-3 py-2 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                              Card Brand
                            </label>
                            <select
                              value={cardBrand}
                              onChange={(e) => setCardBrand(e.target.value)}
                              className="w-full bg-white border border-[#EBEBEB] rounded-xl px-3 py-2 text-xs"
                            >
                              <option value="Visa">Visa</option>
                              <option value="Mastercard">Mastercard</option>
                              <option value="Amex">American Express</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <div className="col-span-2">
                            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                              Card Number / Last 4
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="4242 4242 4242 4242"
                              value={cardNumber}
                              onChange={(e) => setCardNumber(e.target.value)}
                              className="w-full bg-white border border-[#EBEBEB] rounded-xl px-3 py-2 text-xs font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                              Exp Month
                            </label>
                            <input
                              type="text"
                              required
                              maxLength={2}
                              value={cardExpMonth}
                              onChange={(e) => setCardExpMonth(e.target.value)}
                              className="w-full bg-white border border-[#EBEBEB] rounded-xl px-3 py-2 text-xs font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                              Exp Year
                            </label>
                            <input
                              type="text"
                              required
                              maxLength={4}
                              value={cardExpYear}
                              onChange={(e) => setCardExpYear(e.target.value)}
                              className="w-full bg-white border border-[#EBEBEB] rounded-xl px-3 py-2 text-xs font-mono"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                            Billing Postal Code
                          </label>
                          <input
                            type="text"
                            placeholder="EC1V 2NX / 10001"
                            value={cardPostal}
                            onChange={(e) => setCardPostal(e.target.value)}
                            className="w-full bg-white border border-[#EBEBEB] rounded-xl px-3 py-2 text-xs"
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      data-testid="checkout-confirm-card-btn"
                      disabled={submittingCard}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      {submittingCard
                        ? 'Processing Payment & Provisioning Workspaces...'
                        : targetTier === 'FREE'
                        ? 'Activate Free Workspace'
                        : dueTodayUsd <= 0
                        ? `Activate ${seatsCount} ${seatsCount === 1 ? 'Seat' : 'Seats'} (${scaled.maxWorkspaces} WS) — $0 USD`
                        : `Authorize Card & Activate ${seatsCount} ${seatsCount === 1 ? 'Seat' : 'Seats'} (${scaled.maxWorkspaces} WS — $${dueTodayUsd})`}
                    </button>
                  </form>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-xs text-neutral-500">
          Loading checkout...
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
