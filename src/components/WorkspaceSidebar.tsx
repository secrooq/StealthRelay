'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutGrid, Mail, Link as LinkIcon, Lock } from 'lucide-react';
import { useSession } from 'next-auth/react';

interface WorkspaceSidebarProps {
  aliasCount?: number;
  vaultCount?: number;
}

export default function WorkspaceSidebar({ aliasCount = 0, vaultCount = 0 }: WorkspaceSidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const userEmail = session?.user?.email || 'admin@stealthrelay.com';
  const initial = userEmail.charAt(0).toUpperCase();

  const isRelay = pathname.startsWith('/relay');
  const isShare = pathname.startsWith('/secret');
  const isVault = pathname.startsWith('/vault');
  const isDashboard = pathname.startsWith('/dashboard');

  return (
    <aside className="w-64 shrink-0 border-r border-gray-150 bg-white/70 backdrop-blur-md flex flex-col justify-between p-4 font-sans select-none">
      <div className="space-y-6">
        {/* Search input pill */}
        <div className="relative">
          <input
            type="text"
            placeholder="Search..."
            className="w-full bg-gray-100/80 border border-gray-200/80 rounded-xl py-2 pl-9 pr-3 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300 focus:bg-white transition"
          />
          <svg className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        {/* Navigation Sections */}
        <div className="space-y-5">
          {/* Overview */}
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-3 block mb-1.5">
              Overview
            </span>
            <Link
              href="/dashboard"
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition ${
                isDashboard ? 'bg-gray-100 text-gray-900 font-semibold' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <LayoutGrid className="w-4 h-4 text-gray-400" />
              <div>
                <p className="leading-none text-[13px]">Dashboard</p>
                <p className="text-[10px] text-gray-400 mt-0.5">Workspace</p>
              </div>
            </Link>
          </div>

          {/* Relay */}
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-3 block mb-1.5">
              Relay
            </span>
            <Link
              href="/relay"
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition ${
                isRelay ? 'bg-gray-100 text-gray-900 font-semibold shadow-xs' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <Mail className="w-4 h-4 text-gray-400" />
              <div>
                <p className="leading-none text-[13px]">All Aliases</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{aliasCount} active</p>
              </div>
            </Link>
          </div>

          {/* Share */}
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-3 block mb-1.5">
              Share
            </span>
            <Link
              href="/secret"
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition ${
                isShare ? 'bg-gray-100 text-gray-900 font-semibold shadow-xs' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <LinkIcon className="w-4 h-4 text-gray-400" />
              <div>
                <p className="leading-none text-[13px]">New Secure Link</p>
                <p className="text-[10px] text-gray-400 mt-0.5">Burn after reading</p>
              </div>
            </Link>
          </div>

          {/* Vault */}
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-3 block mb-1.5">
              Vault
            </span>
            <Link
              href="/vault"
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition ${
                isVault ? 'bg-gray-100 text-gray-900 font-semibold shadow-xs' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <Lock className="w-4 h-4 text-gray-400" />
              <div>
                <p className="leading-none text-[13px]">Stored Files</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{vaultCount} items</p>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* User profile bottom item */}
      <div className="pt-4 border-t border-gray-150 flex items-center gap-3 px-2">
        <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-gray-900 truncate leading-tight">{userEmail}</p>
          <p className="text-[10px] text-gray-400 leading-tight">Free Trial • 3 days left</p>
        </div>
      </div>
    </aside>
  );
}
