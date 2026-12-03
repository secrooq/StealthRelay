'use client';

import React from 'react';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import StealthMeetingDashboard from '@/components/StealthMeetingDashboard';

export default function StealthMeetingPage() {
  return (
    <AppWorkspaceShell noPadding>
      <StealthMeetingDashboard />
    </AppWorkspaceShell>
  );
}
