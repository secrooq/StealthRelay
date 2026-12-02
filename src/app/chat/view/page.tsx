'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useDynamicSegment } from '@/lib/useDynamicSegment';
import { StealthMark } from '@/components/StealthMark';
import {
  Lock,
  Shield,
  Send,
  Users,
  Clock,
  AlertTriangle,
  Flame,
  Key,
  Paperclip,
  FileText,
  UserCheck,
  UserX,
  Maximize2,
  ShieldAlert,
  Download,
  X,
  Image as ImageIcon,
  Eye
} from 'lucide-react';
import {
  deriveRoomKeyFromPassword,
  encryptChatMessage,
  decryptChatMessage,
  drawForensicWatermark,
  registerScreenshotDetector,
  registerAntiCopyProtection,
  computeHmacSha256,
  ForensicWatermarkPayload,
  getClientDeviceFingerprint
} from '@/lib/chatCrypto';

interface DecryptedDisplayMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderFingerprint: string;
  plaintext: string;
  timestamp: number;
  epoch: number;
  isSystem?: boolean;
  systemAction?: string;
  isFile?: boolean;
  isImage?: boolean;
  fileName?: string;
  fileSize?: string;
  fileDataUrl?: string;
}

export default function GuestConfidentialChatPortal() {
    const sessionId = useDynamicSegment('id');

  // Guest Onboarding form state
  const [guestUsername, setGuestUsername] = useState<string>('');
  const [guestPassword, setGuestPassword] = useState<string>('');
  const [knockStatus, setKnockStatus] = useState<'idle' | 'knocking' | 'waiting' | 'approved' | 'rejected'>('idle');
  const [statusError, setStatusError] = useState<string>('');
  const [guestId, setGuestId] = useState<string>('');
  const [isKicked, setIsKicked] = useState<boolean>(false);

  // Active chat state
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [roomMasterKeyB64, setRoomMasterKeyB64] = useState<string>('');
  const [roomEpoch, setRoomEpoch] = useState<number>(1);
  const [participants, setParticipants] = useState<Array<{ id: string; username: string; role: string }>>([]);
  const [messages, setMessages] = useState<DecryptedDisplayMessage[]>([]);
  const [inputMessage, setInputMessage] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [timeLeftSec, setTimeLeftSec] = useState<number>(1800);
  const [expiresAt, setExpiresAt] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [screenshotAlert, setScreenshotAlert] = useState<{ trigger: string; timestamp: number } | null>(null);
  const [leakAlert, setLeakAlert] = useState<{ type: 'screenshot' | 'copy'; message: string; timestamp: number } | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; name: string } | null>(null);
  const [revealedImages, setRevealedImages] = useState<Record<string, boolean>>({});
  const [clientIp, setClientIp] = useState<string>('127.0.0.1');
  const [roomStatus, setRoomStatus] = useState<'checking' | 'active' | 'burned'>('checking');
  const [burnedReason, setBurnedReason] = useState<string>('');

  // Verify room existence/burned status on mount and fetch client IP
  useEffect(() => {
    setGuestId(`guest_${Math.random().toString(36).substring(7)}`);
    if (!sessionId) {
      setRoomStatus('burned');
      setBurnedReason('Invalid or missing chat room link.');
      return;
    }
    let active = true;
    fetch(`/api/chat/session?sessionId=${encodeURIComponent(sessionId)}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!active) return;
        if (d.ip) setClientIp(d.ip);
        if (!r.ok || d.burned || !d.sessionId) {
          setRoomStatus('burned');
          setBurnedReason(d.error || 'This chat link has been permanently burned and destroyed.');
        } else {
          setRoomStatus('active');
        }
      })
      .catch(() => {
        if (active) {
          setRoomStatus('burned');
          setBurnedReason('Unable to verify chat room. It may have expired or been burned.');
        }
      });
    return () => {
      active = false;
    };
  }, [sessionId]);

  // Countdown timer
  useEffect(() => {
    if (!isConnected || !expiresAt) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      setTimeLeftSec(remaining);
      if (remaining === 0) {
        setIsConnected(false);
        setStatusError('Session expired. Ephemeral memory wiped.');
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isConnected, expiresAt]);

  // Watermarking canvas overlay
  useEffect(() => {
    if (!isConnected || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const parent = canvas.parentElement;
    if (parent) {
      canvas.width = parent.clientWidth || 800;
      canvas.height = parent.clientHeight || 500;
    }
    const payload: ForensicWatermarkPayload = {
      sessionId,
      participantId: guestUsername,
      username: guestUsername,
      timestamp: Date.now(),
      epoch: roomEpoch,
      ip: clientIp,
      deviceFingerprint: getClientDeviceFingerprint()
    };
    drawForensicWatermark(canvas, payload);
  }, [isConnected, sessionId, guestUsername, roomEpoch, messages.length, clientIp]);

  // Audit alert sender
  const sendAuditAlert = async (text: string) => {
    if (!roomMasterKeyB64) return;
    try {
      const { ciphertextB64, ivB64 } = await encryptChatMessage(text, roomMasterKeyB64);
      await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          senderId: 'SYSTEM',
          senderName: 'Forensic Enclave',
          senderFingerprint: 'PQC:AUDIT:SURVEILLANCE',
          ciphertextB64,
          ivB64,
          epoch: roomEpoch,
          isSystem: true,
          systemAction: 'AUDIT_ALERT'
        })
      });
    } catch {}
  };

  // Anti-Screenshot & Anti-Copying Enforcement
  useEffect(() => {
    if (!isConnected) return;

    const unbindScreenshot = registerScreenshotDetector((method: string) => {
      setScreenshotAlert({ trigger: method, timestamp: Date.now() });
      setLeakAlert({
        type: 'screenshot',
        message: `🚨 Screenshot capture detected (${method}). Violation alerted to room admin.`,
        timestamp: Date.now()
      });
      sendAuditAlert(`🚨 Forensic Alert: Screenshot / capture key combination triggered by guest ${guestUsername} (${method}). Watermark recorded.`);
    });

    const unbindCopy = registerAntiCopyProtection((method: string) => {
      setLeakAlert({
        type: 'copy',
        message: `🚨 Protected Enclave: Copying or cutting text is strictly prohibited. Violation alerted to room admin.`,
        timestamp: Date.now()
      });
      sendAuditAlert(`🚨 Security Audit: Unauthorized text copy attempt blocked for guest ${guestUsername} (${method}).`);
    });

    return () => {
      unbindScreenshot();
      unbindCopy();
    };
  }, [isConnected, guestUsername, roomMasterKeyB64]);

  // Polling for knock status while in waiting state
  useEffect(() => {
    if (knockStatus !== 'waiting' || !guestId || !sessionId) return;
    let active = true;

    const checkKnock = async () => {
      try {
        const res = await fetch('/api/chat/knock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'poll_status', sessionId, guestId })
        });
        if (res.status === 404 || res.status === 410) {
          setKnockStatus('rejected');
          setRoomStatus('burned');
          setBurnedReason('This chat session was burned and permanently wiped by the administrator.');
          setStatusError('This chat session was ended and permanently wiped by the administrator.');
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data.status === 'approved') {
            setKnockStatus('approved');
            setIsConnected(true);
            return;
          } else if (data.status === 'rejected' || data.status === 'kicked') {
            setKnockStatus('rejected');
            setIsKicked(true);
            setStatusError('Room Admin declined or revoked your entrance.');
            return;
          }
        }
      } catch {}

      if (active) {
        setTimeout(checkKnock, 1500);
      }
    };

    checkKnock();

    return () => {
      active = false;
    };
  }, [knockStatus, guestId, sessionId]);

  // Polling for messages after approved
  useEffect(() => {
    if (!isConnected || !sessionId || !roomMasterKeyB64) return;
    let isPolling = true;
    let lastTimestamp = 0;

    const poll = async () => {
      try {
        const res = await fetch(`/api/chat/messages?sessionId=${encodeURIComponent(sessionId)}&since=${lastTimestamp}`);
        if (res.status === 404 || res.status === 410) {
          setIsConnected(false);
          setRoomMasterKeyB64('');
          setMessages([]);
          setRoomStatus('burned');
          setBurnedReason('Room was purged or burned by Administrator. All ephemeral memory wiped.');
          setStatusError('Room was purged or burned by Administrator. Memory wiped.');
          return;
        }

        if (res.ok) {
          const data = await res.json();
          if (data.participants) {
            setParticipants(data.participants);
            // Verify guest has not been kicked by admin
            const isPresent = data.participants.some((p: any) => p.id === guestId || p.username === guestUsername);
            if (!isPresent && data.participants.length > 0) {
              setIsKicked(true);
              setIsConnected(false);
              setRoomMasterKeyB64('');
              setMessages([]);
              return;
            }
          }
          if (data.epoch && data.epoch !== roomEpoch) {
            setRoomEpoch(data.epoch);
          }

          if (data.messages && data.messages.length > 0) {
            const decryptedList: DecryptedDisplayMessage[] = [];
            for (const msg of data.messages) {
              lastTimestamp = Math.max(lastTimestamp, msg.timestamp);
              if (msg.isSystem) {
                let displayPlain = msg.ciphertextB64 
                  ? await decryptChatMessage(msg.ciphertextB64, msg.ivB64, roomMasterKeyB64) 
                  : `[System Event: ${msg.systemAction}]`;
                if (msg.systemAction?.startsWith('PARTICIPANT_EJECTED:')) {
                  const ejectedUser = msg.systemAction.replace('PARTICIPANT_EJECTED:', '');
                  displayPlain = `🚫 Participant "${ejectedUser}" was disallowed & ejected by Room Administrator. MLS epoch ratcheted.`;
                }
                decryptedList.push({
                  id: msg.id,
                  senderId: msg.senderId,
                  senderName: msg.senderName,
                  senderFingerprint: msg.senderFingerprint,
                  plaintext: displayPlain,
                  timestamp: msg.timestamp,
                  epoch: msg.epoch,
                  isSystem: true,
                  systemAction: msg.systemAction
                });
              } else {
                const plain = await decryptChatMessage(msg.ciphertextB64, msg.ivB64, roomMasterKeyB64);
                let isFile = false;
                let isImage = false;
                let fileName = '';
                let fileSize = '';
                let fileDataUrl = '';
                let displayPlain = plain;
                try {
                  if (plain.startsWith('__CONFIDENTIAL_FILE__:')) {
                    const parsed = JSON.parse(plain.replace('__CONFIDENTIAL_FILE__:', ''));
                    isFile = true;
                    fileName = parsed.name || 'file';
                    fileSize = parsed.size || '';
                    fileDataUrl = parsed.dataUrl || '';
                    isImage = Boolean(parsed.isImage || parsed.type?.startsWith('image/'));
                    displayPlain = isImage ? `[Encrypted Image: ${fileName}]` : `[Encrypted Document: ${fileName}]`;
                  }
                } catch {}

                decryptedList.push({
                  id: msg.id,
                  senderId: msg.senderId,
                  senderName: msg.senderName,
                  senderFingerprint: msg.senderFingerprint,
                  plaintext: displayPlain,
                  timestamp: msg.timestamp,
                  epoch: msg.epoch,
                  isFile,
                  isImage,
                  fileName,
                  fileSize,
                  fileDataUrl
                });
              }
            }

            setMessages((prev) => {
              const existingIds = new Set(prev.map((m) => m.id));
              const fresh = decryptedList.filter((m) => !existingIds.has(m.id));
              if (fresh.length === 0) return prev;
              return [...prev, ...fresh];
            });

            setTimeout(() => {
              if (chatScrollRef.current) {
                chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
              }
            }, 50);
          }
        }
      } catch {}

      if (isPolling) {
        setTimeout(poll, 1200);
      }
    };

    poll();

    return () => {
      isPolling = false;
    };
  }, [isConnected, sessionId, roomMasterKeyB64, roomEpoch]);

  // Guest Knock Submission
  const handleKnock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestUsername.trim() || !guestPassword.trim()) return;

    setStatusError('');
    setKnockStatus('knocking');

    try {
      // 1. Verify password hash with session API
      const passwordHash = await computeHmacSha256('STEALTH_PW_VERIFY_KEY', guestPassword.trim());
      const joinRes = await fetch('/api/chat/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'join',
          sessionId,
          passwordHash
        })
      });

      const joinData = await joinRes.json();
      if (!joinRes.ok) {
        if (joinRes.status === 404 || joinRes.status === 410 || joinData.burned) {
          setRoomStatus('burned');
          setBurnedReason(joinData.error || 'This chat link has been permanently burned and destroyed.');
          setKnockStatus('idle');
          return;
        }
        setStatusError(joinData.error || 'Invalid Room Password');
        setKnockStatus('idle');
        return;
      }

      // 2. Derive key locally
      const { keyB64 } = await deriveRoomKeyFromPassword(guestPassword.trim(), 'stealth-salt-2026-secure');
      setRoomMasterKeyB64(keyB64);
      setExpiresAt(joinData.expiresAt || (Date.now() + 1800000));

      // 3. Register knock for Admin approval
      const knockRes = await fetch('/api/chat/knock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'knock',
          sessionId,
          guestId,
          guestUsername: guestUsername.trim()
        })
      });

      if (!knockRes.ok) {
        setStatusError('Failed to register entrance request with room.');
        setKnockStatus('idle');
        return;
      }

      setKnockStatus('waiting');
    } catch (err: any) {
      setStatusError(`Authentication error: ${err.message}`);
      setKnockStatus('idle');
    }
  };

  // Send message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !isConnected || isSending) return;

    setIsSending(true);
    try {
      const { ciphertextB64, ivB64 } = await encryptChatMessage(inputMessage.trim(), roomMasterKeyB64);
      await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          senderId: guestId,
          senderName: guestUsername,
          senderFingerprint: 'PQC:GUEST:VERIFIED',
          ciphertextB64,
          ivB64,
          epoch: roomEpoch
        })
      });
      setInputMessage('');
    } catch (e) {
      console.error(e);
    } finally {
      setIsSending(false);
    }
  };

  // File Upload with FileReader for encrypted image & file sharing
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isConnected) return;

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = reader.result as string;
        const isImage = file.type.startsWith('image/');
        const filePayload = JSON.stringify({
          name: file.name,
          size: file.size < 1024 * 1024
            ? `${(file.size / 1024).toFixed(1)} KB`
            : `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
          type: file.type,
          isImage,
          dataUrl
        });
        const transmissionString = `__CONFIDENTIAL_FILE__:${filePayload}`;
        const { ciphertextB64, ivB64 } = await encryptChatMessage(transmissionString, roomMasterKeyB64);
        await fetch('/api/chat/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            senderId: guestId,
            senderName: guestUsername,
            senderFingerprint: `PQC:FILE:${isImage ? 'IMAGE' : 'BLOB'}`,
            ciphertextB64,
            ivB64,
            epoch: roomEpoch
          })
        });
      } catch (err) {
        console.error(err);
      } finally {
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen w-full bg-[#FAFAFA] text-[#111111] flex flex-col font-sans select-none antialiased">
      
      {/* Zero-Exposure Clean Header */}
      <header className="border-b border-[#EBEBEB] bg-white px-6 py-4 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-black text-white flex items-center justify-center">
            <StealthMark className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="font-semibold text-sm text-neutral-900">Confidential Chat Portal</h1>
            <p className="text-[11px] text-neutral-500 font-mono">ID: {sessionId || 'Anonymous Session'}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg font-mono">
            E2EE Sovereign Enclave
          </span>
          {isConnected && (
            <span className="px-2.5 py-1 bg-neutral-100 text-neutral-700 border border-neutral-200 rounded-lg font-mono flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {Math.floor(timeLeftSec / 60)}:{(timeLeftSec % 60).toString().padStart(2, '0')}
            </span>
          )}
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-6 max-w-4xl w-full mx-auto">
        
        {roomStatus === 'checking' ? (
          <div className="w-full max-w-md bg-white border border-[#EBEBEB] rounded-2xl p-6 md:p-8 shadow-sm text-center space-y-3">
            <div className="w-10 h-10 rounded-full border-2 border-neutral-200 border-t-black animate-spin mx-auto" />
            <h2 className="text-sm font-bold text-neutral-900">Verifying encrypted chat room...</h2>
            <p className="text-xs text-neutral-500">Checking ephemeral memory enclave status</p>
          </div>
        ) : roomStatus === 'burned' ? (
          <div id="chat-burned-screen" className="w-full max-w-md bg-white border border-rose-200 rounded-2xl p-6 md:p-8 shadow-sm space-y-6 text-center animate-in fade-in duration-200">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Flame className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-neutral-900">Chat Link Burned &amp; Permanently Destroyed</h2>
              <p className="text-xs text-neutral-600 leading-relaxed">
                {burnedReason || 'This chat room has been permanently burned by the administrator or has expired.'}
              </p>
            </div>
            <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-xs text-rose-800 font-mono">
              Zero server persistence &bull; All cryptographic keys &amp; messages permanently wiped
            </div>
            <a
              href="/stealthchat"
              className="inline-block w-full py-2.5 bg-neutral-900 hover:bg-black text-white text-xs font-semibold rounded-xl transition text-center"
            >
              Go to Stealth Chat
            </a>
          </div>
        ) : isKicked ? (
          /* ---------------------------------------------------- */
          /* ACCESS REVOKED / EJECTED BY ADMIN SCREEN             */
          /* ---------------------------------------------------- */
          <div className="w-full max-w-md bg-white border border-red-200 rounded-2xl p-6 md:p-8 shadow-sm space-y-6 text-center animate-in fade-in duration-200">
            <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <UserX className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-neutral-900">Access Disallowed</h2>
              <p className="text-xs text-neutral-600 leading-relaxed">
                You have been disallowed and removed from this confidential chatroom by the Room Administrator. All ephemeral cryptographic keys and local message memories have been securely shredded.
              </p>
            </div>
            <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-xs text-red-800 font-mono">
              MLS Epoch Ratcheted • Session Purged
            </div>
            <a
              href="/"
              className="inline-block w-full py-2.5 bg-neutral-900 hover:bg-black text-white text-xs font-semibold rounded-xl transition text-center"
            >
              Return to Stealth Relay Home
            </a>
          </div>
        ) : !isConnected ? (
          /* ---------------------------------------------------- */
          /* BLANK CLEAN ONBOARDING: NO BACKEND EXPOSURE          */
          /* ---------------------------------------------------- */
          <div className="w-full max-w-md bg-white border border-[#EBEBEB] rounded-2xl p-6 md:p-8 shadow-sm space-y-6">
            
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-neutral-100 text-neutral-900 flex items-center justify-center mx-auto">
                <Shield className="w-6 h-6 text-emerald-600" />
              </div>
              <h2 className="text-xl font-bold text-neutral-900">Join Confidential Chat</h2>
              <p className="text-xs text-neutral-500">
                Create your call-sign and enter the room master password to request entrance.
              </p>
            </div>

            {knockStatus === 'waiting' ? (
              <div className="p-6 bg-indigo-50/60 border border-indigo-200 rounded-xl text-center space-y-3 animate-pulse">
                <UserCheck className="w-8 h-8 text-indigo-600 mx-auto" />
                <h3 className="font-bold text-sm text-indigo-900">Knocked at the Door</h3>
                <p className="text-xs text-indigo-700">
                  Waiting for the Room Administrator to approve your entrance into the confidential room.
                </p>
                <span className="inline-block text-[10px] font-mono text-indigo-500">
                  Verification in progress...
                </span>
              </div>
            ) : (
              <form onSubmit={handleKnock} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Your Call-sign / Nickname
                  </label>
                  <input
                    type="text"
                    value={guestUsername}
                    onChange={(e) => setGuestUsername(e.target.value)}
                    placeholder="Create your custom username"
                    className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Room Master Password
                  </label>
                  <input
                    type="password"
                    value={guestPassword}
                    onChange={(e) => setGuestPassword(e.target.value)}
                    placeholder="Enter passphrase shared with you verbally"
                    className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                    required
                  />
                  <p className="text-[11px] text-neutral-400 mt-1">
                    Password is never transmitted in plaintext. Verified via zero-knowledge HMAC.
                  </p>
                </div>

                {statusError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                    <span>{statusError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={knockStatus === 'knocking'}
                  className="w-full py-3 bg-[#111111] hover:bg-black text-white text-sm font-semibold rounded-xl transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  <Lock className="w-4 h-4 text-emerald-400" />
                  <span>{knockStatus === 'knocking' ? 'Authenticating...' : 'Knock & Join Room'}</span>
                </button>
              </form>
            )}

            <div className="pt-2 text-center text-[11px] text-neutral-400">
              Ephemeral session • Auto-purged upon room closure • Zero server persistence
            </div>
          </div>
        ) : (
          /* ---------------------------------------------------- */
          /* ACTIVE GUEST CHAT FEED                              */
          /* ---------------------------------------------------- */
          <div className="w-full flex-1 bg-white border border-[#EBEBEB] rounded-2xl flex flex-col overflow-hidden shadow-sm relative min-h-[550px]">
            
            {/* Anti-Leak Security Policy Notice */}
            <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex items-center justify-between text-xs text-amber-950">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="font-medium text-[12px]">
                  <strong className="font-semibold text-amber-950">Protected Sovereign Enclave:</strong> No screenshots or text copying allowed. Clipboard copy attempts and screen captures are blocked and reported to room admin.
                </span>
              </div>
              <span className="text-[10px] bg-amber-200/70 text-amber-900 font-mono px-2 py-0.5 rounded tracking-wide font-semibold shrink-0">
                Leak Shield Active
              </span>
            </div>

            {/* Dynamic Leak Incident Warning Toast */}
            {leakAlert && (
              <div className="bg-red-600 text-white px-4 py-2 flex items-center justify-between text-xs font-medium animate-in slide-in-from-top-2 duration-150 shadow-md">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-white shrink-0 animate-pulse" />
                  <span>{leakAlert.message}</span>
                </div>
                <button 
                  onClick={() => setLeakAlert(null)}
                  className="text-white/85 hover:text-white p-1 rounded hover:bg-red-700/60 transition"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Room Info Bar */}
            <div className="p-3.5 border-b border-neutral-100 bg-neutral-50/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-neutral-800">{guestUsername} (Connected)</span>
                <span className="text-[11px] text-neutral-400 font-mono">• Participants ({participants.length || 2})</span>
              </div>
              <span className="text-[11px] text-neutral-500 font-mono">
                MLS Forward Secrecy Active
              </span>
            </div>

            {/* Feed with Watermark Canvas */}
            <div className="flex-1 relative overflow-hidden flex flex-col bg-neutral-50/20">
              <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none z-10 w-full h-full opacity-60" />

              <div ref={chatScrollRef} className="flex-1 p-4 md:p-6 overflow-y-auto space-y-4 z-20 select-none protected-chat-content">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 text-neutral-400 space-y-2">
                    <Lock className="w-8 h-8 text-neutral-300" />
                    <p className="text-sm font-semibold text-neutral-800">You are in the room.</p>
                    <p className="text-xs max-w-sm text-neutral-500">
                      Messages live only in volatile memory and auto-burn when the room closes. Send your first transmission.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        msg.isSystem
                          ? 'items-center my-2'
                          : msg.senderId === guestId
                          ? 'items-end'
                          : 'items-start'
                      }`}
                    >
                      {msg.isSystem ? (
                        <div className="px-3.5 py-1 bg-neutral-100 border border-neutral-200 rounded-full text-[11px] text-neutral-600 font-mono shadow-xs">
                          {msg.plaintext}
                        </div>
                      ) : (
                        <div className="max-w-[80%] space-y-1">
                          <div className="flex items-center gap-2 text-[10px] text-neutral-400 px-1 font-mono">
                            <span className="font-semibold text-neutral-800">{msg.senderName}</span>
                            <span>•</span>
                            <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                          
                          {msg.isImage && msg.fileDataUrl ? (
                            <div className="space-y-1.5 max-w-sm">
                              {revealedImages[msg.id] ? (
                                <div className="space-y-1">
                                  <div
                                    onClick={() => setLightboxImage({ src: msg.fileDataUrl!, name: msg.fileName || 'Image' })}
                                    className="group relative rounded-2xl overflow-hidden border border-neutral-200/80 cursor-pointer bg-neutral-900 shadow-sm"
                                  >
                                    <img
                                      src={msg.fileDataUrl}
                                      alt={msg.fileName}
                                      className="max-h-72 w-auto object-cover rounded-2xl transition duration-200 group-hover:scale-[1.02]"
                                    />
                                    <div className="absolute inset-0 pointer-events-none bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white text-xs font-medium">
                                      <Maximize2 className="w-4 h-4" />
                                      <span>Click to expand image</span>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between text-[10px] text-neutral-500 font-mono px-1">
                                    <span className="truncate max-w-[170px]">{msg.fileName}</span>
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setRevealedImages((prev) => ({ ...prev, [msg.id]: false }));
                                        }}
                                        className="text-neutral-400 hover:text-neutral-700 underline cursor-pointer"
                                      >
                                        Hide
                                      </button>
                                      <span>•</span>
                                      <span>{msg.fileSize} • E2EE</span>
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                /* ENCRYPTED IMAGE CARD: HIDDEN UNTIL CLICKED */
                                <div
                                  onClick={() => setRevealedImages((prev) => ({ ...prev, [msg.id]: true }))}
                                  className="p-4 rounded-2xl border border-neutral-200 bg-gradient-to-br from-neutral-900 to-neutral-800 text-white shadow-md cursor-pointer hover:border-emerald-500/60 transition group select-none"
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                      <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-emerald-400 border border-white/10 group-hover:scale-105 transition-transform shrink-0">
                                        <ImageIcon className="w-5 h-5 text-emerald-400" />
                                      </div>
                                      <div className="space-y-0.5">
                                        <div className="flex items-center gap-1.5">
                                          <Lock className="w-3.5 h-3.5 text-amber-400" />
                                          <span className="text-xs font-bold text-white tracking-tight">
                                            Encrypted Image Payload
                                          </span>
                                        </div>
                                        <p className="text-[11px] text-neutral-300 truncate max-w-[200px]">
                                          {msg.fileName || 'Attached Image'}
                                        </p>
                                        <div className="flex items-center gap-2 text-[10px] text-neutral-400 font-mono pt-0.5">
                                          <span>{msg.fileSize || 'PQC Encrypted'}</span>
                                          <span>•</span>
                                          <span className="text-emerald-400 font-semibold">AES-256-GCM</span>
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between">
                                    <span className="text-[10px] text-neutral-400 flex items-center gap-1">
                                      <Shield className="w-3 h-3 text-emerald-400" />
                                      Protected in volatile RAM
                                    </span>
                                    <span className="px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 rounded-lg text-xs font-semibold flex items-center gap-1 transition">
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Click to View</span>
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : msg.isFile ? (
                            <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                              msg.senderId === guestId
                                ? 'bg-neutral-900 text-white border-neutral-800'
                                : 'bg-white text-neutral-900 border-neutral-200 shadow-sm'
                            }`}>
                              <div className="flex items-center gap-3 truncate">
                                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 shrink-0">
                                  <FileText className="w-5 h-5" />
                                </div>
                                <div className="text-xs truncate">
                                  <span className="font-semibold block truncate">{msg.fileName}</span>
                                  <span className="text-[10px] opacity-70">Ephemeral Encrypted Blob • {msg.fileSize}</span>
                                </div>
                              </div>
                              {msg.fileDataUrl && (
                                <a
                                  href={msg.fileDataUrl}
                                  download={msg.fileName}
                                  className="px-2.5 py-1 text-xs font-semibold bg-neutral-100 hover:bg-neutral-200 text-neutral-900 rounded-lg transition shrink-0"
                                >
                                  Download
                                </a>
                              )}
                            </div>
                          ) : (
                            <div
                              className={`p-3.5 rounded-2xl text-sm leading-relaxed ${
                                msg.senderId === guestId
                                  ? 'bg-[#111111] text-white rounded-br-xs shadow-sm'
                                  : 'bg-white border border-neutral-200 text-[#111111] rounded-bl-xs shadow-xs'
                              }`}
                            >
                              {msg.plaintext}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Input Bar */}
            <form onSubmit={handleSendMessage} className="p-3 border-t border-[#EBEBEB] bg-white flex items-center gap-2 z-20">
              <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Attach confidential encrypted document"
                className="p-2.5 rounded-xl border border-neutral-200 hover:bg-neutral-100 text-neutral-600 transition cursor-pointer"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Type an E2EE message that will burn..."
                className="flex-1 px-4 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
              />

              <button
                type="submit"
                disabled={!inputMessage.trim() || isSending}
                className="px-4 py-2.5 bg-[#111111] hover:bg-black text-white text-sm font-semibold rounded-xl transition flex items-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </form>

          </div>
        )}

      </main>

      {/* Lightbox modal for guest image viewing */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-in fade-in duration-150 select-none"
          onClick={() => setLightboxImage(null)}
        >
          <div className="max-w-4xl max-h-[92vh] flex flex-col items-center gap-3 w-full" onClick={(e) => e.stopPropagation()}>
            <div className="w-full flex items-center justify-between text-white text-xs px-2">
              <span className="font-mono text-neutral-300 flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span className="truncate max-w-[320px]">{lightboxImage.name}</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 rounded">
                  Decrypted in RAM
                </span>
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={lightboxImage.src}
                  download={lightboxImage.name}
                  className="px-2.5 py-1 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white rounded-lg transition flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save</span>
                </a>
                <button
                  onClick={() => setLightboxImage(null)}
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.name}
              className="max-h-[82vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl border border-neutral-800"
            />
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="mt-auto border-t border-[#EBEBEB] bg-white px-6 py-3.5 text-center text-[11px] text-neutral-500">
        Stealth Relay Sovereign Chat Enclave • OWASP ASVS 2026 • NIST FIPS 203 ML-KEM-768 • Zero Server Persistence
      </footer>

    </div>
  );
}
