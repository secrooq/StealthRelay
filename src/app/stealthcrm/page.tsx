'use client';

import React from 'react';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import { VaultProvider } from '@/components/VaultProvider';
import StealthCrmDashboard from '@/components/StealthCrmDashboard';

export default function StealthCrmPage() {
  return (
    <VaultProvider>
      <AppWorkspaceShell viewBadge="PQC • Confidential CRM" noPadding={true}>
        <StealthCrmDashboard />
      </AppWorkspaceShell>
    </VaultProvider>
  );
}
