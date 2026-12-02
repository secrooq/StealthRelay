'use client';

import React, { useEffect, useState } from 'react';
import { useDynamicSegment } from '@/lib/useDynamicSegment';
import StealthWriterDashboard from '@/components/writer/StealthWriterDashboard';

export default function ExternalWriterSharePage() {
    const docId = useDynamicSegment('id');
  const [hashKey, setHashKey] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash || '';
      const match = hash.match(/k=([^&]+)/);
      if (match && match[1]) {
        try {
          setHashKey(decodeURIComponent(match[1]));
        } catch {
          setHashKey(match[1]);
        }
      }
    }
    setReady(true);
  }, []);

  if (!ready || !docId) {
    return null;
  }

  return (
    <StealthWriterDashboard
      externalDocId={docId}
      externalKeyFromHash={hashKey}
      isExternalShareView={true}
    />
  );
}
