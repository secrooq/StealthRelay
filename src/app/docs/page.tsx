import DocsPortalClient from '@/components/DocsPortalClient';

export const metadata = {
  title: 'Documentation — StealthRelay Zero-Knowledge Workspace Suite',
  description:
    'Complete documentation for StealthRelay cryptography (ML-KEM-768, AES-256-GCM, GF(2^8) Shamir), unified encrypted vault storage, product modules, and PWA setup.',
};

export default function DocsPage() {
  return <DocsPortalClient />;
}
