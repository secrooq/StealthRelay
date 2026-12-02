import RelayDashboardNew from '@/components/RelayDashboardNew';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Stealth Relay - Dynamic Email Masking',
  description: 'Generate armored email aliases on the edge.'
};

export default function StealthRelayPage() {
  return (
    <AppWorkspaceShell viewBadge="All Aliases" noPadding={true}>
      <RelayDashboardNew />
    </AppWorkspaceShell>
  );
}
