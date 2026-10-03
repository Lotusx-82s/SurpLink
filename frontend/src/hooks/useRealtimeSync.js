import { useEffect, useRef, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { getApiUrl } from '../config/api';

/**
 * Global Real-time Synchronization Gateway (SSE Client)
 * Automatically connects to backend Server-Sent Events stream when logged in.
 * Emits window-level custom events: 'foodlink:realtime'
 */
export function useRealtimeSync() {
  const { user } = useContext(AuthContext);
  const esRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);

  useEffect(() => {
    if (!user) {
      if (esRef.current) {
        esRef.current.close();
        esRef.current = null;
      }
      return;
    }

    let isMounted = true;

    const connect = () => {
      if (!isMounted) return;

      try {
        let jwt = '';
        const stored = localStorage.getItem('foodlink_token');
        if (stored) {
          try {
            jwt = JSON.parse(stored)?.token || '';
          } catch (e) {
            jwt = '';
          }
        }

        if (!jwt) return;

        if (esRef.current) {
          esRef.current.close();
        }

        const streamUrl = getApiUrl(`/api/sync/events?token=${encodeURIComponent(jwt)}`);
        const es = new EventSource(streamUrl);
        esRef.current = es;

        es.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data && data.type && data.type !== 'CONNECTED') {
              window.dispatchEvent(new CustomEvent('foodlink:realtime', { detail: data }));
            }
          } catch (err) {
            // Ignore non-json or ping messages
          }
        };

        es.onerror = () => {
          if (esRef.current) {
            esRef.current.close();
            esRef.current = null;
          }
          // Attempt reconnect after 5 seconds
          if (isMounted) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = setTimeout(connect, 5000);
          }
        };
      } catch (err) {
        console.warn('Real-time sync connection error:', err);
      }
    };

    connect();

    return () => {
      isMounted = false;
      clearTimeout(reconnectTimeoutRef.current);
      if (esRef.current) {
        esRef.current.close();
        esRef.current = null;
      }
    };
  }, [user]);
}

/**
 * Hook to listen for specific real-time synchronization events
 * @param {string|string[]} eventTypes - 'FOOD_CLAIMED' | 'FOOD_POSTED' | 'VOLUNTEER_REQUEST_ACCEPTED' | 'VOLUNTEER_REQUEST_CREATED' | 'NOTIFICATION_UPDATE'
 * @param {Function} callback - (detail) => void
 * @param {Array} deps - React dependency array
 */
export function useRealtimeEvent(eventTypes, callback, deps = []) {
  const types = Array.isArray(eventTypes) ? eventTypes : [eventTypes];

  useEffect(() => {
    const handleEvent = (e) => {
      const detail = e.detail;
      if (detail && types.includes(detail.type)) {
        callback(detail);
      }
    };

    // Also trigger on window focus or visibility change to ensure fresh state
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        callback({ type: 'VISIBILITY_CHANGE' });
      }
    };

    window.addEventListener('foodlink:realtime', handleEvent);
    window.addEventListener('focus', handleVisibility);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('foodlink:realtime', handleEvent);
      window.removeEventListener('focus', handleVisibility);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [JSON.stringify(types), ...deps]);
}
