import { NextRequest, NextResponse } from 'next/server';
import { getRequestContext } from '@/lib/db';


// GET /api/notes/share/[id]: Retrieve ephemeral encrypted note payload
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: shareId } = await context.params;
    if (!shareId) {
      return NextResponse.json({ error: 'Missing share identifier' }, { status: 400 });
    }

    const ctx = getRequestContext();
    const kv = ctx.env?.STEALTH_KV;

    if (!kv) {
      return NextResponse.json(
        { error: 'Cloudflare KV storage is temporarily unavailable' },
        { status: 503 }
      );
    }

    const kvKey = `note_share:${shareId}`;
    const rawData = await kv.get(kvKey);

    if (!rawData) {
      return NextResponse.json(
        {
          error: 'This secure note has expired or was already burned after reading.',
          burned: true
        },
        { status: 404 }
      );
    }

    const record = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;

    // Check expiration
    if (new Date(record.expiresAt).getTime() < Date.now()) {
      await kv.delete(kvKey);
      return NextResponse.json(
        { error: 'Note link has expired', burned: true },
        { status: 410 }
      );
    }

    // Increment view count
    record.viewCount = (record.viewCount || 0) + 1;
    const remainingViews = record.viewLimit - record.viewCount;

    if (remainingViews <= 0) {
      // Burn immediately
      await kv.delete(kvKey);
    } else {
      // Calculate remaining TTL
      const remainingSeconds = Math.max(
        60,
        Math.floor((new Date(record.expiresAt).getTime() - Date.now()) / 1000)
      );
      await kv.put(kvKey, JSON.stringify(record), { expirationTtl: remainingSeconds });
    }

    return NextResponse.json({
      title: record.title,
      ciphertext: record.ciphertext,
      iv: record.iv,
      salt: record.salt,
      hasPassphrase: record.hasPassphrase,
      remainingViews: Math.max(0, remainingViews),
      burnedNow: remainingViews <= 0,
      expiresAt: record.expiresAt
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to retrieve ephemeral note' },
      { status: 500 }
    );
  }
}
