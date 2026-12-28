
import { Bell, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/authContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  onNotification,
} from '@/services/notifications';

const TOAST_MS = 5000;

const loadNotifications = () => getNotifications();

const formatWhen = (value) =>
  new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function NotificationBell() {
  const { user } = useAuth();
  const userId = user?.id;
  const navigate = useNavigate();
  const { data: notifications, setData: setNotifications } = useAsyncData(loadNotifications, []);
  const [isOpen, setIsOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const container = useRef(null);
  const unreadCount = notifications.filter(({ is_read }) => !is_read).length;

  useEffect(() => {
    if (!userId) return undefined;
    return onNotification(userId, (notification) => {
      setNotifications((current) => [notification, ...current]);
      setToast(notification);
    });
  }, [userId, setNotifications]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!container.current?.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event) => event.key === 'Escape' && setIsOpen(false);
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  async function openNotification(notification) {
    setIsOpen(false);
    setToast(null);
    if (notification.link) navigate(notification.link);

    if (notification.is_read) return;
    setNotifications((current) =>
      current.map((item) => (item.id === notification.id ? { ...item, is_read: true } : item)),
    );
    await markNotificationAsRead(notification.id).catch(console.error);
  }

  async function handleMarkAllRead() {
    setNotifications((current) => current.map((item) => ({ ...item, is_read: true })));
    await markAllNotificationsAsRead().catch(console.error);
  }

  return (
    <div className="relative" ref={container}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="focus-ring relative flex h-11 w-11 items-center justify-center rounded-lg text-sage-900 transition-colors hover:bg-sage-100"
        aria-label={unreadCount ? `Notifications, ${unreadCount} not read` : 'Notifications'}
        aria-expanded={isOpen}
      >
        <Bell className="h-6 w-6" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-saffron-300 px-1 text-xs font-semibold tabular-nums text-sage-900">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-1 w-[min(22rem,calc(100vw-1rem))] overflow-hidden rounded-xl border border-sage-200 bg-white shadow-lg shadow-sage-900/10">
          <div className="flex items-center justify-between gap-3 border-b border-sage-200 px-4 py-3">
            <h2 className="text-2xl font-semibold leading-none">Notifications</h2>
            {unreadCount > 0 && (
              <button type="button" onClick={handleMarkAllRead} className="focus-ring rounded text-[15px] font-medium text-sage-700 underline-offset-4 hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-96 divide-y divide-sage-100 overflow-y-auto">
            {notifications.length === 0 && <p className="px-4 py-8 text-center text-[15px] text-stone-600">Nothing new.</p>}
            {notifications.map((notification) => (
              <button
                key={notification.id}
                type="button"
                onClick={() => openNotification(notification)}
                className={cn(
                  'block w-full px-4 py-3 text-left hover:bg-sage-50 focus-visible:bg-sage-50 focus-visible:outline-none',
                  !notification.is_read && 'bg-saffron-50',
                )}
              >
                <span className={cn('block text-[15px]', notification.is_read ? 'text-stone-700' : 'font-semibold text-sage-900')}>
                  {notification.content}
                </span>
                <span className="mt-0.5 block text-sm text-stone-600">{formatWhen(notification.created_at)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-[100] flex max-w-sm animate-rise items-start gap-2 rounded-xl border border-sage-200 bg-white p-4 shadow-lg shadow-sage-900/10 md:bottom-6"
        >
          <button type="button" onClick={() => openNotification(toast)} className="focus-ring flex items-start gap-3 rounded text-left">
            <Bell className="mt-0.5 h-5 w-5 shrink-0 text-sage-600" aria-hidden="true" />
            <span className="text-base text-sage-900">{toast.content}</span>
          </button>
          <button type="button" onClick={() => setToast(null)} aria-label="Close message" className="focus-ring rounded p-1 text-stone-500 hover:text-sage-900">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
