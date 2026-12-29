import React from 'react';

export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-2xl border border-neutral-100 bg-neutral-100/70 p-4 ${className}`}
    >
      <div className="h-4 w-1/3 rounded bg-neutral-200" />
      <div className="mt-2.5 h-3 w-2/3 rounded bg-neutral-200" />
    </div>
  );
}

export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}
