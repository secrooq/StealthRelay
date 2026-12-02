'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  Shield, 
  Database, 
  Mail, 
  Lock, 
  CreditCard, 
  CheckCircle2, 
  RefreshCw,
  ExternalLink,
  ChevronRight,
  Globe,
  Sliders
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

interface UserSubInfo {
  email: string;
  plan: string;
  status: string;
  current_period_end: string | null;
}

export default function DashboardOverviewNew() {
  const { data: session } = useSession();
  const router = useRouter();

  const [aliasesCount, setAliasesCount] = useState(1);
  const [storageSize, setStorageSize] = useState(12.4); // in MB
  const [subInfo, setSubInfo] = useState<UserSubInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Delivery Preferences Toggles
  const [strictTls, setStrictTls] = useState(true);
  const [spamFilter, setSpamFilter] = useState(true);
  const [activeRouterNode, setActiveRouterNode] = useState<'us-east-1' | 'eu-west-1'>('us-east-1');
  const [editingRow, setEditingRow] = useState<string | null>(null);

  const userEmail = session?.user?.email || 'admin@stealthrelay.com';

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [aliasesRes, vaultRes, subRes, prefRes] = await Promise.all([
        fetch('/api/relay'),
        fetch('/api/vault/files'),
        fetch('/api/user/subscription'),
        fetch('/api/user/preferences')
      ]);

      if (aliasesRes.ok) {
        const data = await aliasesRes.json();
        if (Array.isArray(data.aliases)) {
          const activeOnly = data.aliases.filter((a: any) => a.is_active === 1).length;
          setAliasesCount(activeOnly);
        }
      }
      if (vaultRes.ok) {
        const data = await vaultRes.json();
        const files = data.files || [];
        const totalBytes = files.reduce((acc: number, f: any) => acc + (f.file_size || 0), 0);
        if (totalBytes > 0) {
          setStorageSize(totalBytes / (1024 * 1024));
        }
      }
      if (subRes.ok) {
        const data = await subRes.json();
        setSubInfo(data);
      }
      if (prefRes.ok) {
        const data = await prefRes.json();
        if (typeof data.enforce_tls !== 'undefined') setStrictTls(data.enforce_tls === 1);
        if (typeof data.spam_filter !== 'undefined') setSpamFilter(data.spam_filter === 1);
        if (data.primary_region) setActiveRouterNode(data.primary_region);
      }
    } catch (err) {
      console.error('Error loading dashboard overview:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const updatePreference = async (updates: { enforce_tls?: boolean; spam_filter?: boolean; primary_region?: string }) => {
    try {
      await fetch('/api/user/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enforce_tls: updates.enforce_tls !== undefined ? updates.enforce_tls : strictTls,
          spam_filter: updates.spam_filter !== undefined ? updates.spam_filter : spamFilter,
          primary_region: updates.primary_region !== undefined ? updates.primary_region : activeRouterNode
        })
      });
    } catch (e) {
      console.error('Error updating preference:', e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="w-full flex flex-col font-sans pb-16">
      
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-[32px] font-bold text-[#222222] tracking-tight leading-tight">
          Account Overview
        </h1>
        <p className="text-[15px] text-[#717171] mt-2 leading-relaxed">
          System telemetry, cryptographic security status, and edge delivery configuration.
        </p>
      </div>

      {/* Airbnb Rows */}
      <div className="border-t border-[#EBEBEB]">
        
        {/* ROW 1: Plan & Billing */}
        <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
          <div className="flex-1 pr-4">
            <span className="font-semibold text-[16px] text-[#222222] block">
              Plan &amp; Billing
            </span>
            <p className="text-[15px] text-[#222222] mt-1">
              {subInfo?.plan ? `${subInfo.plan.toUpperCase()} Plan` : 'Pro Membership — $9 / month'}
            </p>
            <p className="text-[13px] text-[#717171] mt-0.5">
              Unlimited masked relays • 50GB Zero-Knowledge vault • SRS TLS forwarding
            </p>
          </div>
          <div>
            <Link
              href="/settings?tab=billing"
              className="text-[14px] font-medium text-[#222222] underline hover:text-black"
            >
              Manage
            </Link>
          </div>
        </div>

        {/* ROW 2: Active Relays */}
        <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
          <div className="flex-1 pr-4">
            <span className="font-semibold text-[16px] text-[#222222] block">
              Active Relays
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="w-2 h-2 rounded-full bg-[#008A05]" />
              <p className="text-[15px] text-[#222222]">
                {aliasesCount} of 5 active aliases in use
              </p>
            </div>
            <p className="text-[13px] text-[#717171] mt-0.5">
              {5 - (aliasesCount > 5 ? 5 : aliasesCount)} aliases remaining under current quota
            </p>
          </div>
          <div>
            <Link
              href="/relay"
              className="text-[14px] font-medium text-[#222222] underline hover:text-black"
            >
              Manage
            </Link>
          </div>
        </div>

        {/* ROW 3: Vault Status */}
        <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
          <div className="flex-1 pr-4">
            <span className="font-semibold text-[16px] text-[#222222] block">
              Zero-Knowledge Vault
            </span>
            <p className="text-[15px] text-[#222222] mt-1">
              {storageSize.toFixed(1)} MB encrypted storage
            </p>
            <p className="text-[13px] text-[#717171] mt-0.5">
              Client-derived Argon2id (m=64MB, t=3, p=1) • AES-256-GCM chunked
            </p>
          </div>
          <div>
            <Link
              href="/vault"
              className="text-[14px] font-medium text-[#222222] underline hover:text-black"
            >
              Inspect
            </Link>
          </div>
        </div>

        {/* ROW 4: Enforce TLS */}
        <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
          <div className="flex-1 pr-4">
            <span className="font-semibold text-[16px] text-[#222222] block">
              Enforce Strict TLS
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className={`w-2 h-2 rounded-full ${strictTls ? 'bg-[#008A05]' : 'bg-[#717171]'}`} />
              <p className="text-[15px] text-[#222222]">
                {strictTls ? 'Enabled' : 'Disabled'}
              </p>
            </div>
            <p className="text-[13px] text-[#717171] mt-0.5">
              Inbound emails without transport encryption are rejected with SMTP 550
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => {
                const next = !strictTls;
                setStrictTls(next);
                updatePreference({ enforce_tls: next });
              }}
              className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
            >
              {strictTls ? 'Disable' : 'Enable'}
            </button>
          </div>
        </div>

        {/* ROW 5: AI Spam Defense */}
        <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
          <div className="flex-1 pr-4">
            <span className="font-semibold text-[16px] text-[#222222] block">
              AI Spam Defense
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className={`w-2 h-2 rounded-full ${spamFilter ? 'bg-[#008A05]' : 'bg-[#717171]'}`} />
              <p className="text-[15px] text-[#222222]">
                {spamFilter ? 'Active' : 'Bypassed'}
              </p>
            </div>
            <p className="text-[13px] text-[#717171] mt-0.5">
              Local edge Rspamd heuristic filtering with zero content leakage
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => {
                const next = !spamFilter;
                setSpamFilter(next);
                updatePreference({ spam_filter: next });
              }}
              className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
            >
              {spamFilter ? 'Disable' : 'Enable'}
            </button>
          </div>
        </div>

        {/* ROW 6: Primary Routing Node */}
        <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
          <div className="flex-1 pr-4">
            <span className="font-semibold text-[16px] text-[#222222] block">
              Primary Edge Region
            </span>
            {editingRow === 'region' ? (
              <div className="mt-3 max-w-sm space-y-3">
                <select
                  value={activeRouterNode}
                  onChange={(e) => setActiveRouterNode(e.target.value as any)}
                  className="w-full border border-[#B0B0B0] rounded-lg px-3.5 py-2.5 text-[15px] text-[#222222] bg-white focus:outline-none focus:border-black"
                >
                  <option value="us-east-1">us-east-1 (North America Edge)</option>
                  <option value="eu-west-1">eu-west-1 (European Union Edge)</option>
                </select>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      updatePreference({ primary_region: activeRouterNode });
                      setEditingRow(null);
                    }}
                    className="px-4 py-2 bg-black text-white text-[13px] font-semibold rounded-lg hover:bg-[#222222]"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingRow(null)}
                    className="text-[13px] font-medium text-[#222222] underline"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-[15px] text-[#222222] mt-1">
                  {activeRouterNode === 'us-east-1' ? 'North America (us-east-1)' : 'European Union (eu-west-1)'}
                </p>
                <p className="text-[13px] text-[#717171] mt-0.5">
                  Cloudflare Workers Smart Placement with automatic failover
                </p>
              </>
            )}
          </div>
          <div>
            {editingRow !== 'region' && (
              <button
                type="button"
                onClick={() => setEditingRow('region')}
                className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
              >
                Edit
              </button>
            )}
          </div>
        </div>

      </div>

      {/* Information Box */}
      <div className="bg-[#F7F7F7] rounded-2xl p-6 mt-10 border border-[#EBEBEB]/60">
        <h3 className="font-bold text-[15px] text-[#222222] mb-1.5">
          Zero-Knowledge Security Architecture
        </h3>
        <p className="text-[14px] text-[#717171] leading-relaxed mb-4">
          All cryptographic operations occur entirely within your browser memory. Encryption keys and master passwords are never transmitted to StealthRelay servers, keeping your identity mathematically private.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="border border-[#EBEBEB] bg-white text-[12px] font-medium px-3 py-1 text-[#222222] rounded-full">
            Argon2id (m=64MB)
          </span>
          <span className="border border-[#EBEBEB] bg-white text-[12px] font-medium px-3 py-1 text-[#222222] rounded-full">
            AES-256-GCM
          </span>
          <span className="border border-[#EBEBEB] bg-white text-[12px] font-medium px-3 py-1 text-[#222222] rounded-full">
            HMAC-SHA256 Lookup
          </span>
        </div>
      </div>

      {/* Footer */}
      <footer className="mt-16 pt-6 border-t border-[#EBEBEB] flex flex-col sm:flex-row justify-between items-center gap-4 text-[12px] text-[#717171]">
        <div className="flex items-center gap-4">
          <span>© 2026 StealthRelay</span>
          <Link href="/privacy" className="hover:underline hover:text-[#222222]">Privacy</Link>
          <Link href="/terms" className="hover:underline hover:text-[#222222]">Terms</Link>
          <Link href="/security" className="hover:underline hover:text-[#222222]">Security</Link>
        </div>
        <div className="text-[12px] text-[#717171]">
          Airbnb-style Account Settings • Full-width PC version
        </div>
      </footer>

    </div>
  );
}
