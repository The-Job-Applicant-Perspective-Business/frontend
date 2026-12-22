'use client';

import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';

interface NotificationItem {
  _id: string;
  title?: string;
  message?: string;
  isRead?: boolean;
  createdAt?: string;
}

interface NotificationBellProps {
  apiBaseUrl: string;
  token: string | null;
}

const formatTimestamp = (isoDate?: string): string => {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed);
};

export const NotificationBell = ({ apiBaseUrl, token }: NotificationBellProps) => {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!token) return;

    const loadUnreadCount = async () => {
      try {
        const response = await fetch(`${apiBaseUrl}/api/v1/notifications/unread-count`, {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        if (!response.ok) return;
        const payload = (await response.json().catch(() => null)) as {
          data?: number | { unReadCount?: number; count?: number };
        } | null;

        if (typeof payload?.data === 'number') {
          setUnreadCount(payload.data);
        } else if (typeof payload?.data?.unReadCount === 'number') {
          setUnreadCount(payload.data.unReadCount);
        } else if (typeof payload?.data?.count === 'number') {
          setUnreadCount(payload.data.count);
        }
      } catch {
        // Non-blocking badge
      }
    };

    void loadUnreadCount();
  }, [apiBaseUrl, token]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggle = async () => {
    const nextOpen = !open;
    setOpen(nextOpen);

    if (!nextOpen || !token) return;

    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${apiBaseUrl}/api/v1/notifications?page=1&limit=20`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        throw new Error('Unable to load notifications.');
      }
      const payload = (await response.json().catch(() => null)) as {
        data?: NotificationItem[];
      } | null;
      setItems(Array.isArray(payload?.data) ? payload.data : []);
      setUnreadCount(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => void handleToggle()}
        aria-expanded={open}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        className="relative rounded-lg p-2 text-[#434343] hover:bg-[#F1F5F9] hover:text-[#0D3276] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D3276]"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0D3276] px-1 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notifications"
          className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-[#D0D9E9] bg-white shadow-xl sm:w-96"
        >
          <div className="border-b border-[#E7EBF1] px-4 py-3">
            <h2 className="text-sm font-bold text-[#121212]">Notifications</h2>
          </div>

          <div className="max-h-96 overflow-y-auto p-2">
            {loading ? (
              <p role="status" className="px-3 py-6 text-center text-sm text-[#595959]">
                Loading notifications...
              </p>
            ) : error ? (
              <p role="alert" className="px-3 py-6 text-center text-sm font-medium text-red-700">
                {error}
              </p>
            ) : items.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-[#595959]">No notifications yet.</p>
            ) : (
              <ul className="space-y-1">
                {items.map((item) => (
                  <li
                    key={item._id}
                    className={`rounded-lg px-3 py-2.5 ${
                      item.isRead ? 'bg-white' : 'bg-[#E7EBF1]/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-[#121212]">
                        {item.title || 'Notification'}
                      </p>
                      {item.createdAt && (
                        <span className="shrink-0 text-[11px] font-medium text-[#595959]">
                          {formatTimestamp(item.createdAt)}
                        </span>
                      )}
                    </div>
                    {item.message && (
                      <p className="mt-1 text-xs leading-relaxed whitespace-pre-line text-[#434343]">
                        {item.message}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
