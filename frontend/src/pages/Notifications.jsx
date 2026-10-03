import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { useRealtimeEvent } from '../hooks/useRealtimeSync';

export default function Notifications() {
  const { user } = useContext(AuthContext);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL'); // 'ALL' | 'UNREAD'
  const [actionLoading, setActionLoading] = useState(false);

  const fetchNotifications = async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      const res = await axios.get('/api/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications(true);
    // Active synchronization polling (every 5 seconds)
    const interval = setInterval(() => fetchNotifications(false), 5000);
    return () => clearInterval(interval);
  }, []);

  // Real-time synchronization event listener
  useRealtimeEvent(['NOTIFICATION_UPDATE', 'FOOD_CLAIMED', 'VOLUNTEER_REQUEST_ACCEPTED', 'VISIBILITY_CHANGE'], () => {
    fetchNotifications(false);
  });

  const handleMarkAsRead = async (id) => {
    try {
      await axios.patch(`/api/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    setActionLoading(true);
    try {
      await axios.patch('/api/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    } finally {
      setActionLoading(false);
    }
  };

  // Helper to determine destination route for a notification
  const getRelevantLink = (item) => {
    const role = user?.role;
    switch (item.relatedEntityType) {
      case 'DONATION':
        return role === 'DONOR' ? '/donor/donations' : '/recipient/discover';
      case 'CLAIM':
        return role === 'RECIPIENT' ? '/recipient/claims' : '/donor/donations';
      case 'COLLECTION':
        return role === 'RECIPIENT' ? '/recipient/claims' : '/donor/donations';
      case 'VERIFICATION':
        return '/donor/dashboard';
      case 'USER':
      case 'REPORT':
      case 'SYSTEM':
        return role === 'ADMIN' ? '/admin/dashboard' : '/';
      default:
        return null;
    }
  };

  const filteredNotifications =
    filter === 'UNREAD'
      ? notifications.filter((n) => !n.isRead)
      : notifications;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 pb-4 border-b border-[#DDE3DD]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#1F2924]">Notifications</h1>
            {unreadCount > 0 && (
              <Badge variant="warning">{unreadCount} unread</Badge>
            )}
          </div>
          <p className="text-xs text-[#68736D] mt-1">
            Real-time updates regarding surplus food listings, recipient claims, and verified collections.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleMarkAllAsRead}
              disabled={actionLoading}
            >
              {actionLoading ? 'Updating...' : 'Mark all as read'}
            </Button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-4 border-b border-[#EBEFEB] pb-2 text-xs">
        <button
          type="button"
          onClick={() => setFilter('ALL')}
          className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
            filter === 'ALL'
              ? 'bg-[#2F6B4F] text-white'
              : 'text-[#68736D] hover:text-[#1F2924] hover:bg-gray-100'
          }`}
        >
          All Notifications ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('UNREAD')}
          className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
            filter === 'UNREAD'
              ? 'bg-[#2F6B4F] text-white'
              : 'text-[#68736D] hover:text-[#1F2924] hover:bg-gray-100'
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {/* Main Notification List */}
      {loading ? (
        <LoadingState message="Loading notifications..." />
      ) : filteredNotifications.length === 0 ? (
        <EmptyState
          title="No notifications yet."
          description={
            filter === 'UNREAD'
              ? 'You have read all your notifications.'
              : 'Notifications will appear here when donations are posted, claimed, verified, or collected.'
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((item) => {
            const link = getRelevantLink(item);
            return (
              <div
                key={item._id}
                className={`p-4 rounded-lg border transition-colors flex flex-col sm:flex-row justify-between items-start gap-3 ${
                  !item.isRead
                    ? 'bg-[#F4F9F5] border-[#A8D5BA]'
                    : 'bg-white border-[#DDE3DD]'
                }`}
              >
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    {!item.isRead && (
                      <span
                        className="w-2 h-2 rounded-full bg-[#2F6B4F] flex-shrink-0"
                        title="Unread notification"
                      />
                    )}
                    <h3 className="text-sm font-semibold text-[#1F2924]">
                      {item.title}
                    </h3>
                  </div>

                  <p className="text-xs text-[#475569] leading-relaxed">
                    {item.message}
                  </p>

                  <div className="flex items-center gap-3 pt-1 text-[11px] text-[#68736D]">
                    <span>
                      {new Date(item.createdAt).toLocaleString([], {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                    {item.relatedEntityType && (
                      <span className="uppercase text-[10px] font-semibold text-[#68736D] bg-gray-100 px-1.5 py-0.5 rounded">
                        {item.relatedEntityType}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end gap-2 flex-shrink-0 self-end sm:self-center">
                  {link && (
                    <Link
                      to={link}
                      className="text-xs font-semibold text-[#2F6B4F] hover:underline"
                    >
                      View details &rarr;
                    </Link>
                  )}

                  {!item.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkAsRead(item._id)}
                      className="text-[11px] text-[#68736D] hover:text-[#1F2924] underline"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
