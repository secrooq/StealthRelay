'use client';

import React from 'react';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import SovereignOverviewDashboard from '@/components/SovereignOverviewDashboard';

export default function DashboardPage() {
  return (
    <AppWorkspaceShell viewBadge="Overview" noPadding={true}>
      <SovereignOverviewDashboard />
    </AppWorkspaceShell>
  );
}
