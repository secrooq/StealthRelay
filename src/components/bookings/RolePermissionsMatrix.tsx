'use client';

import React, { useState } from 'react';
import { Shield, UserPlus, Check, X, Mail, Send, Sparkles, Copy } from 'lucide-react';
import { StaffRole } from '@/lib/bookingsCrypto';

interface RolePermissionsMatrixProps {
  onSendInvite: (email: string, role: StaffRole, name: string) => Promise<void>;
}

export default function RolePermissionsMatrix({ onSendInvite }: RolePermissionsMatrixProps) {
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<StaffRole>('staff');
  const [sending, setSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const permissions = [
    { name: 'View Own Appointments', admin: true, manager: true, staff: true },
    { name: 'View All Organization Appointments', admin: true, manager: true, staff: false },
    { name: 'Create & Edit Event Types', admin: true, manager: true, staff: false },
    { name: 'Modify Weekly Working Schedules', admin: true, manager: true, staff: true },
    { name: 'Set Holiday & Date Overrides', admin: true, manager: true, staff: true },
    { name: 'Configure Automated Email Rules', admin: true, manager: true, staff: false },
    { name: 'Invite & Manage Team Members', admin: true, manager: false, staff: false },
    { name: 'Export Decrypted Customer Logs', admin: true, manager: false, staff: false },
    { name: 'Zero-Knowledge Session Master Key', admin: true, manager: false, staff: false }
  ];

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setSending(true);
    try {
      await onSendInvite(inviteEmail.trim(), inviteRole, inviteName.trim());
      setSentSuccess(true);
      setTimeout(() => {
        setSentSuccess(false);
        setShowInviteModal(false);
        setInviteName('');
        setInviteEmail('');
      }, 2000);
    } catch (err) {
      alert('Failed to dispatch invitation');
    } finally {
      setSending(false);
    }
  };

  const copyFreeInviteLink = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://stealthrelay.is';
    const link = `${origin}/stealthbookings/join?team_id=default_org&free=true`;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-neutral-900 tracking-tight">Staff Roles & Access Permissions</h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-800 border border-neutral-200">
              Unlimited Free Staff Seats
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            Every staff member gets their own private calendar sync, working schedule, and public booking link at no extra charge.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={copyFreeInviteLink}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-bold rounded-xl transition border border-neutral-200 cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Link Copied' : 'Copy Free Join Link'}</span>
          </button>

          <button
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Invite Staff Member</span>
          </button>
        </div>
      </div>

      {/* Permissions Matrix Table */}
      <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-neutral-600 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3.5 px-5">Permission Capability</th>
                <th className="py-3.5 px-4 text-center">Super Admin</th>
                <th className="py-3.5 px-4 text-center">Manager</th>
                <th className="py-3.5 px-4 text-center">Staff Specialist</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {permissions.map((perm, i) => (
                <tr key={i} className="hover:bg-neutral-50/50 transition">
                  <td className="py-3 px-5 font-medium text-neutral-900">{perm.name}</td>
                  <td className="py-3 px-4 text-center">
                    {perm.admin ? (
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-neutral-100 text-neutral-900 font-bold">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full text-neutral-300">
                        <X className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {perm.manager ? (
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-neutral-100 text-neutral-900 font-bold">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full text-neutral-300">
                        <X className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {perm.staff ? (
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-neutral-100 text-neutral-900 font-bold">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full text-neutral-300">
                        <X className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-neutral-200 w-full max-w-md overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 bg-neutral-50/50">
              <h3 className="text-sm font-bold text-neutral-900">Invite Free Team Member</h3>
              <button
                onClick={() => setShowInviteModal(false)}
                className="text-xs text-neutral-400 hover:text-neutral-700"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleInviteSubmit} className="p-6 space-y-4">
              <div>
                <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Evelyn Reed"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="colleague@stealthrelay.is"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-hidden"
                />
                <span className="text-[10px] text-neutral-400 mt-1 block">
                  Invitations are sent via Cloudflare Anti-Spam Relay with zero seat licensing fees.
                </span>
              </div>

              <div>
                <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                  Assigned Role
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as StaffRole)}
                  className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-hidden"
                >
                  <option value="staff">Staff (Can take bookings & manage personal schedule)</option>
                  <option value="manager">Manager (Can manage bookings, event types & team)</option>
                  <option value="admin">Admin (Full system access & master keys)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending || sentSuccess}
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  {sending ? (
                    <span>Sending...</span>
                  ) : sentSuccess ? (
                    <span className="flex items-center gap-1 text-emerald-300">
                      <Check className="w-3.5 h-3.5" /> Sent!
                    </span>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Invitation</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
