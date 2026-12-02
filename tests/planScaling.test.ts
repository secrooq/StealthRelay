import { describe, expect, it } from 'vitest';
import {
  ALL_16_STEALTH_PRODUCTS,
  STEALTH_TIER_SPECS,
  clampPlanSeats,
  computeScaledTierLimits,
  isDowngradePlan,
  normalizeStealthPlan,
} from '@/lib/plans';

describe('StealthRelay 16-Product Multi-Workspace Plan Scaling', () => {
  it('exposes all 16 encrypted products cleanly across plans', () => {
    expect(ALL_16_STEALTH_PRODUCTS).toHaveLength(16);
    expect(STEALTH_TIER_SPECS.FREE.lockedProducts).toEqual([]);
    expect(STEALTH_TIER_SPECS.STARTER.lockedProducts).toEqual([]);
    expect(STEALTH_TIER_SPECS.PRO.lockedProducts).toEqual([]);
    expect(STEALTH_TIER_SPECS.ELITE.lockedProducts).toEqual([]);
  });

  it('matches default Starter, Pro, and Enterprise workspace, user, and storage quotas', () => {
    const free = computeScaledTierLimits('FREE', 1);
    expect(free.maxWorkspaces).toBe(1);
    expect(free.storageGb).toBe(2);

    const starter1 = computeScaledTierLimits('STARTER', 1);
    expect(starter1.maxWorkspaces).toBe(3);
    expect(starter1.storageGb).toBe(100);
    expect(starter1.maxUsersPerWorkspace).toBe(5);
    expect(starter1.yearlyMonthlyUsd).toBe(15);

    const starter2 = computeScaledTierLimits('STARTER', 2);
    expect(starter2.maxWorkspaces).toBe(6);
    expect(starter2.storageGb).toBe(200);
    expect(starter2.maxTotalUsers).toBe(10);
    expect(starter2.yearlyMonthlyUsd).toBe(30);

    const pro1 = computeScaledTierLimits('PRO', 1);
    expect(pro1.maxWorkspaces).toBe(5);
    expect(pro1.storageGb).toBe(500);
    expect(pro1.maxUsersPerWorkspace).toBe(10);

    const elite1 = computeScaledTierLimits('ELITE', 1);
    expect(elite1.maxWorkspaces).toBe(10);
    expect(elite1.storageGb).toBe(3072);
    expect(elite1.maxUsersPerWorkspace).toBe(30);
  });

  it('normalizes plan aliases and prevents invalid downgrades cleanly', () => {
    expect(normalizeStealthPlan('enterprise')).toBe('ELITE');
    expect(normalizeStealthPlan('pro')).toBe('PRO');
    expect(clampPlanSeats('FREE', 5)).toBe(1);
    expect(isDowngradePlan('PRO', 'STARTER')).toBe(true);
    expect(isDowngradePlan('STARTER', 'PRO')).toBe(false);
  });
});
