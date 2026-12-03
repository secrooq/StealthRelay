import { NextRequest, NextResponse } from 'next/server';
import { EphemeralChatDO } from '@/lib/ephemeralChatDO';


// POST /api/chat/messages
// Send ciphertext message to in-memory EphemeralChatDO
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      sessionId,
      senderId,
      senderName,
      senderFingerprint,
      ciphertextB64,
      ivB64,
      epoch,
      isSystem,
      systemAction
    } = body;

    if (!sessionId || !senderId) {
      return NextResponse.json({ error: 'sessionId and senderId required' }, { status: 400 });
    }

    const room = EphemeralChatDO.getRoom(sessionId);
    if (!room) {
      return NextResponse.json({ error: 'Room expired or burned' }, { status: 404 });
    }

    // In-Memory message append with ZERO disk writes
    const message = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      sessionId,
      epoch: epoch || room.epoch,
      senderId,
      senderName: senderName || 'Anonymous',
      senderFingerprint: senderFingerprint || 'FIPS:203',
      ciphertextB64: ciphertextB64 || '',
      ivB64: ivB64 || '',
      timestamp: Date.now(),
      isSystem: Boolean(isSystem),
      systemAction
    };

    room.messages.push(message);

    // Limit in-memory message buffer to 1000 items
    if (room.messages.length > 1000) {
      room.messages.shift();
    }

    // Handle MLS epoch ratchet commit if system action triggers it
    if (systemAction === 'MLS_COMMIT_RATCHET') {
      room.epoch += 1;
    }

    return NextResponse.json({
      success: true,
      messageId: message.id,
      timestamp: message.timestamp,
      epoch: room.epoch
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to dispatch message' }, { status: 500 });
  }
}

// GET /api/chat/messages?sessionId=xyz&since=timestamp
// Polls messages from in-memory EphemeralChatDO
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get('sessionId');
    const since = parseInt(searchParams.get('since') || '0', 10);

    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
    }

    const room = EphemeralChatDO.getRoom(sessionId);
    if (!room) {
      return NextResponse.json({ error: 'Room expired or burned', burned: true }, { status: 404 });
    }

    const newMessages = room.messages.filter((m) => m.timestamp > since);

    return NextResponse.json({
      success: true,
      sessionId,
      epoch: room.epoch,
      mode: room.mode,
      participants: Array.from(room.participants.values()),
      messages: newMessages,
      serverTime: Date.now()
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch messages' }, { status: 500 });
  }
}
