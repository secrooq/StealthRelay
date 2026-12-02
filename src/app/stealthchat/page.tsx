'use client';

import React from 'react';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import StealthChatDashboard from '@/components/StealthChatDashboard';

export default function StealthChatPage() {
  return (
    <AppWorkspaceShell viewBadge="PQC • Sovereign Enclave" noPadding={true}>
      <StealthChatDashboard />
    </AppWorkspaceShell>
  );
}
