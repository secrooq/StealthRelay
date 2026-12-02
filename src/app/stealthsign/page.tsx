'use client';

import React from 'react';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import StealthSignDashboard from '@/components/sign/StealthSignDashboard';

export default function StealthSignPage() {
  return (
    <AppWorkspaceShell viewBadge="PQC • eIDAS e-Sign" noPadding={true}>
      <StealthSignDashboard />
    </AppWorkspaceShell>
  );
}