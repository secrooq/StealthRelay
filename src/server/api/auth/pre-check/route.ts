import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logger } from "@/lib/logger";
import { getUserAuthPolicy } from "@/lib/hardenedAuthDb";

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();
    if (!email) {
      return NextResponse.json({ error: "Identity email required." }, { status: 400 });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const db = getDb();
    const policy = await getUserAuthPolicy(db, cleanEmail);

    if (policy.isAdminAccount) {
      return NextResponse.json({
        twoFactorEnabled: false,
        exists: false,
        isAdminAccount: true,
        ssoAllowed: false,
        warning:
          "Restricted Portal: Administrator & SuperAdmin accounts cannot sign in via the user login link (/login). Use your custom Admin Gateway URL.",
      });
    }

    const vu: any = await db
      .prepare("SELECT two_factor_enabled FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1")
      .bind(cleanEmail)
      .first()
      .catch(() => null);

    return NextResponse.json({
      twoFactorEnabled: vu?.two_factor_enabled === 1,
      exists: policy.exists,
      plan: policy.plan,
      ssoAllowed: policy.ssoAllowed,
      ssoReason: policy.ssoReason,
      hasBackupEmail: policy.hasBackupEmail,
      hasRecoverySeed: policy.hasRecoverySeed,
      passkeyCount: policy.passkeyCount,
      signupCompleted: policy.signupCompleted,
    });
  } catch (error: any) {
    logger.error("[PRE_CHECK_ERROR]", error);
    return NextResponse.json({ twoFactorEnabled: false, error: "Security check failed." }, { status: 500 });
  }
}
