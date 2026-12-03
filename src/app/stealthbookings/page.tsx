'use client';

import React from 'react';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import StealthBookingsDashboard from '@/components/StealthBookingsDashboard';

export default function StealthBookingsPage() {
  return (
    <AppWorkspaceShell noPadding>
      <StealthBookingsDashboard />
    </AppWorkspaceShell>
  );
}
