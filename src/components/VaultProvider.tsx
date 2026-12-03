'use client';

import React, { createContext, useContext, useState } from 'react';
import { getOrInitSovereignProductKey } from '../lib/shamirCrypto';

type VaultContextType = {
  vaultKey: string | null;
  setVaultKey: (key: string | null) => void;
  lockVault: () => void;
  isLocked: boolean;
};

const VaultContext = createContext<VaultContextType>({
  vaultKey: null,
  setVaultKey: () => {},
  lockVault: () => {},
  isLocked: true
});

export const VaultProvider = ({ children }: { children: React.ReactNode }) => {
  const [vaultKey, setVaultKeyInternal] = useState<string | null>(null);

  const setVaultKey = (key: string | null) => {
    setVaultKeyInternal(key);
    if (typeof window !== "undefined") {
      if (key) {
        sessionStorage.setItem("stealth_vault_key", key);
      } else {
        sessionStorage.removeItem("stealth_vault_key");
      }
    }
  };

  const lockVault = () => {
    setVaultKey(null);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event('vault:lock'));
    }
  };

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = sessionStorage.getItem("stealth_vault_key");
      if (stored && stored !== "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=") {
        setVaultKeyInternal(stored);
      } else if (localStorage.getItem("stealth_vault_gf256_s2")) {
        void getOrInitSovereignProductKey("vault").then((result) => {
          if (result?.keyBase64) {
            sessionStorage.setItem("stealth_vault_key", result.keyBase64);
            setVaultKeyInternal(result.keyBase64);
          }
        });
      }
    }
    const handleLockEvent = () => {
      setVaultKeyInternal(null);
    };
    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === 'stealth_vault_key' && !e.newValue) {
        setVaultKeyInternal(null);
      }
    };
    window.addEventListener('vault:lock', handleLockEvent);
    window.addEventListener('storage', handleStorageEvent);
    return () => {
      window.removeEventListener('vault:lock', handleLockEvent);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, []);

  return (
    <VaultContext.Provider value={{ vaultKey, setVaultKey, lockVault, isLocked: !vaultKey }}>
      {children}
    </VaultContext.Provider>
  );
};

export const useVault = () => useContext(VaultContext);
