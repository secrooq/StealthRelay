'use client';

import React, { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useDynamicSegment } from '@/lib/useDynamicSegment';
import StealthMeetingRoom from '@/components/StealthMeetingRoom';

function MeetingPageContent() {
    const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="w-screen h-screen bg-[#0A0D10] text-white flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-neutral-700 border-t-white animate-spin" />
      </div>
    );
  }

  const slug = useDynamicSegment('slug', 'hasan-room');
  const videoParam = searchParams.get('video');
  const titleParam = searchParams.get('title');
  const nameParam = searchParams.get('name');
  const hostParam = searchParams.get('host');

  // Host enters directly only when ?host=1 is present; public invite links (/meeting/<slug>) go to Waiting Room
  const isHost = hostParam === '1';

  return (
    <StealthMeetingRoom
      roomSlug={slug}
      initialTitle={titleParam || undefined}
      initialVideo={videoParam !== '0'}
      participantName={nameParam || undefined}
      isAdmin={isHost}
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
