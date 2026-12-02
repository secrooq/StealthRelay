'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { saveCheckoutIntent } from '@/lib/checkoutIntent';

function SignUpRedirectInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const plan = searchParams?.get('plan') || undefined;
    const billing = searchParams?.get('billing') === 'monthly' ? 'monthly' : searchParams?.get('billing') === 'yearly' ? 'yearly' : undefined;
    const workspaces = searchParams?.get('workspaces') ? Number(searchParams.get('workspaces')) : undefined;
    const callbackUrl = searchParams?.get('callbackUrl') || undefined;

    (async () => {
      if (plan || billing || workspaces || callbackUrl) {
        await saveCheckoutIntent({ plan, billing, workspaces, callbackUrl });
      }
      router.replace('/register');
    })();
  }, [router, searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
      <div className="w-8 h-8 rounded-full border-2 border-neutral-300 border-t-neutral-900 animate-spin" />
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
          <div className="w-8 h-8 rounded-full border-2 border-neutral-300 border-t-neutral-900 animate-spin" />
        </div>
      }
    >
      <SignUpRedirectInner />
    </Suspense>
  );
}
