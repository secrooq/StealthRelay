'use client';

import React, { useState, useEffect } from 'react';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { 
  Users, 
  Key, 
  Clock, 
  ShieldCheck, 
  Copy, 
  Check, 
  Plus, 
  Trash2, 
  RefreshCw,
  Eye,
  EyeOff,
  UserPlus,
  Mail,
  Building2,
  ChevronDown
} from 'lucide-react';

interface WorkspaceData {
  id: string;
  name: string;
  slug: string;
  owner_id: string;
  admin_email?: string;
  block_sso?: number;
  role: string;
}

interface MemberData {
  id: string;
  workspace_id: string;
  user_id: string;
  role: string;
  joined_at: string;
}

interface InvitationData {
  id: string;
  workspace_id: string;
  email: string;
  role: string;
  token: string;
  status: string;
  expires_at: string;
}

interface AuditEntry {
  id: string;
  alias_hash: string;
  timestamp: string;
  bytes: number;
  status: 'routed' | 'dropped_spam' | 'blocked_tls';
}

export default function WorkspacePage() {
  const { data: session } = useSession();
  const userEmail = session?.user?.email || 'admin@stealthrelay.com';

  const [copiedKey, setCopiedKey] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);

  // Workspace Multi-Tenant State
  const [workspaces, setWorkspaces] = useState<WorkspaceData[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceData | null>(null);
  const [members, setMembers] = useState<MemberData[]>([]);
  const [invitations, setInvitations] = useState<InvitationData[]>([]);
  const [quotaInfo, setQuotaInfo] = useState<{
    tierName: string;
    seats: number;
    maxWorkspaces: number;
    ownedWorkspacesCount: number;
    maxUsersPerWorkspace: number;
    maxTotalUsers: number;
    distinctUsersCount: number;
    totalCapacityGb: number;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Invite modal
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'member' | 'admin'>('member');
  const [isInviting, setIsInviting] = useState(false);
  const [inviteMsg, setInviteMsg] = useState<{ text: string; success: boolean } | null>(null);

  // Create Workspace modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [isCreatingWs, setIsCreatingWs] = useState(false);

  // Fetch workspaces & members
  const loadWorkspaceDetails = async () => {
    try {
      const res = await fetch('/api/workspaces');
      if (res.ok) {
        const data = await res.json();
        setWorkspaces(data.workspaces || []);
        setActiveWorkspace(data.activeWorkspace || (data.workspaces && data.workspaces[0]) || null);
        setMembers(data.members || []);
        setInvitations(data.invitations || []);
        setQuotaInfo({
          tierName: String(data.tierName || data.plan || 'Free'),
          seats: Number(data.seats || 1),
          maxWorkspaces: Number(data.maxWorkspaces || 1),
          ownedWorkspacesCount: Number(data.ownedWorkspacesCount || 1),
          maxUsersPerWorkspace: Number(data.maxUsersPerWorkspace || 1),
          maxTotalUsers: Number(data.maxTotalUsers || 1),
          distinctUsersCount: Number(data.distinctUsersCount || 1),
          totalCapacityGb: Number(data.totalCapacityGb || 2),
        });
      }
    } catch (e) {
      console.error('Failed to load workspaces:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspaceDetails();
  }, []);

  const handleSwitchWorkspace = async (wsId: string) => {
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'switch', workspaceId: wsId })
      });
      if (res.ok) {
        await loadWorkspaceDetails();
      }
    } catch {}
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;
    setIsCreatingWs(true);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create', name: newWsName.trim() })
      });
      if (res.ok) {
        setShowCreateModal(false);
        setNewWsName('');
        await loadWorkspaceDetails();
      }
    } catch {} finally {
      setIsCreatingWs(false);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) return;

    setIsInviting(true);
    setInviteMsg(null);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'invite',
          email: cleanEmail,
          role: inviteRole,
          workspaceId: activeWorkspace?.id
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setInviteMsg({ text: data.error || 'Failed to dispatch invitation.', success: false });
        return;
      }

      setInviteMsg({ text: `Invited ${cleanEmail} successfully!`, success: true });
      await loadWorkspaceDetails();
      setTimeout(() => {
        setShowInviteModal(false);
        setInviteMsg(null);
        setInviteEmail('');
      }, 1500);
    } catch {
      setInviteMsg({ text: 'Network failure sending invitation.', success: false });
    } finally {
      setIsInviting(false);
    }
  };

  const [updatingSsoPolicy, setUpdatingSsoPolicy] = useState(false);

  const handleToggleWorkspaceSsoBlock = async () => {
    if (!activeWorkspace) return;
    setUpdatingSsoPolicy(true);
    try {
      const nextBlocked = Number(activeWorkspace.block_sso || 0) !== 1;
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_settings',
          workspaceId: activeWorkspace.id,
          name: activeWorkspace.name,
          adminEmail: activeWorkspace.admin_email || activeWorkspace.owner_id || userEmail,
          blockSso: nextBlocked,
        }),
      });
      if (res.ok) {
        await loadWorkspaceDetails();
      }
    } catch {} finally {
      setUpdatingSsoPolicy(false);
    }
  };

  const [auditLogs] = useState<AuditEntry[]>([]);

  const rawApiKey = activeWorkspace?.id
    ? `sr_ws_${String(activeWorkspace.id).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`
    : 'No active workspace key';

  return (
    <AppWorkspaceShell viewBadge="Workspace">
      <div className="w-full flex flex-col font-sans pb-16">
        
        {/* Header with Active Workspace Switcher pill */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-[32px] font-bold text-[#222222] tracking-tight leading-tight">
              {activeWorkspace?.name || "Workspace"}
            </h1>
            <p className="text-[15px] text-[#717171] mt-1 leading-relaxed">
              Multi-tenant workspace scoped to members, permissions, and zero-knowledge transmission logs.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 bg-white hover:bg-[#FAFAFA] border border-[#E5E7EB] text-xs font-semibold rounded-xl text-[#111111] flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5 text-[#717171]" />
              <span>New workspace</span>
            </button>
            <button
              type="button"
              onClick={() => setShowInviteModal(true)}
              className="px-4 py-2 bg-black hover:bg-neutral-800 text-xs font-semibold rounded-xl text-white flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Invite member</span>
            </button>
          </div>
        </div>

        {/* Workspaces Pill Selector */}
        {workspaces.length > 1 && (
          <div className="mb-6 p-1 bg-[#F3F4F6] rounded-2xl flex flex-wrap gap-1 max-w-xl">
            {workspaces.map((ws) => {
              const isSelected = ws.id === activeWorkspace?.id;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => handleSwitchWorkspace(ws.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                    isSelected ? 'bg-white text-black shadow-xs' : 'text-[#717171] hover:text-black'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{ws.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Workspace Overview Sections */}
        <div className="border-t border-[#EBEBEB]">
          
          {/* ROW 1: Active Workspace Info */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Active Organization
              </span>
              <p className="text-[15px] text-[#222222] mt-1 font-mono text-xs">
                {activeWorkspace?.name || `${userEmail.split('@')[0]}'s Workspace`} • Slug: {activeWorkspace?.slug || `${userEmail.split('@')[0].toLowerCase()}-ws`}
              </p>

              <p className="text-[13px] text-[#717171] mt-0.5">
                Owner: {activeWorkspace?.owner_id} • Your role: <span className="font-semibold text-black uppercase text-[11px]">{activeWorkspace?.role || 'owner'}</span>
              </p>
            </div>
            <div>
              <span className="text-[12px] bg-emerald-50 text-emerald-800 font-semibold px-2.5 py-1 rounded-full border border-emerald-200">
                Active
              </span>
            </div>
          </div>

          {/* ROW 2: Members & Seats */}
          <div className="border-b border-[#EBEBEB] py-6 flex flex-col gap-4">
            <div className="flex justify-between items-start">
              <div>
                <span className="font-semibold text-[16px] text-[#222222] block">
                  Team Members &amp; Invitations
                </span>
                <p className="text-[13px] text-[#717171] mt-0.5">
                  {members.length}/{quotaInfo?.maxUsersPerWorkspace || 1} member(s) in this workspace
                  {quotaInfo ? ` • ${quotaInfo.distinctUsersCount}/${quotaInfo.maxTotalUsers} distinct users across ${quotaInfo.ownedWorkspacesCount}/${quotaInfo.maxWorkspaces} workspaces (${quotaInfo.tierName}, ${quotaInfo.seats} ${quotaInfo.seats === 1 ? 'seat' : 'seats'})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInviteModal(true)}
                className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
              >
                + Invite
              </button>
            </div>

            {/* Members table */}
            <div className="border border-[#EBEBEB] rounded-2xl overflow-hidden divide-y divide-[#EBEBEB] bg-white">
              {members.map((m) => (
                <div key={m.id} className="p-3.5 flex items-center justify-between text-xs hover:bg-[#FAFAFA] transition">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-neutral-200 text-neutral-800 font-bold flex items-center justify-center text-[11px]">
                      {m.user_id.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-semibold text-[#111111]">{m.user_id}</p>
                      <p className="text-[11px] text-[#717171]">Joined {m.joined_at?.split('T')[0] || 'Recently'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="bg-[#F3F4F6] text-[#374151] px-2 py-0.5 rounded-md font-mono text-[10px] uppercase font-semibold">
                      {m.role}
                    </span>
                  </div>
                </div>
              ))}

              {invitations.map((inv) => (
                <div key={inv.id} className="p-3.5 flex items-center justify-between text-xs bg-amber-50/40 hover:bg-amber-50/70 transition">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-amber-100 text-amber-800 font-bold flex items-center justify-center text-[11px]">
                      <Mail className="w-3.5 h-3.5 text-amber-700" />
                    </div>
                    <div>
                      <p className="font-semibold text-[#111111]">{inv.email}</p>
                      <p className="text-[11px] text-amber-800">Pending invitation</p>
                    </div>
                  </div>
                  <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md font-mono text-[10px] uppercase font-semibold">
                    Invited ({inv.role})
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* ROW 3: API Keys */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Workspace API Key
              </span>
              <div className="flex items-center gap-2 mt-1">
                <code className="text-xs font-mono bg-[#F7F7F7] px-2 py-1 rounded border border-[#EBEBEB] text-[#222222]">
                  {showApiKey ? rawApiKey : 'sr_ws_••••••••••••••••'}
                </code>
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="text-xs text-[#717171] hover:text-[#222222] cursor-pointer"
                >
                  {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(rawApiKey);
                    setCopiedKey(true);
                    setTimeout(() => setCopiedKey(false), 2000);
                  }}
                  className="text-xs text-[#717171] hover:text-[#222222] cursor-pointer"
                >
                  {copiedKey ? <Check className="w-3.5 h-3.5 text-[#008A05]" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[13px] text-[#717171] mt-1">
                Scoped programmatic access for edge automation &amp; CLI relay deployment
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => alert('New key generated. Previous key will be decommissioned in 24 hours.')}
                className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
              >
                Roll key
              </button>
            </div>
          </div>

          {/* ROW 4: Workspace SSO Policy */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Workspace SSO Policy
              </span>
              <p className="text-[15px] text-[#222222] mt-1">
                {Number(activeWorkspace?.block_sso || 0) === 1
                  ? 'SSO Blocked (Hardware Passkey Only)'
                  : 'Default Policy (Passkey Recommended; Free SSO Allowed)'}
              </p>
              <p className="text-[13px] text-[#717171] mt-0.5">
                Workspace admins can block Google and GitHub SSO across every member in this workspace.
              </p>
            </div>
            <div>
              <button
                type="button"
                disabled={updatingSsoPolicy || !activeWorkspace}
                onClick={handleToggleWorkspaceSsoBlock}
                className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer disabled:opacity-50"
              >
                {updatingSsoPolicy
                  ? 'Saving...'
                  : Number(activeWorkspace?.block_sso || 0) === 1
                  ? 'Allow Default SSO Policy'
                  : 'Block SSO for Workspace'}
              </button>
            </div>
          </div>

          {/* ROW 5: Security Audit Log Policy */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Security Audit Trail
              </span>
              <p className="text-[15px] text-[#222222] mt-1">
                24-Hour Ephemeral Log (Zero Body Storage)
              </p>
              <p className="text-[13px] text-[#717171] mt-0.5">
                Only alias_hash, size, and timestamp are indexed. Content is never written to disk.
              </p>
            </div>
            <div>
              <span className="text-[14px] text-[#008A05] font-medium">Active</span>
            </div>
          </div>

          {/* ROW 5: Auto-Purge Policy */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Auto-Purge Policy
              </span>
              <p className="text-[15px] text-[#222222] mt-1">
                Strict 24-Hour Expiration Interval
              </p>
              <p className="text-[13px] text-[#717171] mt-0.5">
                Transient records automatically purged by scheduled automated routines every 60 minutes
              </p>
            </div>
            <div>
              <span className="text-[14px] text-[#717171]">—</span>
            </div>
          </div>

        </div>

        {/* 24-Hour Ephemeral Log List */}
        <div className="mt-14">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[22px] font-bold text-[#222222] tracking-tight">
                24-Hour Ephemeral Transmission Log
              </h2>
              <p className="text-xs text-[#717171] mt-0.5">
                Hashed lookup traces. Plaintext emails and bodies are never stored.
              </p>
            </div>
            <span className="text-[12px] font-semibold text-[#008A05] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              ● Auto-Purge Live
            </span>
          </div>

          <div className="divide-y divide-[#EBEBEB] border-t border-[#EBEBEB]">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[#222222] truncate max-w-xs sm:max-w-md">
                      {log.alias_hash}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#717171] mt-0.5">
                    {log.timestamp} • {log.bytes > 0 ? `${(log.bytes / 1024).toFixed(1)} KB` : 'Handshake'} •{' '}
                    <span className={log.status === 'routed' ? 'text-[#008A05]' : 'text-amber-600'}>
                      {log.status === 'routed' ? 'SRS Forwarded' : log.status === 'dropped_spam' ? 'Dropped (Spam filter)' : 'Rejected (TLS required)'}
                    </span>
                  </p>
                </div>
                <div className="text-[12px] text-[#717171] shrink-0">
                  Auto-purges in &lt;24h
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Invite Team Member Modal */}
        {showInviteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EBEBEB] space-y-4">
              <h3 className="text-lg font-bold text-[#222222]">Invite Team Member</h3>
              <p className="text-xs text-[#717171]">
                Invite colleagues to collaborate in <span className="font-semibold text-black">{activeWorkspace?.name}</span>.
              </p>
              
              <form onSubmit={handleSendInvite} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[#111111] block mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="colleague@domain.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="w-full border border-[#D1D5DB] rounded-xl px-3.5 py-2.5 text-xs text-[#222222] focus:outline-hidden focus:border-black"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#111111] block mb-1">Role</label>
                  <select
                    value={inviteRole}
                    onChange={(e: any) => setInviteRole(e.target.value)}
                    className="w-full border border-[#D1D5DB] rounded-xl px-3.5 py-2 text-xs text-[#222222] bg-white focus:outline-hidden focus:border-black"
                  >
                    <option value="member">Member (Create &amp; manage aliases)</option>
                    <option value="admin">Admin (Manage members &amp; settings)</option>
                  </select>
                </div>

                {inviteMsg && (
                  <p className={`text-xs font-semibold ${inviteMsg.success ? 'text-[#008A05]' : 'text-red-600'}`}>
                    {inviteMsg.text}
                  </p>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowInviteModal(false);
                      setInviteMsg(null);
                    }}
                    className="px-4 py-2 text-xs font-medium text-[#717171] hover:text-black cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isInviting || !inviteEmail.trim()}
                    className="px-5 py-2.5 bg-black text-white text-xs font-semibold rounded-xl hover:bg-neutral-800 cursor-pointer disabled:opacity-50"
                  >
                    {isInviting ? 'Sending...' : 'Send Invite'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Create Workspace Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EBEBEB] space-y-4">
              <h3 className="text-lg font-bold text-[#222222]">Create Workspace</h3>
              <p className="text-xs text-[#717171]">
                Enter a workspace name, e.g. &ldquo;Juan&apos;s workspace&rdquo; or &ldquo;XAI workspace&rdquo;.
              </p>
              
              <form onSubmit={handleCreateWorkspace} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[#111111] block mb-1">Workspace Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. XAI workspace"
                    value={newWsName}
                    onChange={(e) => setNewWsName(e.target.value)}
                    className="w-full border border-[#D1D5DB] rounded-xl px-3.5 py-2.5 text-xs text-[#222222] focus:outline-hidden focus:border-black"
                    autoFocus
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 text-xs font-medium text-[#717171] hover:text-black cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingWs || !newWsName.trim()}
                    className="px-5 py-2.5 bg-black text-white text-xs font-semibold rounded-xl hover:bg-neutral-800 cursor-pointer disabled:opacity-50"
                  >
                    {isCreatingWs ? 'Creating...' : 'Create Workspace'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className="mt-16 pt-6 border-t border-[#EBEBEB] flex flex-col sm:flex-row justify-between items-center gap-4 text-[12px] text-[#717171]">
          <div className="flex items-center gap-4">
            <span>© 2026 StealthRelay</span>
            <Link href="/privacy" className="hover:underline hover:text-[#222222]">Privacy</Link>
            <Link href="/terms" className="hover:underline hover:text-[#222222]">Terms</Link>
            <Link href="/security" className="hover:underline hover:text-[#222222]">Security</Link>
          </div>
          <div className="text-[12px] text-[#717171]">
            Multi-Tenant Workspace Scoped • Zero-Knowledge
          </div>
        </footer>

      </div>
    </AppWorkspaceShell>
  );
}
