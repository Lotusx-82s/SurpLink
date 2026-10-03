import React, { useState, useEffect } from 'react';

/**
 * Offline Status Indicator
 * Monitors device and browser network connectivity.
 * Alerts users when connection is lost so no critical actions (QR confirmation,
 * food claims, volunteer acceptances) are assumed to have succeeded offline.
 */
export default function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="alert"
      className="bg-amber-600 text-white px-4 py-2 text-xs md:text-sm font-semibold flex items-center justify-center gap-2 shadow-md sticky top-0 z-50 transition-all"
    >
      <svg className="w-4 h-4 flex-shrink-0 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
      <span>
        No Internet Connection &mdash; Live updates paused. Actions such as QR confirmation and claims require an active connection.
      </span>
    </div>
  );
}
