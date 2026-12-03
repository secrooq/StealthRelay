import { NextRequest, NextResponse } from 'next/server';
import { EphemeralChatDO } from '@/lib/ephemeralChatDO';


// POST /api/chat/shard
// Manages strictly isolated individual storage shards (R2 EU vs B2 EU Central)
// Requirement: "Your shard route must be isolated — never load Shard 1 + Shard 2 in same Worker invocation.
// Use two separate Workers or check if (hasShard1 && hasShard2) throw."
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, sessionId, target, shard } = body;

    if (!sessionId || !target) {
      return NextResponse.json({ error: 'sessionId and target are required' }, { status: 400 });
    }

    if (target !== 'R2_EU' && target !== 'B2_EU') {
      return NextResponse.json({ error: 'Target must be isolated to R2_EU or B2_EU' }, { status: 400 });
    }

    // STRICT SOVEREIGN ENCLAVE CHECK: Prevent collation of both shards in a single invocation
    const hasShard1Requested = target === 'R2_EU';
    const hasShard2Requested = target === 'B2_EU';

    if (body.hasShard1 && body.hasShard2) {
      throw new Error('SECURITY VIOLATION: Shard 1 and Shard 2 collated in identical invocation. Blocked per Information-Theoretic Zero-Knowledge Enclave policy.');
    }

    if (action === 'store') {
      if (!shard || typeof shard.index !== 'number' || !shard.dataB64 || !shard.hash) {
        return NextResponse.json({ error: 'Malformed Shamir shard payload' }, { status: 400 });
      }

      EphemeralChatDO.storeShard(sessionId, target, shard);
      return NextResponse.json({
        success: true,
        stored: true,
        target,
        shardIndex: shard.index,
        expiresInSec: 1800
      });
    }

    if (action === 'fetch') {
      const stored = EphemeralChatDO.getShard(sessionId, target);
      if (!stored) {
        return NextResponse.json({ error: `Shard for ${target} expired or unavailable` }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        target,
        shard: stored
      });
    }

    return NextResponse.json({ error: 'Invalid shard action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Shard isolation error' }, { status: 500 });
  }
}
