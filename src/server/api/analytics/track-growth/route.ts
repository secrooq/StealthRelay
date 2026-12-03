import { getRequestContext } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';


/**
 * Privacy-preserving viral growth tracker.
 * Increments aggregated conversion metrics without logging IPs or personal identifiers.
 */
export async function POST(request: NextRequest) {
  try {
    const { event, source } = await request.json().catch(() => ({ event: 'unknown', source: 'share_viewer' }));

    const ctx = getRequestContext();
    const kv = ctx.env.STEALTH_KV;

    if (kv) {
      const metricKey = `analytics:growth:${event || 'cta_click'}:${source || 'share_viewer'}`;
      const current = await kv.get(metricKey);
      const count = current ? parseInt(current, 10) + 1 : 1;
      await kv.put(metricKey, String(count));
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false }, { status: 200 }); // Never block user
  }
}
