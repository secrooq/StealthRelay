import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';


export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = await resolveAuthorizedUser(request);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = getDb();
    const result = await db.prepare(
      `DELETE FROM user_mailboxes WHERE id = ? AND user_id = ?`
    ).bind(id, userId).run();

    return NextResponse.json({ success: true, result });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Deletion failed' }, { status: 500 });
  }
}
