import { NextRequest, NextResponse } from 'next/server';
import { getRequestContext } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';


// POST /api/notes/share: Store ephemeral encrypted note share payload in Cloudflare KV
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      ciphertext,
      iv,
      title = 'Encrypted Note',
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
    const kvKey = `note_share:${shareId}`;

    const payload = {
      id: shareId,
      title,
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
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to generate secure note share link' },
      { status: 500 }
    );
  }
}
