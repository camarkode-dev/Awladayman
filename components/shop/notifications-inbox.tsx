'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bell, BellOff, Check, CheckCheck, Copy, ExternalLink, Filter, Inbox, Package, RefreshCw, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { notificationsApi } from '@/lib/api';

type NotificationType = 'LOW_STOCK' | 'STOCK_TRANSFER' | 'NEW_SALE' | 'SALE' | 'SYSTEM' | 'INFO';

type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  titleAr?: string;
  message: string;
  messageAr?: string;
  isRead: boolean;
  createdAt: string;
  data?: {
    action?: string;
    entity?: string;
    kind?: 'OFFER' | 'PROMO_CODE' | 'ANNOUNCEMENT' | string;
    code?: string | null;
    discountPercent?: number | null;
    targetUrl?: string | null;
    orderId?: string | null;
    status?: string | null;
    [key: string]: any;
  } | null;
};

type FilterKey = 'all' | 'offers' | 'orders' | 'system' | 'unread';

const TYPE_META: Record<string, { label: string; icon: any; badge: string }> = {
  OFFER: { label: 'عرض', icon: Tag, badge: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  PROMO_CODE: { label: 'كود خصم', icon: Copy, badge: 'bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300' },
  ANNOUNCEMENT: { label: 'إعلان', icon: Bell, badge: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300' },
  ORDER: { label: 'طلب', icon: ShoppingBag, badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
  SYSTEM: { label: 'نظام', icon: Bell, badge: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' },
};

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const m = Math.floor(diff / 60000);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (d > 0) return `منذ ${d} ${d === 1 ? 'يوم' : 'أيام'}`;
  if (h > 0) return `منذ ${h} ${h === 1 ? 'ساعة' : 'ساعات'}`;
  if (m > 0) return `منذ ${m} دقيقة`;
  return 'الآن';
}

function detectGroup(notification: NotificationItem) {
  const kind = notification.data?.kind?.toUpperCase?.();
  if (kind === 'OFFER' || kind === 'PROMO_CODE' || kind === 'ANNOUNCEMENT') return kind;
  if (notification.data?.orderId || notification.data?.event?.includes('ORDER')) return 'ORDER';
  return notification.type === 'SYSTEM' ? 'SYSTEM' : 'ANNOUNCEMENT';
}

export function NotificationsInbox() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>('all');

  const load = async () => {
    setLoading(true);
    try {
      const res: any = await notificationsApi.list({ limit: 100 });
      setNotifications(Array.isArray(res?.data) ? res.data : []);
    } catch (error: any) {
      toast.error(error?.message || 'فشل تحميل الإشعارات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    try {
      await notificationsApi.markRead(id);
      setNotifications((prev) => prev.map((item) => (item.id === id ? { ...item, isRead: true } : item)));
    } catch {
      toast.error('تعذر تحديث الإشعار');
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await notificationsApi.delete(id);
      setNotifications((prev) => prev.filter((item) => item.id !== id));
    } catch {
      toast.error('تعذر حذف الإشعار');
    }
  };

  const markAllRead = async () => {
    try {
      await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      toast.success('تمت قراءة جميع الإشعارات');
    } catch {
      toast.error('تعذر تنفيذ العملية');
    }
  };

  const copyCode = async (code?: string | null) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast.success('تم نسخ الكود');
    } catch {
      toast.error('تعذر النسخ');
    }
  };

  const openLink = (url?: string | null) => {
    if (!url) return;
    const destination = url.startsWith('/') && !url.startsWith('//')
      ? new URL(url, window.location.origin)
      : (() => { try { return new URL(url); } catch { return null; } })();
    if (!destination || !['https:', 'http:'].includes(destination.protocol)) return;
    window.open(destination.toString(), '_blank', 'noopener,noreferrer');
  };

  const enriched = useMemo(() => {
    return notifications.map((item) => ({
      ...item,
      group: detectGroup(item),
    }));
  }, [notifications]);

  const filtered = useMemo(() => {
    switch (filter) {
      case 'offers':
        return enriched.filter((item) => item.group === 'OFFER' || item.group === 'PROMO_CODE');
      case 'orders':
        return enriched.filter((item) => item.group === 'ORDER');
      case 'system':
        return enriched.filter((item) => item.group === 'SYSTEM' || item.group === 'ANNOUNCEMENT');
      case 'unread':
        return enriched.filter((item) => !item.isRead);
      default:
        return enriched;
    }
  }, [enriched, filter]);

  const unreadCount = notifications.filter((item) => !item.isRead).length;
  const offerCount = enriched.filter((item) => item.group === 'OFFER' || item.group === 'PROMO_CODE').length;
  const orderCount = enriched.filter((item) => item.group === 'ORDER').length;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <section className="overflow-hidden rounded-[28px] border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="border-b border-gray-100 p-5 dark:border-gray-800">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                <Inbox size={14} />
                إشعارات المتجر
              </div>
              <h1 className="mt-3 text-2xl font-black text-gray-900 dark:text-white">تابع العروض والكودات وتحديثات الطلب</h1>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                هنا تظهر الرسائل التي تخص العميل فقط، مثل الخصومات، الأكواد، وحالة الطلب.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {unreadCount > 0 && (
                <button onClick={markAllRead} className="btn-brand inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold">
                  <CheckCheck size={16} />
                  تعليم الكل كمقروء
                </button>
              )}
              <button onClick={load} className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200 dark:hover:bg-gray-800">
                <RefreshCw size={16} />
                تحديث
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-3 p-5 md:grid-cols-3">
          <div className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-800">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
              <Bell size={15} className="text-brand-500" />
              الإجمالي
            </div>
            <p className="mt-2 text-2xl font-black text-gray-900 dark:text-white">{notifications.length}</p>
          </div>
          <div className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-800">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
              <Tag size={15} className="text-amber-500" />
              العروض والكودات
            </div>
            <p className="mt-2 text-2xl font-black text-gray-900 dark:text-white">{offerCount}</p>
          </div>
          <div className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-800">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
              <ShoppingBag size={15} className="text-emerald-500" />
              تحديثات الطلب
            </div>
            <p className="mt-2 text-2xl font-black text-gray-900 dark:text-white">{orderCount}</p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-2 rounded-[24px] border border-gray-200 bg-white p-2 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        {([
          ['all', 'الكل'],
          ['offers', 'العروض'],
          ['orders', 'الطلبات'],
          ['system', 'النظام'],
          ['unread', 'غير المقروء'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={cn(
              'rounded-2xl px-4 py-2.5 text-sm font-semibold transition-colors',
              filter === key ? 'bg-brand-500 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {loading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="animate-pulse rounded-[22px] border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
              <div className="flex gap-4">
                <div className="h-11 w-11 rounded-2xl bg-gray-100 dark:bg-gray-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-48 rounded bg-gray-100 dark:bg-gray-800" />
                  <div className="h-3 w-full rounded bg-gray-100 dark:bg-gray-800" />
                  <div className="h-3 w-3/4 rounded bg-gray-100 dark:bg-gray-800" />
                </div>
              </div>
            </div>
          ))
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[24px] border border-dashed border-gray-300 bg-white py-20 text-center shadow-sm dark:border-gray-700 dark:bg-gray-900">
            <BellOff size={54} className="mb-4 text-gray-300 dark:text-gray-600" />
            <p className="text-lg font-black text-gray-700 dark:text-gray-200">لا توجد إشعارات</p>
            <p className="mt-1 text-sm text-gray-500">ستظهر هنا العروض، الأكواد، وتحديثات الطلبات القادمة.</p>
          </div>
        ) : (
          filtered.map((notification) => {
            const group = notification.group;
            const meta = TYPE_META[group] || TYPE_META.ANNOUNCEMENT;
            const Icon = meta.icon;
            const code = notification.data?.code;
            const discountPercent = notification.data?.discountPercent;

            return (
              <article
                key={notification.id}
                className={cn(
                  'rounded-[22px] border bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md dark:bg-gray-900',
                  notification.isRead ? 'border-gray-200 dark:border-gray-800' : 'border-brand-200 bg-brand-50/60 dark:border-brand-900 dark:bg-brand-950/20',
                )}
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-gray-100 dark:bg-gray-800">
                    <Icon size={18} className="text-gray-600 dark:text-gray-300" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-bold text-gray-900 dark:text-white">{notification.titleAr || notification.title}</h2>
                          <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold', meta.badge)}>{meta.label}</span>
                          {!notification.isRead && <span className="h-2.5 w-2.5 rounded-full bg-brand-500" />}
                        </div>
                        <p className="mt-1 text-sm leading-6 text-gray-500 dark:text-gray-400">{notification.messageAr || notification.message}</p>
                      </div>

                      <div className="flex items-center gap-2">
                        {!notification.isRead && (
                          <button
                            type="button"
                            onClick={() => markRead(notification.id)}
                            className="rounded-xl border border-brand-200 px-3 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50 dark:border-brand-900 dark:text-brand-300 dark:hover:bg-brand-950"
                          >
                            <span className="flex items-center gap-1">
                              <Check size={12} />
                              مقروء
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteNotification(notification.id)}
                          className="rounded-xl p-2 text-gray-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950"
                          aria-label="حذف الإشعار"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {code ? (
                        <button
                          type="button"
                          onClick={() => copyCode(code)}
                          className="inline-flex items-center gap-2 rounded-2xl border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-700 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
                        >
                          <Copy size={14} />
                          {code}
                        </button>
                      ) : null}
                      {typeof discountPercent === 'number' ? (
                        <span className="rounded-2xl bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          خصم {discountPercent}%
                        </span>
                      ) : null}
                      {notification.data?.targetUrl ? (
                        <button
                          type="button"
                          onClick={() => openLink(notification.data?.targetUrl)}
                          className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200 dark:hover:bg-gray-800"
                        >
                          <ExternalLink size={14} />
                          فتح العرض
                        </button>
                      ) : null}
                    </div>

                    <div className="mt-3 flex items-center gap-2 text-xs text-gray-400">
                      <span>{timeAgo(notification.createdAt)}</span>
                      {notification.data?.orderId ? (
                        <>
                          <span className="h-1 w-1 rounded-full bg-gray-300" />
                          <span>تحديث الطلب</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
