'use client';

import { useEffect, useMemo, useState, useRef } from 'react';
import toast from 'react-hot-toast';
import { formatCurrency, formatDate, getPaymentMethodLabel } from '@/lib/utils';
import { useSettingsStore } from '@/stores/settings.store';
import { isAppleMobileDevice, printReceiptInSystemDialog, thermalPrinter, type ReceiptData } from '@/lib/printing';
import { Loader2, Search, Eye, CheckCircle2, XCircle, Download, Image as ImageIcon, ClipboardList, Filter, Copy, ChevronRight, Printer } from 'lucide-react';
import { cn } from '@/lib/utils';

type ShopOrder = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  customerAddress?: string | null;
  paymentMethod: string;
  status: string;
  paymentReviewStatus: string;
  subtotalBeforeInstallment: number;
  installmentPercentage: number;
  installmentAmount: number;
  totalAfterInstallment: number;
  discountAmount: number;
  promoCode?: string | null;
  promoDiscountAmount?: number;
  taxAmount: number;
  totalAmount: number;
  notes?: string | null;
  reviewerNotes?: string | null;
  paymentReceiptImages?: Array<{ path?: string; publicUrl?: string; url?: string; name?: string; contentType?: string }>;
  createdAt: string;
  items: Array<{
    id: string;
    name: string;
    nameAr?: string | null;
    quantity: number;
    unitPrice: number;
    totalAmount: number;
  }>;
  branch?: { id: string; name: string; nameAr?: string | null } | null;
  customer?: { id: string; name: string; nameAr?: string | null; email?: string | null; phone?: string | null } | null;
  reviewer?: { id: string; firstName: string; lastName: string } | null;
};

const statusColors: Record<string, string> = {
  PENDING_PAYMENT_REVIEW: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  PAYMENT_REVIEWED: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  APPROVED: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  REJECTED: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
  CANCELLED: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
};

const stageLabels: Record<string, string> = {
  PENDING_PAYMENT_REVIEW: 'مراجعة الدفع',
  PAYMENT_REVIEWED: 'تمت المراجعة',
  APPROVED: 'تم القبول',
  REJECTED: 'مرفوض',
  CANCELLED: 'ملغي',
};

const deliveryStageLabels: Record<string, string> = {
  CREATED: 'تم إنشاء الطلب',
  PREPARING: 'تم تجهيز الطلب',
  IN_TRANSIT: 'الطلب في الطريق',
  DELIVERED: 'تم تسليم الطلب',
};

const deliveryStages = ['CREATED', 'PREPARING', 'IN_TRANSIT', 'DELIVERED'] as const;

function receiptUrl(image: any) {
  return image?.publicUrl || image?.url || '';
}

function getDeliveryStage(order: ShopOrder) {
  const stageText = `${order.reviewerNotes || ''}`.toLowerCase();
  if (stageText.includes('delivered') || stageText.includes('تم تسليم')) return 'DELIVERED';
  if (stageText.includes('in transit') || stageText.includes('في الطريق')) return 'IN_TRANSIT';
  if (order.status === 'PAYMENT_REVIEWED' || order.status === 'APPROVED' || stageText.includes('prepare') || stageText.includes('تجهيز')) return 'PREPARING';
  return 'CREATED';
}

