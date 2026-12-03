'use client';

import React from 'react';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import SettingsOverviewNew from '@/components/SettingsOverviewNew';
import { VaultProvider } from '@/components/VaultProvider';

export default function SettingsPage() {
  return (
    <AppWorkspaceShell viewBadge="Settings">
      <VaultProvider>
        <SettingsOverviewNew />
      </VaultProvider>
    </AppWorkspaceShell>
  );
}

