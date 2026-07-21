import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, Trash2 } from 'lucide-react';
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
} from '../redux/slices/notificationSlice';

const POLL_INTERVAL_MS = 30000; // check for new notifications every 30s while the app is open

const timeAgo = (dateStr) => {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

export default function NotificationBell() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, unreadCount } = useSelector((state) => state.notifications);
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    dispatch(fetchNotifications());
    const interval = setInterval(() => dispatch(fetchNotifications()), POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [dispatch]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNotificationClick = (notification) => {
    if (!notification.isRead) dispatch(markNotificationRead(notification._id));
    if (notification.relatedGroup) {
      const groupId = notification.relatedGroup._id || notification.relatedGroup;
      setOpen(false);
      navigate(`/groups/${groupId}`);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen((prev) => !prev)}
        className="relative text-ink-soft hover:text-ink transition-colors"
        aria-label="Notifications"
      >
        <Bell size={19} />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 bg-owe text-paper text-[10px] font-mono-tab font-medium rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-3 w-80 max-h-96 overflow-y-auto bg-paper-raised rounded-xl border border-hairline shadow-lg z-50 fade-rise">
          <div className="flex items-center justify-between px-4 py-3 border-b border-hairline sticky top-0 bg-paper-raised">
            <h3 className="font-display text-sm text-ink">Notifications</h3>
            {unreadCount > 0 && (
              <button
                onClick={() => dispatch(markAllNotificationsRead())}
                className="text-xs text-settle hover:underline flex items-center gap-1"
              >
                <Check size={12} />
                Mark all read
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <p className="text-sm text-ink-soft text-center py-8 px-4">No notifications yet.</p>
          ) : (
            <div className="divide-y divide-hairline">
              {items.map((n) => (
                <div
                  key={n._id}
                  onClick={() => handleNotificationClick(n)}
                  className={`px-4 py-3 cursor-pointer hover:bg-paper transition-colors group ${
                    !n.isRead ? 'bg-settle-soft/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-ink font-medium truncate">{n.title}</p>
                      {n.message && <p className="text-xs text-ink-soft line-clamp-2 mt-0.5">{n.message}</p>}
                      <p className="text-[10px] text-ink-soft mt-1 font-mono-tab">{timeAgo(n.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!n.isRead && <span className="w-1.5 h-1.5 rounded-full bg-settle" />}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          dispatch(deleteNotification(n._id));
                        }}
                        className="opacity-0 group-hover:opacity-100 text-ink-soft hover:text-owe transition-opacity"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
