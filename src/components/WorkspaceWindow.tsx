'use client';

import React from 'react';
import WorkspaceSidebar from './WorkspaceSidebar';

interface WorkspaceWindowProps {
  children: React.ReactNode;
  viewBadge?: string;
  aliasCount?: number;
  vaultCount?: number;
}

export default function WorkspaceWindow({
  children,
  viewBadge,
  aliasCount,
  vaultCount,
}: WorkspaceWindowProps) {
  return (
    <div className="min-h-screen bg-[#f2f3f5] p-3 sm:p-6 md:p-10 flex items-center justify-center font-sans">
      <div className="w-full max-w-6xl bg-white border border-gray-200/90 rounded-2xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.07)] overflow-hidden flex flex-col min-h-[820px]">
        {/* macOS Window Titlebar */}
        <div className="h-10 border-b border-gray-150 bg-white flex items-center justify-between px-4 select-none shrink-0">
          {/* Mac window traffic light buttons */}
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#ff5f56] border border-[#e0443e]/40 shadow-xs inline-block" />
            <span className="w-3 h-3 rounded-full bg-[#ffbd2e] border border-[#dea123]/40 shadow-xs inline-block" />
            <span className="w-3 h-3 rounded-full bg-[#27c93f] border border-[#1aab29]/40 shadow-xs inline-block" />
            <span className="ml-1 text-gray-300 font-light text-sm leading-none">+</span>
          </div>

          {/* Centered App title */}
          <div className="text-[11px] font-medium text-gray-500 tracking-tight">
            StealthRelay <span className="text-gray-300 mx-1">—</span> Private by default
          </div>

          {/* Right badge if provided */}
          <div className="min-w-[70px] flex justify-end">
            {viewBadge && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-black text-white shadow-xs">
                {viewBadge}
              </span>
            )}
          </div>
        </div>

        {/* Window Body: Left sidebar + Right content area */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-white">
          <WorkspaceSidebar aliasCount={aliasCount} vaultCount={vaultCount} />
          <main className="flex-1 p-6 md:p-10 overflow-y-auto bg-white flex flex-col">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
