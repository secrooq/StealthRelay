import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
const getStripeMode = () => "UNCONFIGURED" as const;
import {
  STEALTH_TIER_SPECS,
  clampPlanSeats,
  computeScaledTierLimits,
  normalizeStealthPlan,
  isDowngradePlan,
  ensureVaultStorageTables,
  getUnifiedVaultStorageSummary,
  provisionPurchasedWorkspaces,
} from "@/lib/vaultQuota";
import { logger } from "@/lib/logger";
import { logAudit } from "@/lib/audit";
import { sendEmail, wrapBrandedEmailHtml } from "@/lib/email";


async function ensureBillingTables(db: any) {
  await ensureVaultStorageTables(db);
  await db
    .prepare(`
      CREATE TABLE IF NOT EXISTS user_payment_methods (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        brand TEXT NOT NULL DEFAULT 'Visa',
        last4 TEXT NOT NULL,
        exp_month TEXT NOT NULL,
        exp_year TEXT NOT NULL,
        holder_name TEXT DEFAULT '',
        postal_code TEXT DEFAULT '',
        is_default INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)
    .run();

  await db
    .prepare(`
      CREATE TABLE IF NOT EXISTS user_billing_profiles (
        user_id TEXT PRIMARY KEY,
        billing_email TEXT NOT NULL,
        company_name TEXT DEFAULT '',
        email_invoices INTEGER NOT NULL DEFAULT 1,
        stripe_customer_id TEXT DEFAULT '',
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)
    .run();

  try {
    await db.prepare(`ALTER TABLE user_billing_profiles ADD COLUMN company_name TEXT DEFAULT ''`).run();
  } catch {}

  await db
    .prepare(`
      CREATE TABLE IF NOT EXISTS user_invoices (
        id TEXT PRIMARY KEY,
        invoice_number TEXT NOT NULL,
        user_id TEXT NOT NULL,
        company_name TEXT DEFAULT '',
        billing_email TEXT NOT NULL,
        plan TEXT NOT NULL,
        tier_name TEXT NOT NULL,
        billing_cycle TEXT NOT NULL DEFAULT 'yearly',
        amount_usd REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'PAID',
        renewal_status TEXT NOT NULL DEFAULT 'Successfully Renewed',
        invoice_date TEXT NOT NULL,
        renewal_date TEXT NOT NULL,
        next_renewal_date TEXT DEFAULT '',
        stripe_invoice_id TEXT DEFAULT '',
        stripe_mode TEXT NOT NULL DEFAULT 'TEST',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)
    .run();
}

function generateInvoiceNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `INV-${y}${m}-${rand}`;
}

async function resolveDefaultCompanyName(db: any, email: string, profileCompany?: string): Promise<string> {
  if (profileCompany && profileCompany.trim()) return profileCompany.trim();
  try {
    const ws: any = await db
      .prepare(`SELECT name FROM workspaces WHERE LOWER(owner_id) = ? ORDER BY created_at ASC LIMIT 1`)
      .bind(email)
      .first();
    if (ws?.name) return String(ws.name);
  } catch {}
  return `${email.split("@")[0]} Organization`;
}

async function recordInvoiceEntry(db: any, params: {
  email: string;
  companyName: string;
  billingEmail: string;
  plan: string;
  tierName: string;
  billingCycle: string;
  amountUsd: number;
  status: string;
  renewalStatus: string;
  renewalDate: string;
  nextRenewalDate: string;
  stripeMode: string;
}) {
  const id = "inv_" + crypto.randomUUID().replace(/-/g, "").slice(0, 14);
  const invNumber = generateInvoiceNumber();
  const nowIso = new Date().toISOString();
  await db
    .prepare(`
      INSERT INTO user_invoices (
        id, invoice_number, user_id, company_name, billing_email, plan, tier_name,
        billing_cycle, amount_usd, status, renewal_status, invoice_date, renewal_date,
        next_renewal_date, stripe_invoice_id, stripe_mode
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?)
    `)
    .bind(
      id,
      invNumber,
      params.email,
      params.companyName,
      params.billingEmail,
      params.plan,
      params.tierName,
      params.billingCycle,
      params.amountUsd,
      params.status,
      params.renewalStatus,
      nowIso,
      params.renewalDate || nowIso,
      params.nextRenewalDate || "",
      params.stripeMode
    )
    .run();
}

export async function GET() {
  try {
    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = getDb();
    await ensureBillingTables(db);

    const quota = await getUnifiedVaultStorageSummary(db, email);
    const stripeMode = getStripeMode();
    const profile: any = await db
      .prepare(`SELECT billing_email, company_name, email_invoices, stripe_customer_id FROM user_billing_profiles WHERE LOWER(user_id) = ? LIMIT 1`)
      .bind(email)
      .first();

    const companyName = await resolveDefaultCompanyName(db, email, profile?.company_name);
    const billingEmail = profile?.billing_email || email;

    const cardsRes: any = await db
      .prepare(`SELECT id, brand, last4, exp_month, exp_year, holder_name, postal_code, is_default, created_at FROM user_payment_methods WHERE LOWER(user_id) = ? ORDER BY is_default DESC, created_at DESC`)
      .bind(email)
      .all();

    const paymentMethods = (cardsRes?.results || []).map((c: any) => ({
      id: String(c.id),
      brand: String(c.brand || "Card"),
      last4: String(c.last4 || "4242"),
      expMonth: String(c.exp_month || "12"),
      expYear: String(c.exp_year || "2028"),
      holderName: String(c.holder_name || email.split("@")[0]),
      postalCode: String(c.postal_code || ""),
      isDefault: c.is_default === 1,
    }));

    const invRes: any = await db
      .prepare(`
        SELECT id, invoice_number, company_name, billing_email, plan, tier_name, billing_cycle,
               amount_usd, status, renewal_status, invoice_date, renewal_date, next_renewal_date,
               stripe_invoice_id, stripe_mode
        FROM user_invoices
        WHERE LOWER(user_id) = ?
        ORDER BY created_at DESC
        LIMIT 40
      `)
      .bind(email)
      .all();

    let invoices = (invRes?.results || []).map((inv: any) => ({
      id: String(inv.id),
      invoiceNumber: String(inv.invoice_number),
      companyName: String(inv.company_name || companyName),
      billingEmail: String(inv.billing_email || billingEmail),
      plan: String(inv.plan),
      tierName: String(inv.tier_name),
      billingCycle: String(inv.billing_cycle || "yearly"),
      amountUsd: Number(inv.amount_usd || 0),
      status: String(inv.status || "PAID").toUpperCase(),
      renewalStatus: String(inv.renewal_status || "Successfully Renewed"),
      invoiceDate: String(inv.invoice_date),
      renewalDate: String(inv.renewal_date),
      nextRenewalDate: String(inv.next_renewal_date || ""),
      stripeInvoiceId: String(inv.stripe_invoice_id || ""),
      stripeMode: String(inv.stripe_mode || stripeMode),
      usersLimit: STEALTH_TIER_SPECS[normalizeStealthPlan(inv.plan)].maxUsersPerWorkspace,
      storageGb: STEALTH_TIER_SPECS[normalizeStealthPlan(inv.plan)].storageGb,
    }));

    // Live external payment webhooks are omitted from the Open User Edition.

    // If zero invoices exist yet, provide a single accurate statement reflecting the account's live plan
    if (invoices.length === 0) {
      const nowIso = new Date().toISOString();
      const mappedStatus =
        quota.accountStatus === "CANCELLED"
          ? "CANCELLED"
          : quota.accountStatus === "CARD_DECLINED" || quota.accountStatus === "ERROR"
          ? "PROBLEM"
          : "PAID";
      invoices = [
        {
          id: "inv_current_statement",
          invoiceNumber: `STMT-${new Date().getUTCFullYear()}-${String(new Date().getUTCMonth() + 1).padStart(2, "0")}`,
          companyName,
          billingEmail,
          plan: quota.plan,
          tierName: quota.tierName,
          billingCycle: quota.billingCycle,
          amountUsd: quota.plan === "FREE" ? 0 : quota.payingAmountUsd,
          status: mappedStatus,
          renewalStatus:
            quota.plan === "FREE"
              ? "Free Tier Active (No Renewal Charge)"
              : mappedStatus === "CANCELLED"
              ? "Subscription Cancelled"
              : mappedStatus === "PROBLEM"
              ? "Renewal Problem — Update Card"
              : "Successfully Renewed",
          invoiceDate: nowIso,
          renewalDate: nowIso,
          nextRenewalDate: quota.nextPaymentDate || "",
          stripeInvoiceId: "",
          stripeMode,
          usersLimit: quota.maxUsersPerWorkspace,
          storageGb: quota.quotaGb,
        },
      ];
    }

    let ownedWorkspacesCount = 1;
    try {
      const wsCntRow: any = await db
        .prepare(`SELECT COUNT(*) as cnt FROM workspaces WHERE LOWER(owner_id) = ?`)
        .bind(email)
        .first();
      ownedWorkspacesCount = Math.max(1, Number(wsCntRow?.cnt || 1));
    } catch {}

    return NextResponse.json({
      email,
      stripeMode,
      plan: quota.plan,
      tierName: quota.tierName,
      seats: quota.seats,
      workspacesPerSeat: quota.workspacesPerSeat,
      billingCycle: quota.billingCycle,
      accountStatus: quota.accountStatus,
      payingAmountUsd: quota.payingAmountUsd,
      nextPaymentDate: quota.nextPaymentDate,
      maxUsersPerWorkspace: quota.maxUsersPerWorkspace,
      maxTotalUsers: quota.maxTotalUsers,
      maxWorkspaces: quota.maxWorkspaces,
      ownedWorkspacesCount,
      quotaGb: quota.quotaGb,
      billingEmail,
      companyName,
      emailInvoices: profile ? profile.email_invoices === 1 : true,
      stripeCustomerId: profile?.stripe_customer_id || "",
      paymentMethods,
      invoices,
    });
  } catch (err: any) {
    logger.error("[BILLING_MANAGE_GET_ERROR]", err);
    return NextResponse.json({ error: "Failed to load billing details." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { action } = body;
    const db = getDb();
    await ensureBillingTables(db);

    if (action === "save_preferences") {
      const billingEmail = String(body.billingEmail || email).trim().toLowerCase();
      if (!billingEmail.includes("@")) {
        return NextResponse.json({ error: "Valid billing email required." }, { status: 400 });
      }
      const companyName = String(body.companyName || "").trim().slice(0, 120);
      const emailInvoices = body.emailInvoices !== false ? 1 : 0;

      await db
        .prepare(`
          INSERT INTO user_billing_profiles (user_id, billing_email, company_name, email_invoices, updated_at)
          VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(user_id) DO UPDATE SET
            billing_email = excluded.billing_email,
            company_name = excluded.company_name,
            email_invoices = excluded.email_invoices,
            updated_at = CURRENT_TIMESTAMP
        `)
        .bind(email, billingEmail, companyName, emailInvoices)
        .run();

      return NextResponse.json({ success: true, billingEmail, companyName, emailInvoices: emailInvoices === 1 });
    }

    if (action === "add_card" || action === "update_card") {
      const rawLast4 = String(body.last4 || body.cardNumber || "").replace(/\D/g, "");
      const last4 = rawLast4.slice(-4);
      if (last4.length !== 4) {
        return NextResponse.json({ error: "Valid card digits (last 4 or full test card ending) required." }, { status: 400 });
      }
      const brand = String(body.brand || (rawLast4.startsWith("5") ? "Mastercard" : rawLast4.startsWith("3") ? "Amex" : "Visa")).trim();
      const expMonth = String(body.expMonth || "12").replace(/\D/g, "").padStart(2, "0").slice(0, 2);
      const rawYear = String(body.expYear || "2029").replace(/\D/g, "");
      const expYear = rawYear.length === 2 ? `20${rawYear}` : rawYear.slice(0, 4);
      const holderName = String(body.holderName || email.split("@")[0]).trim().slice(0, 80);
      const postalCode = String(body.postalCode || "").trim().slice(0, 20);

      const expMonthNum = Number(expMonth);
      const expYearNum = Number(expYear);
      if (expMonthNum < 1 || expMonthNum > 12 || expYearNum < 2026) {
        return NextResponse.json({ error: "Please enter a valid future expiry month and year." }, { status: 400 });
      }

      const cardId = body.cardId && action === "update_card"
        ? String(body.cardId)
        : "pm_" + crypto.randomUUID().replace(/-/g, "").slice(0, 14);

      if (body.makeDefault !== false) {
        await db.prepare(`UPDATE user_payment_methods SET is_default = 0 WHERE LOWER(user_id) = ?`).bind(email).run();
      }

      if (action === "update_card" && body.cardId) {
        await db
          .prepare(
            `UPDATE user_payment_methods
             SET brand = ?, last4 = ?, exp_month = ?, exp_year = ?, holder_name = ?, postal_code = ?, is_default = ?
             WHERE id = ? AND LOWER(user_id) = ?`
          )
          .bind(brand, last4, expMonth, expYear, holderName, postalCode, body.makeDefault !== false ? 1 : 0, cardId, email)
          .run();
      } else {
        await db
          .prepare(
            `INSERT INTO user_payment_methods (id, user_id, brand, last4, exp_month, exp_year, holder_name, postal_code, is_default)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(cardId, email, brand, last4, expMonth, expYear, holderName, postalCode, body.makeDefault !== false ? 1 : 0)
          .run();
      }

            return NextResponse.json({ success: true, message: `${brand} •••• ${last4} saved securely as default card.` });
    }

    if (action === "set_default_card" && body.cardId) {
      await db.prepare(`UPDATE user_payment_methods SET is_default = 0 WHERE LOWER(user_id) = ?`).bind(email).run();
      await db.prepare(`UPDATE user_payment_methods SET is_default = 1 WHERE id = ? AND LOWER(user_id) = ?`).bind(String(body.cardId), email).run();
      return NextResponse.json({ success: true, message: "Default payment method updated." });
    }

    if (action === "remove_card" && body.cardId) {
      await db.prepare(`DELETE FROM user_payment_methods WHERE id = ? AND LOWER(user_id) = ?`).bind(String(body.cardId), email).run();
      return NextResponse.json({ success: true, message: "Payment method removed." });
    }

    if (action === "switch_plan") {
      const currentQuota = await getUnifiedVaultStorageSummary(db, email);
      const targetTier = normalizeStealthPlan(body.plan);
      const spec = STEALTH_TIER_SPECS[targetTier];
      if (isDowngradePlan(currentQuota.plan, targetTier)) {
        return NextResponse.json(
          {
            error: "DOWNGRADE_NOT_ALLOWED",
            message: `Downgrading from ${currentQuota.tierName} to ${spec.name} is not permitted. Only upgrades or adding seats are allowed.`,
          },
          { status: 400 }
        );
      }

      const cycle: "yearly" | "monthly" = body.billingCycle === "monthly" ? "monthly" : "yearly";
      const seats = clampPlanSeats(targetTier, body.seats ?? body.workspacesCount ?? body.workspaces ?? 1);
      if (currentQuota.plan === targetTier && seats < currentQuota.seats) {
        return NextResponse.json(
          {
            error: "SEAT_REDUCTION_NOT_ALLOWED",
            message: `You currently have ${currentQuota.seats} seat(s). Select ${currentQuota.seats} or more seats to expand capacity.`,
          },
          { status: 400 }
        );
      }

      const scaled = computeScaledTierLimits(targetTier, seats);
      const subtotalUsd = targetTier === "FREE" ? 0 : cycle === "yearly" ? scaled.yearlyTotalUsd : scaled.monthlyUsd;
      let finalTotalUsd = subtotalUsd;

      const monthlyEquivalentUsd =
        targetTier === "FREE" ? 0 : cycle === "monthly" ? finalTotalUsd : Number((finalTotalUsd / 12).toFixed(2));

      const stripeMode = getStripeMode();
      if (targetTier !== "FREE" && finalTotalUsd > 0 && stripeMode !== "UNCONFIGURED") {
        return NextResponse.json(
          {
            error: "STRIPE_CHECKOUT_REQUIRED",
            message: "Paid plan upgrades require verified Stripe Checkout payment (or a valid 100%-off promo coupon).",
          },
          { status: 402 }
        );
      }

      if (targetTier !== "FREE" && finalTotalUsd > 0) {
        const cardsRes: any = await db
          .prepare(`SELECT COUNT(*) as cnt FROM user_payment_methods WHERE LOWER(user_id) = ?`)
          .bind(email)
          .first();
        if (Number(cardsRes?.cnt || 0) === 0) {
          return NextResponse.json(
            { error: "PAYMENT_METHOD_REQUIRED", message: "Please add a payment card below before upgrading your workspace plan." },
            { status: 400 }
          );
        }
      }

      const renewalDate =
        targetTier === "FREE"
          ? null
          : new Date(Date.now() + (cycle === "yearly" ? 365 : 30) * 86400 * 1000).toISOString();

      await db
        .prepare(`
          INSERT INTO user_subscriptions (user_id, plan, status, billing_cycle, amount_usd, seats, current_period_end, source, updated_at)
          VALUES (?, ?, 'ACTIVE', ?, ?, ?, ?, 'inline_billing', CURRENT_TIMESTAMP)
          ON CONFLICT(user_id) DO UPDATE SET
            plan = excluded.plan,
            status = 'ACTIVE',
            billing_cycle = excluded.billing_cycle,
            amount_usd = excluded.amount_usd,
            seats = excluded.seats,
            current_period_end = excluded.current_period_end,
            updated_at = CURRENT_TIMESTAMP
        `)
        .bind(email, targetTier, cycle, monthlyEquivalentUsd, seats, renewalDate)
        .run();

      await provisionPurchasedWorkspaces(db, email, targetTier, scaled.maxWorkspaces, seats);

      
      try {
        const profileRow: any = await db
          .prepare(`SELECT billing_email, company_name FROM user_billing_profiles WHERE LOWER(user_id) = ? LIMIT 1`)
          .bind(email)
          .first();
        const companyName = await resolveDefaultCompanyName(db, email, profileRow?.company_name);
        await recordInvoiceEntry(db, {
          email,
          companyName,
          billingEmail: profileRow?.billing_email || email,
          plan: targetTier,
          tierName: `${spec.name} (${seats} ${seats === 1 ? "Seat" : "Seats"})`,
          billingCycle: cycle,
          amountUsd: finalTotalUsd,
          status: "PAID",
          renewalStatus: targetTier === "FREE" ? "Free Tier Active" : "Successfully Renewed",
          renewalDate: new Date().toISOString(),
          nextRenewalDate: renewalDate || "",
          stripeMode: getStripeMode(),
        });
      } catch {}

      const storageLabel =
        scaled.storageGb >= 1024 ? `${Number((scaled.storageGb / 1024).toFixed(1))} TB` : `${scaled.storageGb} GB`;

      return NextResponse.json({
        success: true,
        plan: targetTier,
        tierName: spec.name,
        seats,
        maxWorkspaces: scaled.maxWorkspaces,
        maxTotalUsers: scaled.maxTotalUsers,
        maxUsersPerWorkspace: scaled.maxUsersPerWorkspace,
        billingCycle: cycle,
        amountUsd: finalTotalUsd,
        monthlyEquivalentUsd,
        discountUsd: 0,
        couponCode: null,
        quotaGb: scaled.storageGb,
        message: `Workspace plan switched cleanly to ${spec.name} (${seats} seat${seats > 1 ? "s" : ""}, ${scaled.maxWorkspaces} workspaces, ${storageLabel}).`,
      });
    }

    if (action === "cancel_subscription") {
      await db
        .prepare(`UPDATE user_subscriptions SET status = 'CANCELLED', updated_at = CURRENT_TIMESTAMP WHERE LOWER(user_id) = ?`)
        .bind(email)
        .run();
      try {
        const quota = await getUnifiedVaultStorageSummary(db, email);
        const profileRow: any = await db
          .prepare(`SELECT billing_email, company_name FROM user_billing_profiles WHERE LOWER(user_id) = ? LIMIT 1`)
          .bind(email)
          .first();
        const companyName = await resolveDefaultCompanyName(db, email, profileRow?.company_name);
        await recordInvoiceEntry(db, {
          email,
          companyName,
          billingEmail: profileRow?.billing_email || email,
          plan: quota.plan,
          tierName: quota.tierName,
          billingCycle: quota.billingCycle,
          amountUsd: 0,
          status: "CANCELLED",
          renewalStatus: "Subscription Cancelled",
          renewalDate: new Date().toISOString(),
          nextRenewalDate: quota.nextPaymentDate || "",
          stripeMode: getStripeMode(),
        });
      } catch {}
      return NextResponse.json({ success: true, status: "CANCELLED", message: "Subscription marked for end-of-cycle cancellation." });
    }

    if (action === "resume_subscription") {
      await db
        .prepare(`UPDATE user_subscriptions SET status = 'ACTIVE', updated_at = CURRENT_TIMESTAMP WHERE LOWER(user_id) = ?`)
        .bind(email)
        .run();
      try {
        const quota = await getUnifiedVaultStorageSummary(db, email);
        const profileRow: any = await db
          .prepare(`SELECT billing_email, company_name FROM user_billing_profiles WHERE LOWER(user_id) = ? LIMIT 1`)
          .bind(email)
          .first();
        const companyName = await resolveDefaultCompanyName(db, email, profileRow?.company_name);
        await recordInvoiceEntry(db, {
          email,
          companyName,
          billingEmail: profileRow?.billing_email || email,
          plan: quota.plan,
          tierName: quota.tierName,
          billingCycle: quota.billingCycle,
          amountUsd: quota.payingAmountUsd,
          status: "PAID",
          renewalStatus: "Successfully Renewed",
          renewalDate: new Date().toISOString(),
          nextRenewalDate: quota.nextPaymentDate || "",
          stripeMode: getStripeMode(),
        });
      } catch {}
      return NextResponse.json({ success: true, status: "ACTIVE", message: "Subscription resumed cleanly." });
    }

    if (action === "email_invoice") {
      const recipientEmail = String(body.recipientEmail || email).trim().toLowerCase();
      if (!recipientEmail.includes("@")) {
        return NextResponse.json({ error: "Valid recipient email required." }, { status: 400 });
      }
      const invNumber = String(body.invoiceNumber || "INV-CURRENT").slice(0, 60);
      const companyName = String(body.companyName || `${email.split("@")[0]} Organization`).slice(0, 120);
      const tierName = String(body.tierName || "Starter").slice(0, 40);
      const amountUsd = Number(body.amountUsd || 0).toFixed(2);
      const statusLabel = String(body.status || "PAID").slice(0, 30);
      const renewalDate = String(body.renewalDate || new Date().toISOString()).slice(0, 40);
      const nextRenewalDate = String(body.nextRenewalDate || "N/A").slice(0, 40);
      const renewalStatus = String(body.renewalStatus || "Successfully Renewed").slice(0, 80);

      const htmlContent = wrapBrandedEmailHtml({
        title: `StealthRelay Official Billing Invoice — ${invNumber}`,
        subtitle: `Invoice ${invNumber}`,
        bodyHtml: `
          <h2 style="margin: 0 0 8px 0; font-size: 19px; color: #111111;">StealthRelay Official Billing Invoice</h2>
          <p style="margin: 0 0 20px 0; color: #6B7280; font-size: 13px;">Invoice #${invNumber} &bull; Billed to ${companyName}</p>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; border-top: 1px solid #E5E7EB;">
            <tr><td style="padding: 10px 0; color: #6B7280; border-bottom: 1px solid #F3F4F6;">Plan</td><td style="padding: 10px 0; text-align: right; font-weight: 600; border-bottom: 1px solid #F3F4F6;">StealthRelay ${tierName}</td></tr>
            <tr><td style="padding: 10px 0; color: #6B7280; border-bottom: 1px solid #F3F4F6;">Amount</td><td style="padding: 10px 0; text-align: right; font-weight: 700; border-bottom: 1px solid #F3F4F6;">$${amountUsd} USD</td></tr>
            <tr><td style="padding: 10px 0; color: #6B7280; border-bottom: 1px solid #F3F4F6;">Payment Status</td><td style="padding: 10px 0; text-align: right; font-weight: 600; border-bottom: 1px solid #F3F4F6;">${statusLabel}</td></tr>
            <tr><td style="padding: 10px 0; color: #6B7280; border-bottom: 1px solid #F3F4F6;">Renewal Outcome</td><td style="padding: 10px 0; text-align: right; border-bottom: 1px solid #F3F4F6;">${renewalStatus}</td></tr>
            <tr><td style="padding: 10px 0; color: #6B7280; border-bottom: 1px solid #F3F4F6;">Renewal Date</td><td style="padding: 10px 0; text-align: right; border-bottom: 1px solid #F3F4F6;">${renewalDate.slice(0, 10)}</td></tr>
            <tr><td style="padding: 10px 0; color: #6B7280;">Next Renewal Date</td><td style="padding: 10px 0; text-align: right;">${nextRenewalDate ? nextRenewalDate.slice(0, 10) : "Free Tier / No Scheduled Charge"}</td></tr>
          </table>
        `,
      });

      let delivered = false;
      try {
        delivered = await sendEmail({
          to: recipientEmail,
          subject: `StealthRelay Invoice ${invNumber} (${tierName} - $${amountUsd})`,
          htmlContent,
        });
      } catch {}

      try {
        await logAudit({
          userId: email,
          action: "EMAIL_INVOICE_DISPATCHED",
          details: { recipientEmail, invoiceNumber: invNumber, tierName, amountUsd, delivered },
        });
      } catch {}

      return NextResponse.json({
        success: true,
        delivered,
        message: `Invoice ${invNumber} dispatched to ${recipientEmail}.`,
      });
    }

    return NextResponse.json({ error: "Unsupported billing action." }, { status: 400 });
  } catch (err: any) {
    logger.error("[BILLING_MANAGE_POST_ERROR]", err);
    return NextResponse.json({ error: err.message || "Billing operation failed." }, { status: 500 });
  }
}
