'use client';

import React from 'react';
import { Sliders } from 'lucide-react';

export default function OpenPreferencesButton() {
  return (
    <button
      type="button"
      onClick={() => {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('stealth-open-cookie-preferences'));
        }
      }}
      className="px-4 py-2.5 rounded-xl bg-[#111111] text-white hover:bg-black font-mono text-xs font-semibold inline-flex items-center gap-2 shadow-xs transition cursor-pointer"
    >
      <Sliders className="w-3.5 h-3.5 text-emerald-400" />
      Open Cookie Preferences Modal
    </button>
  );
}
