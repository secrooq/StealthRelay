import { NextRequest, NextResponse } from 'next/server';
import { getDb, getRequestContext } from '@/lib/db';
import { ensureCmsSchema } from '@/lib/cmsDb';
import { getVaultObject } from '@/lib/storageAdapter';

function basenameSafe(p: string): string {
  return String(p || '').replace(/\\/g, '/').split('/').pop() || '';
}

function getBuiltin(name: string): any {
  try {
    if (typeof process !== 'undefined' && typeof (process as any).getBuiltinModule === 'function') {
      return (process as any).getBuiltinModule(name);
    }
  } catch {}
  return null;
}


export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;
    const safeName = basenameSafe(decodeURIComponent(String(filename || '')));
    if (!safeName || safeName.includes('..')) {
      return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
    }

    const db = getDb();
    await ensureCmsSchema(db);

    const mediaRow: any = await db
      .prepare(`SELECT url, mime_type, storage_backend, storage_key FROM cms_media WHERE filename = ? OR url = ? OR url = ? LIMIT 1`)
      .bind(safeName, `/api/cms/media/${safeName}`, `/uploads/${safeName}`)
      .first()
      .catch(() => null);

    let storage: any = null;
    try {
      storage = getRequestContext()?.env?.STEALTH_STORAGE;
    } catch {}

    const storageKey = mediaRow?.storage_key || `cms-media/${safeName}`;
    const fetched = await getVaultObject({
      storage,
      key: storageKey,
      backendHint: mediaRow?.storage_backend || undefined,
    }).catch(() => null);

    if (fetched?.data) {
      return new NextResponse(Buffer.from(fetched.data), {
        status: 200,
        headers: {
          'Content-Type': mediaRow?.mime_type || 'application/octet-stream',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Stealth-Storage-Backend': fetched.backend,
        },
      });
    }

    // Local uploads directory fallback (Node dev only)
    const fs = getBuiltin('node:fs') || getBuiltin('fs');
    const path = getBuiltin('node:path') || getBuiltin('path');
    const cwd = typeof process !== 'undefined' && typeof process.cwd === 'function' ? process.cwd() : '';
    if (fs && path && cwd) {
      const localPath = path.join(cwd, 'public', 'uploads', safeName);
      if (fs.existsSync(localPath)) {
        const buf = fs.readFileSync(localPath);
        return new NextResponse(buf, {
          status: 200,
          headers: {
            'Content-Type': mediaRow?.mime_type || 'application/octet-stream',
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
        });
      }
    }

    return NextResponse.json({ error: 'Media asset not found' }, { status: 404 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to stream media asset' }, { status: 500 });
  }
}
