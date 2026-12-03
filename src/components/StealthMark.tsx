import React from 'react';

/**
 * Geometric StealthRelay S-mark traced directly from the canonical brand vector.
 */
export function StealthMark({
  className = 'w-4 h-4',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="72.39,8.0 52.26,32.64 42.88,42.36 42.88,59.02 22.75,43.4 31.78,31.6"
        fill="currentColor"
      />
      <polygon
        points="27.61,92.0 47.74,67.36 57.12,57.64 57.12,40.98 77.25,56.6 68.22,68.4"
        fill="currentColor"
      />
    </svg>
  );
}
