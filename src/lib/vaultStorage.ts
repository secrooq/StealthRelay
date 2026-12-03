export async function saveToStealthVault(
  namespace: string,
  key: string,
  value: unknown
): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await fetch('/api/vault/kv', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ namespace, key, value }),
    });
  } catch {
    // Non-fatal fallback to local cache if offline
  }
}

export async function loadFromStealthVault<T>(
  namespace: string,
  key: string
): Promise<T | null> {
  if (typeof window === 'undefined') return null;
  try {
    const res = await fetch(
      `/api/vault/kv?namespace=${encodeURIComponent(namespace)}&key=${encodeURIComponent(key)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data?.found ? (data.value as T) : null;
  } catch {
    return null;
  }
}
