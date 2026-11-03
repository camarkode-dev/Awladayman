'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuthStore } from '@/stores/auth.store';
import { useSettingsStore } from '@/stores/settings.store';
import { cn, formatCurrency } from '@/lib/utils';
import { ProductImage } from '@/components/shop/product-image';
import { BellRing, Check, ClipboardList, Copy, Download, Eye, Home, Loader2, LogIn, Sparkles, Truck, Wallet } from 'lucide-react';
import toast from 'react-hot-toast';

const statusLabels: Record<string, string> = {
  PENDING_PAYMENT_REVIEW: 'بانتظار مراجعة الدفع',
  PAID: 'مدفوع',
  PROCESSING: 'قيد التجهيز',
  COMPLETED: 'مكتمل',
  REJECTED: 'مرفوض',
  CANCELED: 'ملغي',
};

const paymentLabels: Record<string, string> = {
  CASH: 'نقدي',
  INSTAPAY: 'إنستا باي',
  VODAFONE_CASH: 'فودافون كاش',
};

const stageLabels: Record<string, string> = {
  PENDING_PAYMENT_REVIEW: 'مراجعة الدفع',
  PAYMENT_REVIEWED: 'تمت المراجعة',
  APPROVED: 'مقبول',
  REJECTED: 'مرفوض',
  CANCELLED: 'ملغي',
};

const stageOrder = ['PENDING_PAYMENT_REVIEW', 'PAYMENT_REVIEWED', 'APPROVED'];

