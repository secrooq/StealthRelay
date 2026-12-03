import { NextRequest, NextResponse } from 'next/server';
import { getRequestContext } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';


// POST /api/pass/share: Store ephemeral encrypted share payload in Cloudflare KV
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      ciphertext,
      iv,
      title = 'Secure Secret',
      category = 'secret',
      expiryOption = '1h',
      viewLimit = 1,
      hasPassphrase = false,
      salt = null
    } = body;

    if (!ciphertext || !iv) {
      return NextResponse.json(
        { error: 'Missing encrypted ciphertext or IV' },
        { status: 400 }
      );
    }

    // Map TTL in seconds
    const ttlMap: Record<string, number> = {
      '10m': 600,
      '1h': 3600,
      '1d': 86400,
      '7d': 604800
    };
    const expirationTtl = ttlMap[expiryOption] || 3600;

    const shareId = uuidv4().replace(/-/g, '').substring(0, 20);
    const kvKey = `pass_share:${shareId}`;

    const payload = {
      id: shareId,
      title,
      category,
      ciphertext,
      iv,
      salt,
      hasPassphrase: !!hasPassphrase,
      viewLimit: Math.max(1, Number(viewLimit) || 1),
      viewCount: 0,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + expirationTtl * 1000).toISOString()
    };

    const ctx = getRequestContext();
    const kv = ctx.env?.STEALTH_KV;

    if (!kv) {
      return NextResponse.json(
        { error: 'Cloudflare KV storage is temporarily unavailable' },
        { status: 503 }
      );
    }

    await kv.put(kvKey, JSON.stringify(payload), { expirationTtl });

    return NextResponse.json({
      success: true,
      shareId,
      expiresAt: payload.expiresAt,
      viewLimit: payload.viewLimit
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create share link' },
      { status: 500 }
    );
  }
}

// GET /api/pass/share?id=: Retrieve ephemeral share from KV & atomic burn-after-reading
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const shareId = searchParams.get('id');

    if (!shareId) {
      return NextResponse.json({ error: 'Share ID is required' }, { status: 400 });
    }

    const ctx = getRequestContext();
    const kv = ctx.env?.STEALTH_KV;

    if (!kv) {
      return NextResponse.json(
        { error: 'Cloudflare KV storage is temporarily unavailable' },
        { status: 503 }
      );
    }

    const kvKey = `pass_share:${shareId}`;
    const rawData = await kv.get(kvKey);

    if (!rawData) {
      return NextResponse.json(
        { error: 'This secure link has expired, burned after viewing, or does not exist.' },
        { status: 404 }
      );
    }

    const shareData = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;

    // Check expiration
    if (new Date(shareData.expiresAt).getTime() <= Date.now()) {
      await kv.delete(kvKey);
      return NextResponse.json(
        { error: 'This secret has expired and was automatically deleted.' },
        { status: 410 }
      );
    }

    // Atomic burn increment
    const newCount = (shareData.viewCount || 0) + 1;
    shareData.viewCount = newCount;

    if (newCount >= shareData.viewLimit) {
      // Burn: delete from KV immediately
      await kv.delete(kvKey);
    } else {
      // Re-save with updated view count and remaining TTL
      const remainingSeconds = Math.max(
        60,
        Math.floor((new Date(shareData.expiresAt).getTime() - Date.now()) / 1000)
      );
      await kv.put(kvKey, JSON.stringify(shareData), { expirationTtl: remainingSeconds });
    }

    return NextResponse.json({
      id: shareData.id,
      title: shareData.title,
      category: shareData.category,
      ciphertext: shareData.ciphertext,
      iv: shareData.iv,
      salt: shareData.salt,
      hasPassphrase: shareData.hasPassphrase,
      viewsRemaining: Math.max(0, shareData.viewLimit - newCount),
      burned: newCount >= shareData.viewLimit,
      expiresAt: shareData.expiresAt
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to retrieve secret' },
      { status: 500 }
    );
  }
}
