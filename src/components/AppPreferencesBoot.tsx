'use client';

import { useEffect } from 'react';
import { useSession } from 'next-auth/react';

export function applyAppearanceToDom(opts?: {
  theme?: string;
  font?: string;
  density?: string;
  reduceMotion?: boolean;
}) {
  if (typeof window === 'undefined') return;
  const root = document.documentElement;

  const theme = opts?.theme || localStorage.getItem('stealth_ui_theme') || 'light';
  const font = opts?.font || localStorage.getItem('stealth_ui_font') || 'System';
  const density = opts?.density || localStorage.getItem('stealth_ui_density') || 'Comfortable';
  const reduceMotion =
    typeof opts?.reduceMotion === 'boolean'
      ? opts.reduceMotion
      : localStorage.getItem('stealth_ui_reduce_motion') === 'true';

  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const effectiveTheme = theme === 'dark' || (theme === 'system' && prefersDark) ? 'dark' : 'light';

  root.setAttribute('data-theme', theme);
  root.setAttribute('data-effective-theme', effectiveTheme);
  root.classList.toggle('dark', effectiveTheme === 'dark');
  root.style.colorScheme = effectiveTheme;
  root.setAttribute('data-ui-font', font.toLowerCase());
  root.setAttribute('data-density', density.toLowerCase());
  root.setAttribute('data-reduce-motion', String(reduceMotion));
}

export default function AppPreferencesBoot() {
  const { status } = useSession();

  useEffect(() => {
    applyAppearanceToDom();

    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    const handleChange = () => applyAppearanceToDom();
    window.addEventListener('stealth-appearance-change', handleChange);
    window.addEventListener('storage', handleChange);
    mql?.addEventListener?.('change', handleChange);

    // Sync persisted UI preferences from backend only when authenticated
    if (status === 'authenticated') {
      fetch('/api/user/preferences')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data || data.error) return;
          if (data.ui_theme) localStorage.setItem('stealth_ui_theme', data.ui_theme);
          if (data.ui_font) localStorage.setItem('stealth_ui_font', data.ui_font);
          if (data.ui_density) localStorage.setItem('stealth_ui_density', data.ui_density);
          if (typeof data.ui_reduce_motion === 'boolean') {
            localStorage.setItem('stealth_ui_reduce_motion', String(data.ui_reduce_motion));
          }
          applyAppearanceToDom();
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('stealth-appearance-change', handleChange);
      window.removeEventListener('storage', handleChange);
      mql?.removeEventListener?.('change', handleChange);
    };
  }, [status]);

  return null;
}
