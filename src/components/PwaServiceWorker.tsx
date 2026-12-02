'use client';

import { useEffect } from 'react';

export default function PwaServiceWorker() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const registerSw = async () => {
      try {
        await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      } catch {
        // Ignore in restricted webviews
      }
    };

    registerSw();

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as any).__stealthPwaInstallPrompt = e;
      window.dispatchEvent(new CustomEvent('stealth-pwa-installable'));
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  return null;
}
