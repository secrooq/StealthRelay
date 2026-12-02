import RelayDashboardNew from '@/components/RelayDashboardNew';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'StealthRelay - Dynamic Email Masking',
  description: 'Generate armored email aliases on the edge.'
};

export default function RelayPage() {
  return (
    <AppWorkspaceShell viewBadge="All Aliases">
      <RelayDashboardNew />
    </AppWorkspaceShell>
  );
}
