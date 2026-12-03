import { NextRequest, NextResponse } from 'next/server';
import { getDb as getVaultQuotaDb } from '@/lib/db';
import { assertStorageQuota } from '@/lib/vaultQuota';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import type { StealthSignEnvelope } from '@/lib/signCrypto';
import {
  isValidEnvelopeId,
  listStoredEnvelopesForUser,
  upsertStoredEnvelope,
} from '@/lib/signEnvelopeStore';


export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const envelopes = await listStoredEnvelopesForUser(userId);
    return NextResponse.json({ envelopes });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to list envelopes' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const list: StealthSignEnvelope[] = Array.isArray(body?.envelopes)
      ? body.envelopes
      : body?.envelope
        ? [body.envelope]
        : body?.id
          ? [body]
          : [];

    if (list.length === 0) {
      return NextResponse.json({ error: 'No valid envelope payload provided' }, { status: 400 });
    }

    const incomingBytes = Buffer.byteLength(JSON.stringify(list), 'utf8');
    const quotaCheck = await assertStorageQuota(getVaultQuotaDb(), userId, incomingBytes);
    if (!quotaCheck.allowed) {
      return NextResponse.json(quotaCheck.body, { status: 413 });
    }

    const savedIds: string[] = [];
    for (const env of list) {
      if (!env || !isValidEnvelopeId(env.id)) continue;
      await upsertStoredEnvelope(userId, env);
      savedIds.push(env.id);
    }

    return NextResponse.json({ success: true, count: savedIds.length, ids: savedIds });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to save envelope' },
      { status: 500 }
    );
  }
}
