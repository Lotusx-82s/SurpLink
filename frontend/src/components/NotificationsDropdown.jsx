import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import EmptyState from './EmptyState';
import { useRealtimeEvent } from '../hooks/useRealtimeSync';

export default function NotificationsDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);

  const fetchNotifications = async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const res = await axios.get('/api/notifications');
      setNotifications(res.data.notifications || []);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications(true);
    // Active polling every 5s for real-time notifications
    const interval = setInterval(() => fetchNotifications(false), 5000);
    return () => clearInterval(interval);
  }, []);

  // Real-time notification update listener
  useRealtimeEvent(['NOTIFICATION_UPDATE', 'FOOD_CLAIMED', 'VOLUNTEER_REQUEST_ACCEPTED', 'VISIBILITY_CHANGE'], () => {
    fetchNotifications(false);
  });

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAsRead = async (id, e) => {
    e.stopPropagation();
    try {
      await axios.patch(`/api/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
    } catch (err) {
      console.error('Failed to mark notification read:', err);
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) fetchNotifications();
        }}
        className="relative p-2 text-gray-600 hover:text-gray-900 rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
        aria-label="View notifications"
      >
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>

        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold leading-none text-white bg-[#047857] rounded-full">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-lg shadow-xl border border-gray-200 z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex justify-between items-center bg-gray-50">
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
              Notifications {unreadCount > 0 && `(${unreadCount} unread)`}
            </h3>
            <button
              onClick={() => setIsOpen(false)}
              className="text-gray-400 hover:text-gray-600 text-xs font-semibold"
            >
              ✕
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
            {loading ? (
              <div className="p-6 text-center text-xs text-gray-500">
                Checking notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No notifications yet."
                  description="You'll be alerted when your surplus food listings are claimed, verified, or collected."
                />
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item._id}
                  className={`p-3.5 hover:bg-gray-50 transition-colors flex items-start gap-3 ${
                    !item.isRead ? 'bg-[#ECFDF5]/40' : ''
                  }`}
                >
                  <div className="flex-1">
                    <div className="flex justify-between items-baseline gap-2">
                      <p className="text-xs font-bold text-gray-900">{item.title}</p>
                      <span className="text-[10px] text-gray-400 whitespace-nowrap">
                        {new Date(item.createdAt).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 mt-1 leading-relaxed">{item.message}</p>
                  </div>

                  {!item.isRead && (
                    <button
                      onClick={(e) => handleMarkAsRead(item._id, e)}
                      title="Mark as read"
                      className="text-[10px] text-[#047857] hover:underline font-semibold flex-shrink-0 pt-0.5"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="p-2.5 bg-gray-50 border-t border-gray-100 flex justify-between items-center text-xs">
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await axios.patch('/api/notifications/read-all');
                    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                  } catch (e) {
                    console.error('Failed to mark all read:', e);
                  }
                }}
                className="text-[11px] text-[#047857] hover:underline font-semibold"
              >
                Mark all as read
              </button>
            ) : (
              <span className="text-[11px] text-gray-400">All caught up</span>
            )}

            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="text-[11px] text-gray-700 hover:text-[#047857] font-semibold hover:underline"
            >
              View all &rarr;
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
