import React, { useState, useEffect, useRef } from 'react';
import { Bell } from 'lucide-react';
import {
  NotifItem,
  getNotifications,
  clearNotifications,
  NOTIF_UPDATED_EVENT,
  timeAgo,
  NotifType,
} from '@/utils/notifications';

const TYPE_DOT: Record<NotifType, string> = {
  success: 'bg-green-400',
  error:   'bg-red-400',
  remove:  'bg-white/30',
  info:    'bg-blue-400',
};

const TYPE_ICON: Record<NotifType, string> = {
  success: '✅',
  error:   '❌',
  remove:  '🗑️',
  info:    'ℹ️',
};

const NotificationBell: React.FC = () => {
  const [items, setItems] = useState<NotifItem[]>([]);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({});
  const dropRef = useRef<HTMLDivElement>(null);
  const btnRef  = useRef<HTMLButtonElement>(null);

  const refresh = () => {
    const n = getNotifications();
    setItems(n);
  };

  useEffect(() => {
    refresh();
    window.addEventListener(NOTIF_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(NOTIF_UPDATED_EVENT, refresh);
  }, []);

  // Count unread (items newer than last-opened timestamp)
  const lastOpenedKey = 'halo_notif_last_opened';
  useEffect(() => {
    const lastOpened = Number(localStorage.getItem(lastOpenedKey) ?? 0);
    setUnread(items.filter(i => i.time > lastOpened).length);
  }, [items]);

  const updatePosition = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const PANEL_W = Math.min(320, window.innerWidth - 16);
    const left    = Math.max(8, rect.right - PANEL_W);
    setPanelStyle({ position: 'fixed', top: rect.bottom + 8, left, width: PANEL_W, zIndex: 200000 });
  };

  const handleOpen = () => {
    const opening = !open;
    setOpen(opening);
    if (opening) {
      updatePosition();
      // Mark all as read
      localStorage.setItem(lastOpenedKey, String(Date.now()));
      setUnread(0);
    }
  };

  // Keep panel positioned correctly; close on scroll
  useEffect(() => {
    if (!open) return;
    const onScroll = () => setOpen(false);
    const onResize = () => updatePosition();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="relative" ref={dropRef}>
      <button
        ref={btnRef}
        onClick={handleOpen}
        className="relative p-2 rounded-full text-white/70 hover:text-white transition-all duration-200"
        style={{ background: open ? 'rgba(255,255,255,0.10)' : 'transparent' }}
        aria-label="Notifications"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span
            className="absolute top-1 right-1 min-w-[14px] h-[14px] rounded-full text-[9px] font-bold text-white flex items-center justify-center leading-none px-0.5"
            style={{ background: '#e50914', border: '1.5px solid rgba(0,0,0,0.7)' }}
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className="rounded-2xl overflow-hidden"
          style={{
            ...panelStyle,
            background: 'rgba(12,15,28,0.93)',
            backdropFilter: 'blur(32px) saturate(200%)',
            WebkitBackdropFilter: 'blur(32px) saturate(200%)',
            border: '1px solid rgba(255,255,255,0.10)',
            boxShadow: '0 24px 64px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.12)',
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/8">
            <span className="text-sm font-semibold text-white">Notifications</span>
            {items.length > 0 && (
              <button
                onClick={() => { clearNotifications(); setItems([]); }}
                className="text-[11px] text-white/40 hover:text-red-400 transition-colors px-2 py-0.5 rounded"
              >
                Clear all
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2">
                <Bell size={28} className="text-white/15" />
                <p className="text-xs text-white/30">No notifications yet</p>
              </div>
            ) : (
              items.map(item => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 px-4 py-3 hover:bg-white/5 transition-colors border-b border-white/5 last:border-0"
                >
                  <span className="text-base shrink-0 mt-0.5">{TYPE_ICON[item.type]}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-white leading-snug">{item.title}</p>
                    {item.description && (
                      <p className="text-[11px] text-white/50 leading-snug mt-0.5 line-clamp-2">{item.description}</p>
                    )}
                    <p className="text-[10px] text-white/25 mt-1">{timeAgo(item.time)}</p>
                  </div>
                  <span className={`shrink-0 w-1.5 h-1.5 rounded-full mt-1.5 ${TYPE_DOT[item.type]}`} />
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
