'use client';

import { useEffect, useState } from 'react';
import { Loader2, Lock, ArrowRight } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { VaultProvider, useVault } from '../../components/VaultProvider';
import VaultSetup from '../../components/VaultSetup';
import VaultLock from '../../components/VaultLock';
import VaultDashboardNew from '../../components/VaultDashboardNew';
import AppWorkspaceShell from '../../components/AppWorkspaceShell';

function VaultController() {
  const { vaultKey } = useVault();
  const { status: authStatus } = useSession();
  const router = useRouter();
  const [profileState, setProfileState] = useState<{ exists: boolean; profile?: any; loading: boolean; unauthorized: boolean }>({
    exists: false,
    loading: true,
    unauthorized: false
  });

  const checkProfile = async () => {
    setProfileState(s => ({ ...s, loading: true }));
    try {
      const res = await fetch('/api/vault/profile');
      if (res.status === 401) {
        setProfileState({
          exists: false,
          loading: false,
          unauthorized: true
        });
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setProfileState({
          exists: data.exists,
          profile: data.profile,
          loading: false,
          unauthorized: false
        });
      } else {
        setProfileState(s => ({ ...s, loading: false }));
      }
    } catch (e) {
      setProfileState(s => ({ ...s, loading: false }));
    }
  };

  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      setProfileState({
        exists: false,
        loading: false,
        unauthorized: true
      });
      return;
    }
    if (authStatus === 'authenticated') {
      checkProfile();
    }
  }, [authStatus]);

  const hasActiveVaultKey =
    authStatus === 'authenticated' &&
    typeof window !== 'undefined' &&
    Boolean(sessionStorage.getItem('stealth_vault_key'));

  if (hasActiveVaultKey) {
    return <VaultDashboardNew />;
  }

  if (profileState.loading || authStatus === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <Loader2 className="w-6 h-6 text-[#111111] animate-spin mb-3" />
        <p className="text-[#8A8884] text-xs font-medium tracking-wider uppercase">Verifying session...</p>
      </div>
    );
  }

  // Case 0: Unauthenticated user
  if (profileState.unauthorized || authStatus === 'unauthenticated') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] max-w-md mx-auto text-center px-4">
        <div className="w-12 h-12 rounded-2xl bg-[#F6F5F3] flex items-center justify-center mb-4 border border-[#EDEBE7]">
          <Lock className="w-6 h-6 text-[#111111]" />
        </div>
        <h2 className="text-lg font-bold text-[#111111] tracking-tight">Authentication Required</h2>
        <p className="text-xs text-[#8A8884] mt-2 mb-6 leading-relaxed">
          Zero-knowledge vault storage is tied to your end-to-end encrypted identity. Sign in to unlock your persistent key envelope.
        </p>
        <Link
          href="/login?callbackUrl=/vault"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer"
        >
          <span>Sign In to Vault</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  // Case 1: New user, must setup
  if (!profileState.exists) {
    return <VaultSetup onComplete={checkProfile} />;
  }

  // Case 2: Profile exists, but we haven't unlocked the key locally in this session
  if (!vaultKey && profileState.profile?.wrapped_vault_key_pwd) {
    return <VaultLock profile={profileState.profile} onReset={checkProfile} />;
  }

  // Case 3: Key derived, user authenticated, show vault content
  return <VaultDashboardNew />;
}

export default function VaultPage() {
  return (
    <VaultProvider>
      <AppWorkspaceShell viewBadge="Stored Files">
        <VaultController />
      </AppWorkspaceShell>
    </VaultProvider>
  );
}
