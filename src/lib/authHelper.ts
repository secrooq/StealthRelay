import { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { validateApiKey } from '@/lib/apiKeyGuard';

/**
 * Resolves the authenticated user ID (email) from session, API key, or dev bypass.
 */
export async function resolveAuthorizedUser(request: NextRequest): Promise<string | null> {
  try {
    const session = await auth();
    let userId = session?.user?.email;

    if (!userId) {
      const apiKeyResult = await validateApiKey(request);
      if (apiKeyResult.isValid && apiKeyResult.userId) {
        userId = apiKeyResult.userId;
      }
    }

    return userId ? userId.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}
