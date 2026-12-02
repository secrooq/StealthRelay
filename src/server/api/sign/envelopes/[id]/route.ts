import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import type { StealthSignEnvelope } from '@/lib/signCrypto';
import {
  deleteStoredEnvelope,
  getStoredEnvelopeById,
  isValidEnvelopeId,
  sanitizeEnvelopeForPublicView,
  upsertStoredEnvelope,
  verifyEnvelopeSecretAccess,
} from '@/lib/signEnvelopeStore';


export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidEnvelopeId(id)) {
      return NextResponse.json({ error: 'Invalid envelope ID' }, { status: 400 });
    }

    const record = await getStoredEnvelopeById(id);
    if (!record || record.envelope.status === 'trash') {
      return NextResponse.json({ error: 'Document envelope not found' }, { status: 404 });
    }

    const signerId = req.nextUrl.searchParams.get('signerId') || undefined;
    const viewerEmail = await resolveAuthorizedUser(req);
    const isOwner = Boolean(
      viewerEmail &&
        (record.ownerId === viewerEmail.toLowerCase() ||
          record.ownerEmail === viewerEmail.toLowerCase() ||
          record.envelope.ownerEmail?.toLowerCase() === viewerEmail.toLowerCase())
    );

    return NextResponse.json({
      envelope: sanitizeEnvelopeForPublicView(record.envelope, signerId),
      accessMeta: {
        isOwner,
        viewerEmail: viewerEmail || null,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to fetch envelope' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidEnvelopeId(id)) {
      return NextResponse.json({ error: 'Invalid envelope ID' }, { status: 400 });
    }

    const record = await getStoredEnvelopeById(id);
    if (!record || record.envelope.status === 'trash') {
      return NextResponse.json({ error: 'Document envelope not found' }, { status: 404 });
    }

    const body = await req.json();
    const action = body?.action as string | undefined;

    if (action === 'verify_access') {
      const result = await verifyEnvelopeSecretAccess(
        record.envelope,
        String(body?.secret || ''),
        body?.signerId
      );
      if (!result.ok) {
        return NextResponse.json({ ok: false, error: result.error }, { status: 403 });
      }
      return NextResponse.json({ ok: true });
    }

    const current = record.envelope;
    const viewerEmail = await resolveAuthorizedUser(req);
    const signerId = body?.signerId as string | undefined;
    const modeParam = (body?.mode as string | undefined) || req.nextUrl.searchParams.get('mode');
    const targetSigner = signerId
      ? current.signers.find((s) => s.id === signerId)
      : viewerEmail
        ? current.signers.find((s) => s.email?.trim().toLowerCase() === viewerEmail.toLowerCase())
        : undefined;

    if (
      modeParam === 'view' ||
      (targetSigner &&
        (targetSigner.actionRole === 'receives_copy' || targetSigner.role === 'viewer'))
    ) {
      return NextResponse.json(
        { error: 'View-only (receives a copy) recipients cannot sign, reject, or modify this document.' },
        { status: 403 }
      );
    }

    if (current.securitySettings?.documentAccess === 'require_account' && !viewerEmail) {
      return NextResponse.json(
        { error: 'Sign in is required to modify or sign this document.' },
        { status: 401 }
      );
    }

    if (action === 'complete_sign' || action === 'reject' || action === 'update_fields') {
      const incoming = body?.envelope as StealthSignEnvelope | undefined;
      if (!incoming || incoming.id !== id) {
        return NextResponse.json({ error: 'Invalid envelope update payload' }, { status: 400 });
      }

      if (action === 'complete_sign' && (current.status === 'rejected' || current.status === 'declined')) {
        return NextResponse.json(
          { error: 'This document has been rejected and can no longer be signed.' },
          { status: 409 }
        );
      }

      const nextEnvelope: StealthSignEnvelope = {
        ...current,
        status: incoming.status || current.status,
        contentBase64OrHtml: incoming.contentBase64OrHtml || current.contentBase64OrHtml,
        fields: Array.isArray(incoming.fields) ? incoming.fields : current.fields,
        signers: Array.isArray(incoming.signers) ? incoming.signers : current.signers,
        auditCertificate: incoming.auditCertificate || current.auditCertificate,
        updatedAt: Date.now(),
      };

      await upsertStoredEnvelope(record.ownerId, nextEnvelope);
      return NextResponse.json({
        success: true,
        envelope: sanitizeEnvelopeForPublicView(nextEnvelope, signerId),
      });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to update envelope' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!isValidEnvelopeId(id)) {
      return NextResponse.json({ error: 'Invalid envelope ID' }, { status: 400 });
    }

    const record = await getStoredEnvelopeById(id);
    if (record) {
      const normalizedUser = userId.trim().toLowerCase();
      if (
        record.ownerId !== normalizedUser &&
        record.ownerEmail !== normalizedUser &&
        record.envelope.ownerEmail?.toLowerCase() !== normalizedUser
      ) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    await deleteStoredEnvelope(id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to delete envelope' },
      { status: 500 }
    );
  }
}
