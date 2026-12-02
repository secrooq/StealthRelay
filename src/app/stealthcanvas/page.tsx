'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Lock, ArrowRight } from 'lucide-react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import StealthCanvasDashboard from '@/components/canvas/StealthCanvasDashboard';
import { VaultProvider, useVault } from '@/components/VaultProvider';
import VaultSetup from '@/components/VaultSetup';
import VaultLock from '@/components/VaultLock';

function CanvasController() {
  const { vaultKey } = useVault();
  const { status: authStatus } = useSession();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDevBypass =
    mounted &&
    authStatus === 'authenticated' &&
    typeof window !== 'undefined' &&
    Boolean(sessionStorage.getItem('stealth_vault_key'));

  const [profileState, setProfileState] = useState<{
    exists: boolean;
    profile?: any;
    loading: boolean;
    unauthorized: boolean;
  }>({ exists: false, loading: true, unauthorized: false });

  const checkProfile = async () => {
    setProfileState((s) => ({ ...s, loading: true }));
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
          unauthorized: false,
        });
      } else {
        setProfileState((s) => ({ ...s, loading: false }));
      }
    } catch {
      setProfileState((s) => ({ ...s, loading: false }));
    }
  };

  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      setProfileState({ exists: false, loading: false, unauthorized: true });
      return;
    }
    void checkProfile();
  }, [authStatus]);

  if (isDevBypass) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <StealthCanvasDashboard />
      </div>
    );
  }

  if (profileState.loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <Loader2 className="w-6 h-6 text-[#111111] animate-spin mb-3" />
        <p className="text-[#8A8884] text-xs font-medium tracking-wider uppercase font-mono">
          Verifying zero-knowledge session...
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
        <h2 className="text-lg font-bold text-[#111111] tracking-tight">Authentication Required</h2>
        <p className="text-xs text-[#8A8884] mt-2 mb-6 leading-relaxed">
          Stealth Canvas zero-knowledge enclave is end-to-end encrypted. Sign in to unlock your collaborative whiteboards.
        </p>
        <Link
          href="/login?callbackUrl=/stealthcanvas"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer"
        >
          <span>Sign In to Stealth Canvas</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  if (!vaultKey) {
    if (profileState.exists && profileState.profile?.wrapped_vault_key_pwd) {
      return <VaultLock profile={profileState.profile} onReset={checkProfile} />;
    }
    return <VaultSetup onComplete={checkProfile} />;
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <StealthCanvasDashboard />
    </div>
  );
}

export default function StealthCanvasPage() {
  return (
    <VaultProvider>
      <AppWorkspaceShell viewBadge="Stealth Canvas (Zero-Knowledge)" noPadding={true}>
        <CanvasController />
      </AppWorkspaceShell>
    </VaultProvider>
  );
}
