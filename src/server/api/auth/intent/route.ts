import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'stealth_checkout_intent';

export async function GET() {
  try {
    const store = await cookies();
    const raw = store.get(COOKIE_NAME)?.value;
    if (!raw) return NextResponse.json({ intent: null });
    const parsed = JSON.parse(raw);
    return NextResponse.json({ intent: parsed || null });
  } catch {
    return NextResponse.json({ intent: null });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const clean = {
      plan: body.plan ? String(body.plan).toUpperCase().slice(0, 32) : undefined,
      billing: body.billing === 'monthly' ? 'monthly' : body.billing === 'yearly' ? 'yearly' : undefined,
      workspaces: body.workspaces ? Math.max(1, Math.min(100, Number(body.workspaces) || 1)) : undefined,
      callbackUrl:
        typeof body.callbackUrl === 'string' && body.callbackUrl.startsWith('/') && !body.callbackUrl.startsWith('//')
          ? body.callbackUrl.slice(0, 200)
          : undefined,
    };

    const res = NextResponse.json({ success: true, intent: clean });
    res.cookies.set(COOKIE_NAME, JSON.stringify(clean), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 1800,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Failed to store session intent.' }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.set(COOKIE_NAME, '', { path: '/', maxAge: 0 });
  return res;
}
