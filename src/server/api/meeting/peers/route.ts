import { NextRequest, NextResponse } from 'next/server';


interface RoomPeer {
  id: string;
  name: string;
  role: string;
  joinedTime: string;
  isMuted: boolean;
  isVideoOff: boolean;
  avatarText?: string;
  isHandRaised?: boolean;
  lastSeen: number;
}

interface RoomKnock {
  id: string;
  name: string;
  email?: string;
  time: string;
  lastSeen: number;
}

interface RoomSecurity {
  requirePassword: boolean;
  passwordHash: string;
}

async function hashPassword(raw: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Persist global in-memory state across Next.js dev HMR & route bundles
const globalForMeetingPeers = globalThis as unknown as {
  __stealthMeetingPeersState?: {
    peers: Map<string, Map<string, RoomPeer>>;
    knocks: Map<string, Map<string, RoomKnock>>;
    decisions: Map<string, Map<string, 'admitted' | 'denied'>>;
    security: Map<string, RoomSecurity>;
  };
};

const peersState =
  globalForMeetingPeers.__stealthMeetingPeersState ??
  (globalForMeetingPeers.__stealthMeetingPeersState = {
    peers: new Map(),
    knocks: new Map(),
    decisions: new Map(),
    security: new Map(),
  });

const roomPeersDirectory = peersState.peers;
const roomKnocksDirectory = peersState.knocks;
const roomDecisionsDirectory = peersState.decisions;
const roomSecurityDirectory = peersState.security;

function getRoomSecurityFlag(roomSlug: string): boolean {
  const sec = roomSecurityDirectory.get(roomSlug.toLowerCase().trim());
  return Boolean(sec?.requirePassword && sec?.passwordHash);
}

function getRoomMap(roomSlug: string): Map<string, RoomPeer> {
  const cleanSlug = roomSlug.toLowerCase().trim();
  if (!roomPeersDirectory.has(cleanSlug)) {
    roomPeersDirectory.set(cleanSlug, new Map());
  }
  return roomPeersDirectory.get(cleanSlug)!;
}

function getKnocksMap(roomSlug: string): Map<string, RoomKnock> {
  const cleanSlug = roomSlug.toLowerCase().trim();
  if (!roomKnocksDirectory.has(cleanSlug)) {
    roomKnocksDirectory.set(cleanSlug, new Map());
  }
  return roomKnocksDirectory.get(cleanSlug)!;
}

function getDecisionsMap(roomSlug: string): Map<string, 'admitted' | 'denied'> {
  const cleanSlug = roomSlug.toLowerCase().trim();
  if (!roomDecisionsDirectory.has(cleanSlug)) {
    roomDecisionsDirectory.set(cleanSlug, new Map());
  }
  return roomDecisionsDirectory.get(cleanSlug)!;
}

function pruneAndListKnocks(roomSlug: string): RoomKnock[] {
  const knocksMap = getKnocksMap(roomSlug);
  const now = Date.now();
  for (const [id, k] of knocksMap.entries()) {
    if (now - k.lastSeen > 300000) {
      knocksMap.delete(id);
    }
  }
  return Array.from(knocksMap.values());
}

function pruneAndListPeers(roomSlug: string): RoomPeer[] {
  const roomMap = getRoomMap(roomSlug);
  const now = Date.now();
  for (const [id, peer] of roomMap.entries()) {
    // 15 seconds timeout
    if (now - peer.lastSeen > 15000) {
      roomMap.delete(id);
    }
  }
  return Array.from(roomMap.values());
}

// GET /api/meeting/peers?roomSlug=...
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const roomSlug = searchParams.get('roomSlug');

    if (!roomSlug) {
      return NextResponse.json({ error: 'roomSlug is required' }, { status: 400 });
    }

    const peers = pruneAndListPeers(roomSlug);
    const pendingKnocks = pruneAndListKnocks(roomSlug);
    const decisions = Object.fromEntries(getDecisionsMap(roomSlug).entries());
    const requirePassword = getRoomSecurityFlag(roomSlug);
    return NextResponse.json({ success: true, roomSlug, peers, pendingKnocks, decisions, requirePassword });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to list peers' }, { status: 500 });
  }
}

// POST /api/meeting/peers
// Heartbeat, join, update, knock, admit/deny, or security config
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { roomSlug, peer, knock, action = 'heartbeat', requirePassword, password } = body;

    if (!roomSlug) {
      return NextResponse.json({ error: 'roomSlug is required' }, { status: 400 });
    }

    const cleanSlug = roomSlug.toLowerCase().trim();
    const roomMap = getRoomMap(cleanSlug);
    const knocksMap = getKnocksMap(cleanSlug);
    const decisionsMap = getDecisionsMap(cleanSlug);

    if (action === 'set_security') {
      if (requirePassword) {
        const cleanPass = String(password || '').trim();
        if (!cleanPass) {
          return NextResponse.json({ error: 'Meeting password cannot be empty.' }, { status: 400 });
        }
        roomSecurityDirectory.set(cleanSlug, {
          requirePassword: true,
          passwordHash: await hashPassword(cleanPass),
        });
      } else {
        roomSecurityDirectory.delete(cleanSlug);
      }
      return NextResponse.json({
        success: true,
        ok: true,
        roomSlug: cleanSlug,
        requirePassword: getRoomSecurityFlag(cleanSlug),
      });
    } else if (action === 'knock' && knock?.id) {
      const sec = roomSecurityDirectory.get(cleanSlug);
      if (sec?.requirePassword && sec?.passwordHash) {
        const supplied = String(knock.password || '').trim();
        if (!supplied || (await hashPassword(supplied)) !== sec.passwordHash) {
          return NextResponse.json(
            { error: 'Incorrect meeting password.', requirePassword: true },
            { status: 403 }
          );
        }
      }
      decisionsMap.delete(knock.id);
      knocksMap.set(knock.id, {
        id: String(knock.id),
        name: String(knock.name || 'Guest Participant'),
        email: knock.email ? String(knock.email) : undefined,
        time: 'Just now',
        lastSeen: Date.now(),
      });
    } else if ((action === 'admit' || action === 'deny') && knock?.id) {
      knocksMap.delete(knock.id);
      decisionsMap.set(knock.id, action === 'admit' ? 'admitted' : 'denied');
    } else if (peer?.id) {
      if (action === 'leave') {
        roomMap.delete(peer.id);
      } else {
        roomMap.set(peer.id, {
          id: peer.id,
          name: peer.name || 'Attendee',
          role: peer.role || 'Member',
          joinedTime: peer.joinedTime || 'Just now',
          isMuted: Boolean(peer.isMuted),
          isVideoOff: Boolean(peer.isVideoOff),
          avatarText: peer.avatarText || (peer.name ? peer.name.substring(0, 2).toUpperCase() : 'ME'),
          isHandRaised: Boolean(peer.isHandRaised),
          lastSeen: Date.now()
        });
      }
    } else {
      return NextResponse.json({ error: 'peer.id or knock.id is required' }, { status: 400 });
    }

    const peers = pruneAndListPeers(cleanSlug);
    const pendingKnocks = pruneAndListKnocks(cleanSlug);
    const decisions = Object.fromEntries(decisionsMap.entries());
    const roomRequiresPassword = getRoomSecurityFlag(cleanSlug);
    return NextResponse.json({
      success: true,
      roomSlug: cleanSlug,
      peers,
      pendingKnocks,
      decisions,
      requirePassword: roomRequiresPassword,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to sync peer' }, { status: 500 });
  }
}
