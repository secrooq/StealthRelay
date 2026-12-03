'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Lock, ArrowRight } from 'lucide-react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import { VaultProvider, useVault } from '@/components/VaultProvider';
import VaultSetup from '@/components/VaultSetup';
import VaultLock from '@/components/VaultLock';
import StealthContactsDashboard from '@/components/StealthContactsDashboard';

function ContactsController() {
  const { vaultKey } = useVault();
  const { status: authStatus } = useSession();
  const [profileState, setProfileState] = useState<{
    exists: boolean;
    profile?: any;
    loading: boolean;
    unauthorized: boolean;
  }>({ exists: false, loading: true, unauthorized: false });
  const [isDevBypass, setIsDevBypass] = useState(false);

  const checkProfile = async () => {
    setProfileState(s => ({ ...s, loading: true }));
    try {
      const res = await fetch('/api/vault/profile');
      if (res.status === 401) {
        setProfileState({ exists: false, loading: false, unauthorized: true });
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
    } catch {
      setProfileState(s => ({ ...s, loading: false }));
    }
  };

  useEffect(() => {
    if (authStatus === 'authenticated' && typeof window !== 'undefined' && sessionStorage.getItem('stealth_vault_key')) {
      setIsDevBypass(true);
    }
    if (authStatus === 'unauthenticated') {
      setProfileState({ exists: false, loading: false, unauthorized: true });
      return;
    }
    checkProfile();
  }, [authStatus]);

  if (isDevBypass) {
    return <StealthContactsDashboard />;
  }

  if (profileState.loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <Loader2 className="w-6 h-6 text-[#111111] animate-spin mb-3" />
        <p className="text-[#8A8884] text-xs font-mono uppercase tracking-wider">
          Verifying zero-knowledge contacts session...
        </p>
      </div>
    );
  }

  if (!isDevBypass && (profileState.unauthorized || authStatus === 'unauthenticated')) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] max-w-md mx-auto text-center px-4">
        <div className="w-12 h-12 rounded-2xl bg-[#F6F5F3] flex items-center justify-center mb-4 border border-[#EDEBE7]">
          <Lock className="w-6 h-6 text-[#111111]" />
        </div>
        <h2 className="text-lg font-bold text-[#111111]">Authentication Required</h2>
        <p className="text-xs text-[#8A8884] mt-2 mb-6 leading-relaxed">
          Sign in to access post-quantum zero-knowledge encrypted contacts.
        </p>
        <Link
          href="/login?callbackUrl=/stealthcontacts"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition"
        >
          <span>Sign In to Stealth Contacts</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  if (isDevBypass) {
    return <StealthContactsDashboard />;
  }

  if (!vaultKey) {
    if (profileState.exists && profileState.profile?.wrapped_vault_key_pwd) {
      return <VaultLock profile={profileState.profile} onReset={checkProfile} />;
    }
    return <VaultSetup onComplete={checkProfile} />;
  }

  return <StealthContactsDashboard />;
}

export default function StealthContactsPage() {
  return (
    <VaultProvider>
      <AppWorkspaceShell viewBadge="Stealth Contacts (Post-Quantum E2EE)" noPadding={true}>
        <ContactsController />
      </AppWorkspaceShell>
    </VaultProvider>
  );
}
