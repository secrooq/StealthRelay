/**
 * src/lib/plans.ts
 * Pure client-safe StealthRelay tier definitions, rank comparison, and upgrade-only helpers.
 * Safe to import in both Server Routes and Client Components without pulling Node/Cloudflare server bindings.
 */

export const ALL_16_STEALTH_PRODUCTS = [
  'vault',
  'vanish',
  'relay',
  'pass',
  'writer',
  'sheet',
  'notes',
  'canvas',
  'tasks',
  'calendar',
  'contacts',
  'bookings',
  'meeting',
  'chat',
  'crm',
  'sign',
] as const;

export type StealthProductKey = (typeof ALL_16_STEALTH_PRODUCTS)[number];

export type StealthTierId = 'FREE' | 'STARTER' | 'PRO' | 'ELITE';

export interface StealthTierSpec {
  id: StealthTierId;
  name: string;
  storageGb: number;
  maxUsersPerWorkspace: number;
  maxTotalUsersPerSeat: number;
  workspacesPerSeat: number;
  maxWorkspaces: number;
  maxSeats: number;
  yearlyMonthlyUsd: number;
  monthlyUsd: number;
  lockedProducts: StealthProductKey[];
}

export interface ScaledTierLimits {
  plan: StealthTierId;
  tierName: string;
  seats: number;
  storageGb: number;
  maxUsersPerWorkspace: number;
  maxTotalUsers: number;
  workspacesPerSeat: number;
  maxWorkspaces: number;
  yearlyMonthlyUsd: number;
  yearlyTotalUsd: number;
  monthlyUsd: number;
  lockedProducts: StealthProductKey[];
}

export const STEALTH_TIER_SPECS: Record<StealthTierId, StealthTierSpec> = {
  FREE: {
    id: 'FREE',
    name: 'Free',
    storageGb: 2,
    maxUsersPerWorkspace: 1,
    maxTotalUsersPerSeat: 1,
    workspacesPerSeat: 1,
    maxWorkspaces: 1,
    maxSeats: 1,
    yearlyMonthlyUsd: 0,
    monthlyUsd: 0,
    lockedProducts: [],
  },
  STARTER: {
    id: 'STARTER',
    name: 'Starter',
    storageGb: 100,
    maxUsersPerWorkspace: 5,
    maxTotalUsersPerSeat: 5,
    workspacesPerSeat: 3,
    maxWorkspaces: 3,
    maxSeats: 20,
    yearlyMonthlyUsd: 15,
    monthlyUsd: 19,
    lockedProducts: [],
  },
  PRO: {
    id: 'PRO',
    name: 'Pro',
    storageGb: 500,
    maxUsersPerWorkspace: 10,
    maxTotalUsersPerSeat: 10,
    workspacesPerSeat: 5,
    maxWorkspaces: 5,
    maxSeats: 20,
    yearlyMonthlyUsd: 41,
    monthlyUsd: 49,
    lockedProducts: [],
  },
  ELITE: {
    id: 'ELITE',
    name: 'Enterprise',
    storageGb: 3072, // 3 TB
    maxUsersPerWorkspace: 30,
    maxTotalUsersPerSeat: 30,
    workspacesPerSeat: 10,
    maxWorkspaces: 10,
    maxSeats: 50,
    yearlyMonthlyUsd: 79,
    monthlyUsd: 99,
    lockedProducts: [],
  },
};

export function clampPlanSeats(plan?: string | null, rawSeats?: number | string | null): number {
  const normalized = normalizeStealthPlan(plan);
  if (normalized === 'FREE') return 1;
  const spec = STEALTH_TIER_SPECS[normalized];
  const parsed = Math.floor(Number(rawSeats || 1));
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(spec.maxSeats, parsed);
}

export function computeScaledTierLimits(plan?: string | null, rawSeats?: number | string | null): ScaledTierLimits {
  const normalized = normalizeStealthPlan(plan);
  const spec = STEALTH_TIER_SPECS[normalized];
  const seats = clampPlanSeats(normalized, rawSeats);
  return {
    plan: normalized,
    tierName: spec.name,
    seats,
    storageGb: spec.storageGb * seats,
    maxUsersPerWorkspace: spec.maxUsersPerWorkspace,
    maxTotalUsers: spec.maxTotalUsersPerSeat * seats,
    workspacesPerSeat: spec.workspacesPerSeat,
    maxWorkspaces: spec.workspacesPerSeat * seats,
    yearlyMonthlyUsd: spec.yearlyMonthlyUsd * seats,
    yearlyTotalUsd: spec.yearlyMonthlyUsd * seats * 12,
    monthlyUsd: spec.monthlyUsd * seats,
    lockedProducts: spec.lockedProducts,
  };
}

export const STEALTH_TIER_RANK: Record<StealthTierId, number> = {
  FREE: 0,
  STARTER: 1,
  PRO: 2,
  ELITE: 3,
};

export function normalizeStealthPlan(rawPlan?: string | null): StealthTierId {
  const p = String(rawPlan || '').trim().toUpperCase();
  if (p === 'FREE' || p === 'FREE_TRIAL' || p === '') return 'FREE';
  if (p === 'STARTER' || p === 'CONTRACTOR') return 'STARTER';
  if (p === 'PRO' || p === 'PHANTOM') return 'PRO';
  if (p === 'ELITE' || p === 'ENTERPRISE') return 'ELITE';
  return 'FREE';
}

export function isDowngradePlan(currentPlan?: string | null, targetPlan?: string | null): boolean {
  const cur = normalizeStealthPlan(currentPlan);
  const nxt = normalizeStealthPlan(targetPlan);
  return STEALTH_TIER_RANK[nxt] < STEALTH_TIER_RANK[cur];
}
