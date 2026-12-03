'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useDynamicSegment } from '@/lib/useDynamicSegment';
import StealthMeetingRoom from '@/components/StealthMeetingRoom';

function MeetingPageContent() {
    const searchParams = useSearchParams();

  const slug = useDynamicSegment('slug', 'hasan-room');
  const videoParam = searchParams.get('video');
  const titleParam = searchParams.get('title');

  return (
    <StealthMeetingRoom
      roomSlug={slug}
      initialTitle={titleParam || undefined}
      initialVideo={videoParam !== '0'}
      isAdmin={true}
    />
  );
}

export default function StandaloneMeetingPage() {
  return (
    <Suspense
      fallback={
        <div className="w-screen h-screen bg-[#0A0D10] text-white flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-neutral-700 border-t-white animate-spin" />
        </div>
      }
    >
      <MeetingPageContent />
    </Suspense>
  );
}
