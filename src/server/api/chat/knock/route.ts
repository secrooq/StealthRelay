import { NextRequest, NextResponse } from 'next/server';
import { EphemeralChatDO } from '@/lib/ephemeralChatDO';


// POST /api/chat/knock
// Guest knocks to request entry or Admin approves/rejects knock
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, sessionId, guestId, guestUsername, approved } = body;

    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
    }

    const room = EphemeralChatDO.getRoom(sessionId);
    if (!room) {
      return NextResponse.json({ error: 'Room expired or burned' }, { status: 404 });
    }

    if (!(room as any).pendingKnocks) {
      (room as any).pendingKnocks = new Map<string, { guestId: string; guestUsername: string; status: 'pending' | 'approved' | 'rejected'; timestamp: number }>();
    }
    const knocks: Map<string, any> = (room as any).pendingKnocks;

    if (action === 'knock') {
      if (!guestId || !guestUsername) {
        return NextResponse.json({ error: 'guestId and guestUsername required' }, { status: 400 });
      }

      knocks.set(guestId, {
        guestId,
        guestUsername,
        status: 'pending',
        timestamp: Date.now()
      });

      return NextResponse.json({
        success: true,
        status: 'pending',
        message: 'Knock registered. Waiting for room admin approval.'
      });
    }

    if (action === 'poll_status') {
      if (!guestId) {
        return NextResponse.json({ error: 'guestId required' }, { status: 400 });
      }
      const entry = knocks.get(guestId);
      if (!entry) {
        return NextResponse.json({ status: 'none' });
      }
      return NextResponse.json({
        success: true,
        status: entry.status
      });
    }

    if (action === 'decide') {
      if (!guestId) {
        return NextResponse.json({ error: 'guestId required' }, { status: 400 });
      }
      const entry = knocks.get(guestId);
      if (entry) {
        entry.status = approved ? 'approved' : 'rejected';
        knocks.set(guestId, entry);

        if (approved) {
          room.participants.set(guestId, {
            id: guestId,
            username: entry.guestUsername,
            joinedAt: Date.now(),
            role: 'member'
          });
        }
      }
      return NextResponse.json({ success: true, guestId, approved });
    }

    if (action === 'kick') {
      if (!guestId) {
        return NextResponse.json({ error: 'guestId required' }, { status: 400 });
      }
      const existing = room.participants.get(guestId);
      const participantName = existing ? existing.username : guestId;

      // Remove from room participants
      room.participants.delete(guestId);

      // Update knock status to 'kicked'
      knocks.set(guestId, {
        guestId,
        guestUsername: participantName,
        status: 'kicked',
        timestamp: Date.now()
      });

      // Ratchet epoch to immediately invalidate old session decryption keys for ejected member
      room.epoch += 1;

      // Add system message
      room.messages.push({
        id: `sys_kick_${Date.now()}`,
        sessionId,
        epoch: room.epoch,
        senderId: 'SYSTEM',
        senderName: 'SYSTEM',
        senderFingerprint: 'MLS:RATCHET:EJECT',
        ciphertextB64: '',
        ivB64: '',
        timestamp: Date.now(),
        isSystem: true,
        systemAction: `PARTICIPANT_EJECTED:${participantName}`
      });

      return NextResponse.json({
        success: true,
        guestId,
        kicked: true,
        epoch: room.epoch,
        message: `Participant ${participantName} was disallowed and removed.`
      });
    }

    if (action === 'list_pending') {
      const pending = Array.from(knocks.values()).filter((k: any) => k.status === 'pending');
      return NextResponse.json({ success: true, pending });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Knock API error' }, { status: 500 });
  }
}
