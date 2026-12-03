'use client';

import React, { Suspense } from 'react';
import PublicBookingPage from '@/app/book/view/page';

export default function EmbeddedBookingPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full h-full min-h-[500px] flex items-center justify-center p-4">
          <div className="w-8 h-8 rounded-full border-2 border-neutral-300 border-t-neutral-900 animate-spin" />
        </div>
      }
    >
      <PublicBookingPage />
    </Suspense>
  );
}
