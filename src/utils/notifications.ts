/**
 * notifications.ts
 * Lightweight notification history store + helper that fires both
 * a toast pop-up and stores the item in history for the bell dropdown.
 */

import { toast } from '@/components/ui/use-toast';

export type NotifType = 'success' | 'error' | 'info' | 'remove';

export interface NotifItem {
  id: string;
  title: string;
  description?: string;
  type: NotifType;
  time: number; // Date.now()
}

export const NOTIF_UPDATED_EVENT = 'notifications-updated';

const MAX_HISTORY = 30;
const KEY = 'halo_notifications';

export const getNotifications = (): NotifItem[] => {
  try {
    const d = localStorage.getItem(KEY);
    return d ? JSON.parse(d) : [];
  } catch { return []; }
};

const save = (items: NotifItem[]) => {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(NOTIF_UPDATED_EVENT));
};

export const clearNotifications = () => {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(NOTIF_UPDATED_EVENT));
};

/** Fire a toast + store in history */
export const notify = (
  title: string,
  description?: string,
  type: NotifType = 'info',
) => {
  const item: NotifItem = {
    id: `${Date.now()}-${Math.random()}`,
    title,
    description,
    type,
    time: Date.now(),
  };

  // Add to history
  const current = getNotifications();
  save([item, ...current].slice(0, MAX_HISTORY));

  // Radix toast — pass type as variant so toaster can color it
  toast({
    title,
    description,
    // @ts-expect-error — we extend variants below
    variant: type,
  });
};

export const timeAgo = (ts: number): string => {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};
