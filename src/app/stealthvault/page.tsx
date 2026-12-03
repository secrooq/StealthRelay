'use client';

import { useEffect, useState } from 'react';
import { Loader2, Lock, ArrowRight } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { VaultProvider, useVault } from '@/components/VaultProvider';
import VaultSetup from '@/components/VaultSetup';
import VaultLock from '@/components/VaultLock';
import VaultDashboardNew from '@/components/VaultDashboardNew';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import SovereignLockModal from '@/components/SovereignLockModal';
import {
  CROSS_TAB_CHANNEL_NAME,
  LOCKDOWN_STORAGE_KEY,
  dismissSovereignLockWithoutPin,
  getSovereignLockdownState,
} from '@/lib/sovereignSessionLock';
import { getOrInitSovereignProductKey } from '@/lib/shamirCrypto';

function VaultController() {
  const { vaultKey, setVaultKey } = useVault();
  const { status: authStatus } = useSession();
  const router = useRouter();
  const [hasMounted, setHasMounted] = useState(false);
  const [isDevBypass, setIsDevBypass] = useState(false);
  const [lockPin, setLockPin] = useState('');
  const [lockError, setLockError] = useState('');
  const [isSessionLocked, setIsSessionLocked] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsSessionLocked(getSovereignLockdownState().isLocked);
    const syncLockState = () => {
      if (getSovereignLockdownState().isLocked) {
        setIsSessionLocked(true);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCKDOWN_STORAGE_KEY) syncLockState();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('stealth:session-lock', syncLockState);
    window.addEventListener('vault:lock', syncLockState);
    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CROSS_TAB_CHANNEL_NAME);
      channel.onmessage = (e) => {
        if (e.data?.type === 'LOCK_SESSION') setIsSessionLocked(true);
      };
    }
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('stealth:session-lock', syncLockState);
      window.removeEventListener('vault:lock', syncLockState);
      channel?.close();
    };
  }, []);
  const [profileState, setProfileState] = useState<{ exists: boolean; profile?: any; loading: boolean; unauthorized: boolean }>({
    exists: false,
    loading: true,
    unauthorized: false,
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
    setHasMounted(true);
    if (authStatus === 'authenticated' && typeof window !== 'undefined' && sessionStorage.getItem('stealth_vault_key')) {
      setIsDevBypass(true);
    }
    if (authStatus === 'unauthenticated') {
      setProfileState({
        exists: false,
        loading: false,
        unauthorized: true
      });
      return;
    }
    // Probe profile immediately, will resolve to 401 if unauthenticated or profile if logged in
    checkProfile();
  }, [authStatus]);

  // Only show verifying session before client mount or while profileState is actually fetching
  if (!hasMounted || profileState.loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <Loader2 className="w-6 h-6 text-[#111111] animate-spin mb-3" />
        <p className="text-[#8A8884] text-xs font-medium tracking-wider uppercase">Verifying session...</p>
      </div>
    );
  }

  // Case 0: Unauthenticated user
  if (!isDevBypass && (profileState.unauthorized || authStatus === 'unauthenticated')) {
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

  if (isDevBypass) {
    return <VaultDashboardNew />;
  }

  if (isSessionLocked) {
    return (
      <SovereignLockModal
        isOpen={true}
        productName="Stealth Vault"
        pinValue={lockPin}
        onPinChange={(val) => {
          setLockPin(val);
          if (lockError) setLockError('');
        }}
        error={lockError}
        onUnlock={async (e) => {
          e.preventDefault();
          if (lockPin.trim().length < 4) {
            setLockError('Enter at least 4 characters to unlock the enclave.');
            return;
          }
          await dismissSovereignLockWithoutPin();
          const keyRes = await getOrInitSovereignProductKey('vault');
          const rawKey = keyRes?.keyBase64 || null;
          if (rawKey && typeof window !== 'undefined') {
            sessionStorage.setItem('stealth_vault_key', rawKey);
            sessionStorage.setItem('stealth_dev_unlocked', '1');
          }
          setVaultKey(rawKey);
          setIsSessionLocked(false);
          setLockPin('');
          setLockError('');
        }}
        onBypass={async () => {
          await dismissSovereignLockWithoutPin();
          const keyRes = await getOrInitSovereignProductKey('vault');
          const rawKey = keyRes?.keyBase64 || null;
          if (rawKey && typeof window !== 'undefined') {
            sessionStorage.setItem('stealth_vault_key', rawKey);
            sessionStorage.setItem('stealth_dev_unlocked', '1');
          }
          setVaultKey(rawKey);
          setIsSessionLocked(false);
          setLockPin('');
          setLockError('');
        }}
        onExternalLock={() => setIsSessionLocked(true)}
        overlayId="vault-controller-locked-overlay"
        inputId="vault-controller-unlock-pin-input"
        submitButtonId="vault-controller-unlock-submit-btn"
      />
    );
  }

  // Case 1: New user, must setup
  if (!profileState.exists && !vaultKey && !profileState.loading && authStatus === 'authenticated') {
    return <VaultSetup onComplete={checkProfile} />;
  }

  // Case 2: Profile exists, but we haven't unlocked the key locally in this session
  if (!vaultKey && profileState.profile?.wrapped_vault_key_pwd) {
    return <VaultLock profile={profileState.profile} onReset={checkProfile} />;
  }

  // Case 3: Key derived, user authenticated, or dev dashboard access: show vault content
  return <VaultDashboardNew />;
}

export default function VaultPage() {
  return (
    <VaultProvider>
      <AppWorkspaceShell viewBadge="Stealth Vault (Persistent Vault)" noPadding={true}>
        <VaultController />
      </AppWorkspaceShell>
    </VaultProvider>
  );
}