export default function AppOrdersPage() {
  const { currency, cashierPrinter } = useSettingsStore();
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [reviewStatus, setReviewStatus] = useState('');
  const [selected, setSelected] = useState<ShopOrder | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [notes, setNotes] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<'approve' | 'reject' | 'reviewed' | 'cancel' | 'prepare' | 'in_transit' | 'deliver' | null>(null);
  const [printingOrderId, setPrintingOrderId] = useState<string | null>(null);
  const dragRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const startYRef = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (status) params.set('status', status);
      if (reviewStatus) params.set('reviewStatus', reviewStatus);
      const res = await fetch(`/api/app-orders?${params.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'تعذر تحميل الطلبات');
      const loadedOrders = Array.isArray(json?.data) ? json.data : json?.data?.data || [];
      setOrders(loadedOrders);
    } catch (error: any) {
      toast.error(error?.message || 'تعذر تحميل الطلبات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const filteredOrders = useMemo(() => orders, [orders]);

  const applyOrderUpdate = (updatedOrder: ShopOrder) => {
    setOrders((current) => current.map((order) => (order.id === updatedOrder.id ? { ...order, ...updatedOrder } : order)));
    setSelected((current) => (current?.id === updatedOrder.id ? { ...current, ...updatedOrder } : current));
  };

  async function fetchSingleOrder(orderId: string) {
    try {
      const res = await fetch(`/api/app-orders/${orderId}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'تعذر جلب الطلب');
      return json?.data || json;
    } catch (err) {
      return null;
    }
  }

  const handleAction = async (orderId: string, action: 'approve' | 'reject') => {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/app-orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, notes: notes.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'تعذر تحديث الطلب');
      toast.success(action === 'approve' ? 'تم قبول الطلب' : 'تم رفض الطلب');
      setNotes('');
      const updatedOrder = json?.data || json;
      if (updatedOrder?.id) {
        // apply optimistic update then reconcile with fresh data from server
        applyOrderUpdate(updatedOrder);
        const fresh = await fetchSingleOrder(orderId);
        if (fresh && fresh.id) applyOrderUpdate(fresh as ShopOrder);
      }
      await loadOrders();
    } catch (error: any) {
      toast.error(error?.message || 'تعذر تحديث الطلب');
    } finally {
      setActionLoading(false);
    }
  };

  const openReceipt = (url: string) => {
    if (!url) return;
    setPreviewImage(url);
  };

  const startDrag = (y: number | null, skipScrollCheck = false) => {
    // start only if inner content is scrolled to top (so we don't interfere with scrolling)
    if (!skipScrollCheck && contentRef.current && contentRef.current.scrollTop > 0) {
      startYRef.current = null;
      return;
    }
    startYRef.current = y;
    setIsDragging(true);
  };

  const moveDrag = (y: number | null) => {
    if (startYRef.current == null || y == null) return;
    const delta = y - startYRef.current;
    if (delta > 0) setDragY(delta);
  };

  const endDrag = () => {
    setIsDragging(false);
    if (dragY > 120) {
      setSelected(null);
    }
    setDragY(0);
    startYRef.current = null;
  };

  const onTouchStart = (e: React.TouchEvent) => startDrag(e.touches?.[0]?.clientY ?? null);
  const onTouchMove = (e: React.TouchEvent) => moveDrag(e.touches?.[0]?.clientY ?? null);
  const onTouchEnd = () => endDrag();

  // Pointer events for desktop dragging
  const onPointerDown = (e: React.PointerEvent) => {
    // only left mouse or touch
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // set pointer capture to continue receiving events
    try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch {}
    startDrag(e.clientY ?? null);
  };
  const onPointerMove = (e: React.PointerEvent) => moveDrag(e.clientY ?? null);
  const onPointerUp = (e: React.PointerEvent) => {
    try { (e.target as Element).releasePointerCapture?.(e.pointerId); } catch {}
    endDrag();
  };

  const closePreview = () => setPreviewImage(null);

  const copyOrderNumber = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success('تم نسخ كود الطلب');
    } catch {
      toast.error('تعذر النسخ');
    }
  };

  const handlePrintReceipt = async (order: ShopOrder) => {
    try {
      setPrintingOrderId(order.id);
      const receiptData: ReceiptData = {
        storeName: 'أولاد أيمن',
        storeNameAr: 'أولاد أيمن للأدوات المنزلية',
        storeAddress: order.branch?.nameAr || order.branch?.name || 'الفرع الرئيسي',
        invoiceNumber: order.orderNumber,
        date: new Date(order.createdAt).toLocaleString('ar-EG'),
        cashierName: 'لوحة التحكم',
        branchName: order.branch?.nameAr || order.branch?.name,
        items: (order.items || []).map((item) => ({
          name: item.name,
          nameAr: item.nameAr || item.name,
          quantity: Number(item.quantity || 1),
          unitPrice: Number(item.unitPrice || 0),
          total: Number(item.totalAmount || 0),
        })),
        subtotal: Number(order.subtotalBeforeInstallment || order.totalAmount || order.totalAfterInstallment || 0),
        discountAmount: Number(order.discountAmount || 0),
        taxAmount: Number(order.taxAmount || 0),
        total: Number(order.totalAmount || order.totalAfterInstallment || 0),
        paidAmount: Number(order.totalAmount || order.totalAfterInstallment || 0),
        changeAmount: 0,
        paymentMethod: getPaymentMethodLabel(order.paymentMethod),
        customerName: order.customerName || undefined,
        customerPhone: order.customerPhone || undefined,
        qrData: order.orderNumber,
        footer: 'شكراً لشرائك من أولاد أيمن',
        currency: currency || 'EGP',
      };
      const result = isAppleMobileDevice()
        ? printReceiptInSystemDialog(receiptData, cashierPrinter.paperWidth)
        : await thermalPrinter.printReceipt(receiptData, cashierPrinter);
      if (result.ok) {
        toast.success(result.message);
      } else {
        toast.error(result.message || 'تعذر طباعة الفاتورة');
      }
    } catch (error: any) {
      toast.error(error?.message || 'تعذر طباعة الفاتورة');
    } finally {
      setPrintingOrderId(null);
    }
  };

  const submitStage = async (orderId: string, action: 'approve' | 'reject' | 'reviewed' | 'cancel' | 'prepare' | 'in_transit' | 'deliver') => {
    try {
      setActionMode(action);
      setActionLoading(true);
      const res = await fetch(`/api/app-orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, notes: notes.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'تعذر تحديث الطلب');
      toast.success(action === 'approve' ? 'تم قبول الطلب' : action === 'reject' ? 'تم رفض الطلب' : 'تم تحديث الحالة');
      setNotes('');
      const updatedOrder = json?.data || json;
      if (updatedOrder?.id) {
        applyOrderUpdate(updatedOrder);
        const fresh = await fetchSingleOrder(orderId);
        if (fresh && fresh.id) applyOrderUpdate(fresh as ShopOrder);
      }
      await loadOrders();
    } catch (error: any) {
      toast.error(error?.message || 'تعذر تحديث الطلب');
    } finally {
      setActionLoading(false);
      setActionMode(null);
    }
  };

  const currentDeliveryStage = selected ? getDeliveryStage(selected) : 'CREATED';

  const editCustomerDetails = async (order: ShopOrder) => {
    const customerName = window.prompt('اسم العميل', order.customerName);
    if (customerName === null) return;
    const customerPhone = window.prompt('رقم الهاتف', order.customerPhone || '') ?? (order.customerPhone || '');
    const customerAddress = window.prompt('عنوان التوصيل', order.customerAddress || '') ?? (order.customerAddress || '');
    try {
      setActionLoading(true);
      const res = await fetch(`/api/app-orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_contact', customerName, customerPhone, customerAddress }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'تعذر تحديث بيانات العميل');
      applyOrderUpdate(json?.data || json);
      toast.success('تم تحديث بيانات العميل');
    } catch (error: any) {
      toast.error(error?.message || 'تعذر تحديث بيانات العميل');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white">طلبات التطبيق</h1>
          <p className="text-sm text-gray-500">طلبات المتجر الإلكتروني وإيصالات الدفع والتحقق اليدوي</p>
        </div>
        <button onClick={loadOrders} className="btn-ghost flex items-center gap-2 border border-gray-200 dark:border-gray-800">
          <ClipboardList size={16} />
          تحديث
        </button>
      </div>

      <div className="rounded-[20px] border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="grid gap-3 lg:grid-cols-[1fr_220px_220px_180px]">
          <div className="relative">
            <Search size={16} className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث برقم الطلب أو اسم العميل"
              className="input pe-10"
            />
          </div>
          <div className="relative">
            <Filter size={16} className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="input pe-10">
              <option value="">كل الحالات</option>
              <option value="PENDING_PAYMENT_REVIEW">بانتظار مراجعة الدفع</option>
              <option value="PAYMENT_REVIEWED">تمت مراجعة الدفع</option>
              <option value="APPROVED">مقبول</option>
              <option value="REJECTED">مرفوض</option>
              <option value="CANCELLED">ملغي</option>
            </select>
          </div>
          <div className="relative">
            <Filter size={16} className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <select value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value)} className="input pe-10">
              <option value="">كل مراجعات الدفع</option>
              <option value="PENDING_PAYMENT_REVIEW">قيد المراجعة</option>
              <option value="APPROVED">تمت الموافقة</option>
              <option value="REJECTED">مرفوض</option>
            </select>
          </div>
          <button onClick={loadOrders} className="btn-brand flex items-center justify-center gap-2">
            <Search size={16} />
            بحث
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-[20px] border border-gray-200 bg-white p-10 text-center shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <Loader2 className="mx-auto animate-spin text-brand-500" size={24} />
          <p className="mt-3 text-sm text-gray-500">جارٍ تحميل الطلبات...</p>
        </div>
      ) : filteredOrders.length ? (
        <div className="overflow-hidden rounded-[20px] border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="overflow-x-auto">
            <table className="min-w-[820px] divide-y divide-gray-100 dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-gray-800/60">
                <tr className="text-start text-xs font-bold uppercase tracking-wide text-gray-500">
                  <th className="px-4 py-3">رقم الطلب</th>
                  <th className="px-4 py-3">العميل</th>
                  <th className="px-4 py-3">المنتجات</th>
                  <th className="px-4 py-3">الإجمالي</th>
                  <th className="px-4 py-3">طريقة الدفع</th>
                  <th className="px-4 py-3">الحالة</th>
                  <th className="px-4 py-3">التاريخ</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/50">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <p className="font-black text-gray-900 dark:text-white">{order.orderNumber}</p>
                        <button onClick={() => copyOrderNumber(order.orderNumber)} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800" aria-label="نسخ كود الطلب">
                          <Copy size={13} />
                        </button>
                      </div>
                      <p className="text-xs text-gray-400">{order.paymentReviewStatus}</p>
                      <p className="mt-1 text-[11px] font-semibold text-brand-600 dark:text-brand-300">{deliveryStageLabels[getDeliveryStage(order)]}</p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-gray-900 dark:text-white">{order.customerName}</p>
                      <p className="text-xs text-gray-400">{order.customerEmail}</p>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-300">{order.items.length} منتج</td>
                    <td className="px-4 py-4 font-black text-gray-900 dark:text-white">{formatCurrency(order.totalAmount, currency)}</td>
                    <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-300">{getPaymentMethodLabel(order.paymentMethod)}</td>
                    <td className="px-4 py-4">
                      <span className={cn('rounded-full px-3 py-1 text-xs font-bold', statusColors[order.status] || statusColors.PENDING_PAYMENT_REVIEW)}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500">{formatDate(order.createdAt)}</td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <button onClick={() => setSelected(order)} className="btn-ghost flex items-center gap-2 border border-gray-200 dark:border-gray-800">
                          <Eye size={16} />
                          عرض
                        </button>
                        {order.paymentReceiptImages?.length ? (
                          <>
                            <button onClick={() => openReceipt(receiptUrl(order.paymentReceiptImages?.[0]))} className="btn-ghost flex items-center gap-2 border border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-900 dark:bg-brand-950 dark:text-brand-300">
                              <ImageIcon size={16} />
                              الإيصال
                            </button>
                            <a href={receiptUrl(order.paymentReceiptImages?.[0])} download className="btn-ghost flex items-center gap-2 border border-gray-200 dark:border-gray-800">
                              <Download size={16} />
                              تنزيل
                            </a>
                          </>
                        ) : null}
                        <button onClick={() => handlePrintReceipt(order)} disabled={printingOrderId === order.id} className="btn-ghost flex items-center gap-2 border border-emerald-200 bg-emerald-50 text-emerald-700 disabled:opacity-60 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
                          {printingOrderId === order.id ? <Loader2 size={16} className="animate-spin" /> : <Printer size={16} />}
                          طباعة
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-[20px] border border-dashed border-gray-300 bg-white p-12 text-center dark:border-gray-800 dark:bg-gray-900">
          <p className="text-sm font-semibold text-gray-500">لا توجد طلبات مطابقة</p>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm touch-pan-y">
          <div className="my-4 flex max-h-[calc(100dvh-2rem)] w-full max-w-5xl flex-col overflow-hidden rounded-[20px] border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-900 overscroll-contain touch-pan-y">
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-800">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-black text-gray-900 dark:text-white">{selected.orderNumber}</h2>
                  <button onClick={() => copyOrderNumber(selected.orderNumber)} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800" aria-label="نسخ كود الطلب">
                    <Copy size={13} />
                  </button>
                </div>
                <p className="text-xs text-gray-500">{selected.customerName}</p>
              </div>
              <button onClick={() => setSelected(null)} className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800">
                ×
              </button>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_380px]">
              <div ref={contentRef} className="min-h-0 overflow-y-auto p-5 overscroll-contain">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-800">
                    <p className="text-xs text-gray-400">العميل</p>
                    <p className="mt-1 font-bold text-gray-900 dark:text-white">{selected.customerName}</p>
                    <p className="text-xs text-gray-500">{selected.customerEmail}</p>
                    {selected.customerPhone ? <p className="text-xs text-gray-500" dir="ltr">{selected.customerPhone}</p> : null}
                    {selected.customerAddress ? <p className="mt-2 text-xs leading-6 text-gray-500">{selected.customerAddress}</p> : null}
                  </div>
                  <div className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-800">
                    <p className="text-xs text-gray-400">الحالة / الدفع</p>
                    <p className="mt-1 font-bold text-gray-900 dark:text-white">{selected.status}</p>
                    <p className="text-xs text-gray-500">{getPaymentMethodLabel(selected.paymentMethod)}</p>
                    {selected.promoCode ? (
                      <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-300">
                        كود الخصم: {selected.promoCode}
                        {selected.promoDiscountAmount ? ` - ${formatCurrency(selected.promoDiscountAmount, currency)}` : ''}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs text-gray-400">حالة التسليم</p>
                      <p className="text-sm font-bold text-gray-900 dark:text-white">{deliveryStageLabels[currentDeliveryStage]}</p>
                    </div>
                    <span className={cn('rounded-full px-3 py-1 text-xs font-bold', statusColors[selected.status] || statusColors.PENDING_PAYMENT_REVIEW)}>
                      {selected.status}
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                    {deliveryStages.map((stage, index) => {
                      const currentStage = currentDeliveryStage;
                      const isActive = deliveryStages.indexOf(currentStage) >= index;
                      return (
                        <div key={stage} className={cn('rounded-2xl border px-3 py-2 text-xs font-semibold', isActive ? 'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-900 dark:bg-brand-950 dark:text-brand-300' : 'border-gray-200 bg-gray-50 text-gray-500 dark:border-gray-800 dark:bg-gray-800')}>
                          <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] font-black shadow-sm dark:bg-gray-900">
                              {index + 1}
                            </span>
                            <span>{deliveryStageLabels[stage]}</span>
                            {currentStage === stage ? <ChevronRight size={13} className="ms-auto" /> : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => submitStage(selected.id, 'reviewed')}
                      disabled={actionLoading || selected.status === 'PAYMENT_REVIEWED' || deliveryStages.indexOf(currentDeliveryStage) >= deliveryStages.indexOf('PREPARING')}
                      className="rounded-2xl border border-brand-200 bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 transition-colors disabled:opacity-60 dark:border-brand-900 dark:bg-brand-950 dark:text-brand-300"
                    >
                      تمت المراجعة
                    </button>
                    <button
                      type="button"
                      onClick={() => submitStage(selected.id, 'in_transit')}
                      disabled={actionLoading || deliveryStages.indexOf(currentDeliveryStage) >= deliveryStages.indexOf('IN_TRANSIT')}
                      className="rounded-2xl border border-brand-200 bg-white px-3 py-2 text-sm font-semibold text-brand-700 transition-colors disabled:opacity-60 dark:border-brand-900 dark:bg-gray-900 dark:text-brand-300"
                    >
                      الطلب في الطريق
                    </button>
                    <button
                      type="button"
                      onClick={() => submitStage(selected.id, 'deliver')}
                      disabled={actionLoading || deliveryStages.indexOf(currentDeliveryStage) >= deliveryStages.indexOf('DELIVERED')}
                      className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 transition-colors disabled:opacity-60 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
                    >
                      تم تسليم الطلب
                    </button>
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                  <h3 className="mb-3 font-black text-gray-900 dark:text-white">المنتجات</h3>
                  <div className="space-y-3">
                    {selected.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between rounded-2xl bg-gray-50 px-4 py-3 dark:bg-gray-800">
                        <div>
                          <p className="font-semibold text-gray-900 dark:text-white">{item.nameAr || item.name}</p>
                          <p className="text-xs text-gray-500">{item.quantity} × {formatCurrency(item.unitPrice, currency)}</p>
                        </div>
                        <p className="font-black text-gray-900 dark:text-white">{formatCurrency(item.totalAmount, currency)}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5 grid gap-3 md:grid-cols-2">
                  <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                    <p className="text-xs text-gray-400">إجمالي قبل التقسيط</p>
                    <p className="mt-1 font-black text-gray-900 dark:text-white">{formatCurrency(selected.subtotalBeforeInstallment, currency)}</p>
                  </div>
                  <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                    <p className="text-xs text-gray-400">نسبة التقسيط</p>
                    <p className="mt-1 font-black text-gray-900 dark:text-white">{selected.installmentPercentage}%</p>
                  </div>
                  <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                    <p className="text-xs text-gray-400">قيمة التقسيط</p>
                    <p className="mt-1 font-black text-gray-900 dark:text-white">{formatCurrency(selected.installmentAmount, currency)}</p>
                  </div>
                  <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                    <p className="text-xs text-gray-400">خصم الكود</p>
                    <p className="mt-1 font-black text-gray-900 dark:text-white">{formatCurrency(selected.promoDiscountAmount || 0, currency)}</p>
                  </div>
                  <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                    <p className="text-xs text-gray-400">الإجمالي النهائي</p>
                    <p className="mt-1 font-black text-brand-600 dark:text-brand-300">{formatCurrency(selected.totalAfterInstallment, currency)}</p>
                  </div>
                </div>

                {selected.notes ? (
                  <div className="mt-5 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                    <p className="text-xs text-gray-400">ملاحظات العميل</p>
                    <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">{selected.notes}</p>
                  </div>
                ) : null}

                {selected.paymentReceiptImages?.length ? (
                  <div className="mt-5 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                    <h3 className="mb-3 font-black text-gray-900 dark:text-white">إيصالات الدفع</h3>
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                      {selected.paymentReceiptImages.map((image, index) => {
                        const url = receiptUrl(image);
                        return (
                          <button key={url || index} type="button" onClick={() => openReceipt(url)} className="overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-800">
                            <img src={url} alt={`receipt-${index + 1}`} className="h-32 w-full object-cover" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="min-h-0 overflow-y-auto border-t border-gray-100 bg-gray-50/70 p-5 dark:border-gray-800 dark:bg-gray-900/70 lg:border-t-0 lg:border-s">
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white p-4 shadow-sm dark:bg-gray-950">
                    <p className="text-xs text-gray-400">إجراءات المراجعة</p>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="ملاحظات للعميل أو للمتابعة"
                      className="input mt-3 min-h-28"
                    />
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      {selected.status === 'APPROVED' ? (
                        <>
                          <button
                            onClick={() => editCustomerDetails(selected)}
                            disabled={actionLoading}
                            className="flex items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-gray-700 disabled:opacity-60"
                          >
                            تعديل الطلب
                          </button>
                          <button
                            onClick={() => submitStage(selected.id, 'cancel')}
                            disabled={actionLoading}
                            className="flex items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-gray-700 disabled:opacity-60"
                          >
                            إلغاء
                          </button>
                          <button
                            onClick={() => toast.error('لا يدعم النظام تسجيل مرتجعات طلبات المتجر الإلكتروني حتى الآن')}
                            disabled={actionLoading}
                            className="flex items-center justify-center gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-700 disabled:opacity-60"
                          >
                            استرجاع
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => submitStage(selected.id, 'approve')}
                            disabled={actionLoading}
                            className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
                          >
                            {actionLoading && actionMode === 'approve' ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle2 size={16} />}
                            قبول
                          </button>
                          <button
                            onClick={() => submitStage(selected.id, 'reject')}
                            disabled={actionLoading}
                            className="flex items-center justify-center gap-2 rounded-2xl bg-red-500 px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
                          >
                            {actionLoading && actionMode === 'reject' ? <Loader2 className="animate-spin" size={16} /> : <XCircle size={16} />}
                            رفض
                          </button>
                        </>
                      )}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        onClick={() => submitStage(selected.id, 'reviewed')}
                        disabled={actionLoading}
                        className="flex items-center justify-center gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-700 disabled:opacity-60 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300"
                      >
                        {actionLoading && actionMode === 'reviewed' ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle2 size={16} />}
                        تمت المراجعة
                      </button>
                      <button
                        onClick={() => submitStage(selected.id, 'cancel')}
                        disabled={actionLoading}
                        className="flex items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-gray-700 disabled:opacity-60 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
                      >
                        {actionLoading && actionMode === 'cancel' ? <Loader2 className="animate-spin" size={16} /> : <XCircle size={16} />}
                        إلغاء
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white p-4 shadow-sm dark:bg-gray-950">
                    <p className="text-xs text-gray-400">بيانات إضافية</p>
                    <div className="mt-3 space-y-2 text-sm text-gray-600 dark:text-gray-300">
                      <p>طريقة الدفع: {getPaymentMethodLabel(selected.paymentMethod)}</p>
                      <p>الفرع: {selected.branch?.nameAr || selected.branch?.name || 'غير محدد'}</p>
                      <p>تاريخ الطلب: {formatDate(selected.createdAt)}</p>
                      {selected.reviewer ? <p>تمت المراجعة بواسطة: {selected.reviewer.firstName} {selected.reviewer.lastName}</p> : null}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {previewImage ? (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/80 p-4 touch-pan-y">
          <div className="my-4 max-h-[calc(100dvh-2rem)] w-full max-w-5xl overflow-hidden rounded-[20px] bg-white shadow-2xl dark:bg-gray-900 overscroll-contain touch-pan-y">
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-gray-800">
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">معاينة الإيصال</p>
              <div className="flex items-center gap-2">
                <a href={previewImage} download className="btn-ghost flex items-center gap-2 border border-gray-200 dark:border-gray-800">
                  <Download size={16} />
                  تنزيل
                </a>
                <button onClick={closePreview} className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800">
                  ×
                </button>
              </div>
            </div>
            <div className="bg-black p-3">
              <img src={previewImage} alt="preview" className="max-h-[80dvh] w-full object-contain" />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