export function MyOrders() {
  const { user, initialize } = useAuthStore();
  const { currency } = useSettingsStore();
  const [orders, setOrders] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [previewReceipt, setPreviewReceipt] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);

  useEffect(() => {
    initialize(true);
  }, [initialize]);

  useEffect(() => {
    let active = true;

    const loadOrders = async () => {
      if (!user) {
        if (active) {
          setOrders([]);
          setUnauthorized(true);
          setLoading(false);
        }
        return;
      }

      if (active) setLoading(true);
      try {
        const res = await fetch('/api/shop/orders', { cache: 'no-store' });
        if (res.status === 401) {
          if (active) {
            setUnauthorized(true);
            setOrders([]);
          }
          return;
        }
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || 'تعذر تحميل الطلبات');
        if (active) {
          setUnauthorized(false);
          setOrders(json?.data?.data || json?.data || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    const loadNotifications = async () => {
      if (!user) {
        if (active) setNotifications([]);
        return;
      }

      try {
        const res = await fetch('/api/notifications?limit=6', { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        if (!active) return;
        const relevant = (json?.data || []).filter((item: any) => item.data?.event === 'SHOP_ORDER_STATUS_CHANGED');
        setNotifications(relevant.slice(0, 6));
      } catch {
        if (active) setNotifications([]);
      }
    };

    loadOrders();
    loadNotifications();

    return () => {
      active = false;
    };
  }, [user?.id, initialize]);

  const copyOrderCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success('تم نسخ كود الطلب');
    } catch {
      toast.error('تعذر النسخ');
    }
  };

  const visibleOrders = useMemo(() => orders, [orders]);

  const receiptUrl = (receipt: any) => receipt?.publicUrl || receipt?.url || '';
  const openReceiptPreview = (url: string) => url && setPreviewReceipt(url);

  return (
    <main className="min-h-dvh bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.95),_rgba(245,247,250,0.95))] p-4 text-gray-900 dark:bg-[radial-gradient(circle_at_top,_rgba(15,23,42,0.95),_rgba(2,6,23,1))] dark:text-white" dir="rtl">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="rounded-[28px] border border-gray-200 bg-white/90 p-5 shadow-sm backdrop-blur dark:border-gray-800 dark:bg-gray-900/90">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-700 shadow-sm dark:bg-brand-950 dark:text-brand-300">
                <Sparkles size={14} />
                الطلبات الشخصية
              </div>
              <h1 className="mt-3 text-2xl font-black">طلباتي</h1>
              <p className="mt-1 text-sm text-gray-500">تابع طلباتك من متجر أولاد أيمن والأحدث في حالة كل طلب.</p>
            </div>
            <Link href="/" className="btn-brand flex items-center gap-2 rounded-2xl px-4 py-2.5">
              <Home size={17} />
              المتجر
            </Link>
          </div>
        </header>

        {loading ? (
          <div className="flex min-h-64 items-center justify-center rounded-[20px] border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
            <Loader2 className="animate-spin text-brand-500" />
          </div>
        ) : unauthorized || !user ? (
          <div className="rounded-[24px] border border-gray-200 bg-white p-10 text-center shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <LogIn size={42} className="mx-auto mb-3 text-brand-500" />
            <h2 className="text-xl font-black">سجل الدخول لعرض طلباتك</h2>
            <p className="mt-2 text-sm text-gray-500">استخدم نفس الحساب الذي أتممت به الشراء.</p>
            <Link href="/" className="btn-brand mt-5 inline-flex items-center gap-2">
              العودة للمتجر
            </Link>
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-gray-300 bg-white p-12 text-center shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <ClipboardList size={44} className="mx-auto mb-3 text-gray-300" />
            <h2 className="text-lg font-black">لا توجد طلبات بعد</h2>
            <p className="mt-2 text-sm text-gray-500">ابدأ طلبك الأول من الكتالوج.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.length > 0 ? (
              <section className="rounded-[20px] border border-brand-200 bg-brand-50 p-4 shadow-sm dark:border-brand-900 dark:bg-brand-950/30">
                <div className="flex items-center gap-2">
                  <BellRing size={16} className="text-brand-600" />
                  <h2 className="text-sm font-black text-brand-700 dark:text-brand-300">تحديثات الطلبات</h2>
                </div>
                <div className="mt-3 space-y-2">
                  {notifications.map((item) => (
                    <div key={item.id} className="rounded-2xl border border-brand-200 bg-white/80 p-3 text-sm text-gray-700 shadow-sm dark:border-brand-900 dark:bg-gray-900/70 dark:text-gray-200">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold">{item.titleAr || item.title || 'تم تحديث الطلب'}</p>
                        <span className="text-[11px] text-gray-400">{item.createdAt ? new Date(item.createdAt).toLocaleString('ar-EG') : ''}</span>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-gray-500 dark:text-gray-400">{item.messageAr || item.message || 'تم تغيير حالة الطلب'}</p>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
            {visibleOrders.map((order) => (
              <article key={order.id} className="rounded-[24px] border border-gray-200 bg-white/90 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-gray-800 dark:bg-gray-900/90">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-sm font-black text-brand-600">{order.orderNumber}</p>
                      <button
                        type="button"
                        onClick={() => copyOrderCode(order.orderNumber)}
                        className="rounded-lg border border-gray-200 p-1.5 text-gray-400 transition-colors hover:bg-gray-50 hover:text-gray-700 dark:border-gray-800 dark:hover:bg-gray-800"
                        aria-label="نسخ كود الطلب"
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200"
                      >
                        <Eye size={13} />
                        عرض التفاصيل
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">{new Date(order.createdAt).toLocaleString('ar-EG')}</p>
                  </div>
                  <div className="text-end">
                    <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-600 dark:bg-brand-950 dark:text-brand-300">
                      {statusLabels[order.status] || order.status}
                    </span>
                    <p className="mt-2 text-lg font-black">{formatCurrency(order.totalAmount || order.totalAfterInstallment || 0, 'EGP')}</p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {(order.items || []).map((item: any) => (
                    <div key={item.id} className="flex items-center gap-3 rounded-2xl bg-gray-50 p-3 dark:bg-gray-800">
                      <ProductImage src={item.image} alt={item.nameAr || item.name} className="h-12 w-12 rounded-xl object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{item.nameAr || item.name}</p>
                        <p className="text-xs text-gray-500">الكمية: {item.quantity}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 text-xs text-gray-500">
                  <span className="rounded-full bg-gray-100 px-3 py-1 dark:bg-gray-800">الدفع: {paymentLabels[order.paymentMethod] || order.paymentMethod}</span>
                  {order.branch && <span className="rounded-full bg-gray-100 px-3 py-1 dark:bg-gray-800">الفرع: {order.branch.nameAr || order.branch.name}</span>}
                  <span className="rounded-full bg-gray-100 px-3 py-1 dark:bg-gray-800">مرحلة الطلب: {stageLabels[order.status] || order.status}</span>
                </div>

                {order.paymentReceiptImages?.length ? (
                  <div className="mt-4 rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-3 dark:border-gray-800 dark:bg-gray-800/70">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Wallet size={14} className="text-brand-500" />
                        <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">إيصال الدفع</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => openReceiptPreview(receiptUrl(order.paymentReceiptImages?.[0]))} className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200">
                          فتح الإيصال
                        </button>
                        <a href={receiptUrl(order.paymentReceiptImages?.[0])} download className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700 dark:border-brand-900 dark:bg-brand-950 dark:text-brand-300">
                          <span className="flex items-center gap-1"><Download size={12} /> تنزيل</span>
                        </a>
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  {stageOrder.map((stage, index) => {
                    const isActive = stageOrder.indexOf(order.status) >= index && order.status !== 'REJECTED' && order.status !== 'CANCELLED';
                    return (
                      <div
                        key={stage}
                        className={cn(
                          'rounded-2xl border px-3 py-2 text-xs font-semibold',
                          isActive
                            ? 'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-900 dark:bg-brand-950 dark:text-brand-300'
                            : 'border-gray-200 bg-gray-50 text-gray-500 dark:border-gray-800 dark:bg-gray-800',
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] font-black shadow-sm dark:bg-gray-900">
                            {index + 1}
                          </span>
                          <span>{stageLabels[stage]}</span>
                          {order.status === stage ? <Check size={13} className="ms-auto" /> : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {selectedOrder ? (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm touch-pan-y">
          <div className="my-4 flex max-h-[calc(100dvh-2rem)] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-900 touch-pan-y">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-800">
              <div>
                <p className="text-sm font-black text-gray-900 dark:text-white">تفاصيل الطلب</p>
                <p className="text-xs text-gray-500">{selectedOrder.orderNumber}</p>
              </div>
              <button type="button" onClick={() => setSelectedOrder(null)} className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800">×</button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-5 overscroll-contain">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/70">
                  <p className="text-xs text-gray-400">العميل</p>
                  <p className="mt-1 font-black text-gray-900 dark:text-white">{selectedOrder.customerName || user?.email}</p>
                  <p className="text-xs text-gray-500">{selectedOrder.customerEmail || user?.email}</p>
                </div>
                <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/70">
                  <p className="text-xs text-gray-400">الحالة</p>
                  <p className="mt-1 font-black text-gray-900 dark:text-white">{stageLabels[selectedOrder.status] || selectedOrder.status}</p>
                  <p className="text-xs text-gray-500">{paymentLabels[selectedOrder.paymentMethod] || selectedOrder.paymentMethod}</p>
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-black text-gray-900 dark:text-white">المنتجات</p>
                    <p className="text-xs text-gray-500">يمكنك مراجعة تفاصيل الطلب والإيصال هنا.</p>
                  </div>
                  <div className="flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                    <Truck size={13} />
                    {stageLabels[selectedOrder.status] || selectedOrder.status}
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  {(selectedOrder.items || []).map((item: any) => (
                    <div key={item.id} className="flex items-center justify-between rounded-2xl bg-gray-50 px-3 py-3 dark:bg-gray-800">
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">{item.nameAr || item.name}</p>
                        <p className="text-xs text-gray-500">الكمية: {item.quantity}</p>
                      </div>
                      <p className="font-black text-gray-900 dark:text-white">{formatCurrency(item.totalAmount || 0, currency)}</p>
                    </div>
                  ))}
                </div>
              </div>

              {selectedOrder.paymentReceiptImages?.length ? (
                <div className="mt-4 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-black text-gray-900 dark:text-white">إيصال الدفع</p>
                      <p className="text-xs text-gray-500">يمكنك فتح الصورة أو تنزيلها مباشرة.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => openReceiptPreview(receiptUrl(selectedOrder.paymentReceiptImages?.[0]))} className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200">فتح الإيصال</button>
                      <a href={receiptUrl(selectedOrder.paymentReceiptImages?.[0])} download className="rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 dark:border-brand-900 dark:bg-brand-950 dark:text-brand-300">تنزيل</a>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {previewReceipt ? (
        <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm touch-pan-y">
          <div className="my-4 max-h-[calc(100dvh-2rem)] w-full max-w-5xl overflow-hidden rounded-[28px] bg-white shadow-2xl dark:bg-gray-900 touch-pan-y">
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-gray-800">
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">معاينة الإيصال</p>
              <div className="flex items-center gap-2">
                <a href={previewReceipt} download className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200">تنزيل</a>
                <button type="button" onClick={() => setPreviewReceipt(null)} className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800">×</button>
              </div>
            </div>
            <div className="bg-black p-3">
              <img src={previewReceipt} alt="receipt preview" className="max-h-[80dvh] w-full object-contain" />
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
