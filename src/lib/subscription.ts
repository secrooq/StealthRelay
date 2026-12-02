import { getDb } from "./db";
import { logger } from "@/lib/logger";

export interface UserSubscription {
  user_id: string;
  plan: string;
  status: string;
  current_period_end: string | null;
  billing_period?: string;
  seats?: number;
}

export async function getSubscriptionStatus(userId: string): Promise<UserSubscription> {
  const db = getDb();
  const cleanEmail = userId.trim().toLowerCase();

  let sub = (await db
    .prepare("SELECT * FROM user_subscriptions WHERE LOWER(user_id) = ? LIMIT 1")
    .bind(cleanEmail)
    .first()
    .catch(() => null)) as UserSubscription | null;

  if (!sub) {
    const now = new Date().toISOString();
    try {
      await db
        .prepare(
          "INSERT INTO user_subscriptions (user_id, plan, status, current_period_end, created_at) VALUES (?, ?, ?, ?, ?)"
        )
        .bind(cleanEmail, "FREE", "ACTIVE", null, now)
        .run();
    } catch {}

    sub = {
      user_id: cleanEmail,
      plan: "FREE",
      status: "ACTIVE",
      current_period_end: null,
      seats: 1,
    };
  }

  let billing_period = "monthly";
  if (sub && sub.current_period_end) {
    try {
      const end = new Date(sub.current_period_end).getTime();
      const diffDaysFromNow = (end - Date.now()) / (1000 * 60 * 60 * 24);
      if (diffDaysFromNow > 35) {
        billing_period = "yearly";
      }
    } catch {}
  }

  return {
    ...sub,
    billing_period,
  };
}

export async function verifyActiveAccess(userId: string): Promise<boolean> {
  try {
    const sub = await getSubscriptionStatus(userId);
    const status = String(sub.status || "ACTIVE").toUpperCase();
    return status !== "BANNED" && status !== "EXPIRED" && status !== "CANCELLED";
  } catch (err) {
    logger.warn("[SUBSCRIPTION] Access check fallback:", err);
    return true;
  }
}
