export interface CheckoutIntentPayload {
  plan?: string;
  billing?: 'yearly' | 'monthly';
  seats?: number;
  workspaces?: number;
  couponCode?: string;
  callbackUrl?: string;
}

const STORAGE_KEY = 'stealth_checkout_intent_v1';

export async function saveCheckoutIntent(intent: CheckoutIntentPayload): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(intent));
  } catch {}
  try {
    await fetch('/api/auth/intent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(intent),
    });
  } catch {}
}

export async function readCheckoutIntent(): Promise<CheckoutIntentPayload | null> {
  if (typeof window !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch {}
  }
  try {
    const res = await fetch('/api/auth/intent', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data?.intent) return data.intent;
    }
  } catch {}
  return null;
}

export async function clearCheckoutIntent(): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
  }
  try {
    await fetch('/api/auth/intent', { method: 'DELETE' });
  } catch {}
}
