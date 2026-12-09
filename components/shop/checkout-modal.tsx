'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { formatCurrency, cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useShopStore, type ShopCartItem } from '@/stores/shop.store';
import { CheckCircle2, Camera, Copy, CreditCard, Landmark, Loader2, Minus, Plus, Smartphone, Trash2, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useScrollLock } from '@/components/common/use-scroll-lock';
import { ProductImage } from '@/components/shop/product-image';

type PaymentMethod = 'CASH' | 'INSTAPAY' | 'VODAFONE_CASH';
type TransferPaymentMethod = Exclude<PaymentMethod, 'CASH'>;

type ReceiptFileItem = {
  id: string;
  file: File;
  previewUrl: string;
};

type CheckoutModalProps = {
  open: boolean;
  onClose: () => void;
  onSuccess?: (order: any) => void;
  currency: string;
  shopSettings?: {
    name?: string;
    nameAr?: string | null;
    phone?: string | null;
    invoiceSettings?: {
      paymentName?: string | null;
      paymentPhone?: string | null;
      paymentEmail?: string | null;
      qrOneLabel?: string | null;
      qrOneValue?: string | null;
      qrTwoLabel?: string | null;
      qrTwoValue?: string | null;
    } | null;
  };
};

const TRANSFER_METHODS: TransferPaymentMethod[] = ['INSTAPAY', 'VODAFONE_CASH'];
const MAX_RECEIPT_TOTAL_BYTES = 4 * 1024 * 1024;

function sanitizeFiles(files: FileList | File[]) {
  let totalSize = 0;
  return Array.from(files).filter((file) => {
    if (!file.type.startsWith('image/')) return false;
    totalSize += file.size;
    return totalSize <= MAX_RECEIPT_TOTAL_BYTES;
  });
}

export function CheckoutModal({ open, onClose, onSuccess, currency, shopSettings }: CheckoutModalProps) {
  const { user } = useAuthStore();
  const { cart, updateQuantity, removeItem, clearCart } = useShopStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const submitLockRef = useRef(false);
  const requestIdRef = useRef('');
  const [submitting, setSubmitting] = useState(false);
  const [customerName, setCustomerName] = useState(user ? `${user.firstName} ${user.lastName}`.trim() : '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [receiptFiles, setReceiptFiles] = useState<ReceiptFileItem[]>([]);
  const [promoCode, setPromoCode] = useState('');
  const [promoStatus, setPromoStatus] = useState<'idle' | 'checking' | 'valid' | 'expired' | 'invalid'>('idle');
  const [promoMessage, setPromoMessage] = useState('');
  const [promoDiscountPercent, setPromoDiscountPercent] = useState(0);
  const [promoExpiresAt, setPromoExpiresAt] = useState('');

  useScrollLock({ enabled: open });

  const grossSubtotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const reference = item.compareAtPrice && item.compareAtPrice > item.price ? item.compareAtPrice : item.price;
        return sum + reference * item.quantity;
      }, 0),
    [cart],
  );
  const discountAmount = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const reference = item.compareAtPrice && item.compareAtPrice > item.price ? item.compareAtPrice : item.price;
        return sum + Math.max(0, (reference - item.price) * item.quantity);
      }, 0),
    [cart],
  );
  const taxAmount = useMemo(
    () => cart.reduce((sum, item) => sum + ((item.price || 0) * item.quantity * (item.taxRate || 0)) / 100, 0),
    [cart],
  );
  const baseTotal = Math.max(0, grossSubtotal - discountAmount + taxAmount);
  const promoDiscountAmount = useMemo(
    () => (promoStatus === 'valid' ? Math.max(0, ((grossSubtotal - discountAmount) * promoDiscountPercent) / 100) : 0),
    [discountAmount, grossSubtotal, promoDiscountPercent, promoStatus],
  );
  const total = Math.max(0, baseTotal - promoDiscountAmount);
  const transferDetails = {
    INSTAPAY: {
      label: 'إنستاباي',
      accountName: shopSettings?.invoiceSettings?.paymentName || 'Mar Kode',
      phone: shopSettings?.invoiceSettings?.paymentPhone || '01090886364',
    },
    VODAFONE_CASH: {
      label: 'فودافون كاش',
      accountName: shopSettings?.invoiceSettings?.paymentName || 'Mar Kode',
      phone: shopSettings?.invoiceSettings?.paymentPhone || '01090886364',
    },
  } as const;

  useEffect(() => {
    if (!open) return;
    if (user) {
      setCustomerName((current) => current || `${user.firstName} ${user.lastName}`.trim());
      setCustomerEmail((current) => current || user.email);
    }
  }, [open, user]);

  useEffect(() => {
    if (open) {
      if (!requestIdRef.current) {
        requestIdRef.current = crypto.randomUUID();
      }
      return;
    }

    setReceiptFiles((current) => {
      current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      return [];
    });
    setNotes('');
    setPaymentMethod('CASH');
    setCustomerAddress('');
    setPromoCode('');
    setPromoStatus('idle');
    setPromoMessage('');
    setPromoDiscountPercent(0);
    setPromoExpiresAt('');
    requestIdRef.current = '';
    submitLockRef.current = false;
  }, [open]);

  const requiredTransfer = paymentMethod !== 'CASH';
  const transferMethod = requiredTransfer ? (paymentMethod as TransferPaymentMethod) : null;
  const activeTransfer = transferMethod ? transferDetails[transferMethod] : null;

  const canSubmit =
    cart.length > 0 &&
    customerName.trim().length >= 2 &&
    customerEmail.trim().length > 3 &&
    customerAddress.trim().length >= 3 &&
    (!promoCode.trim() || promoStatus === 'valid') &&
    (!requiredTransfer || receiptFiles.length > 0);

  const handleFiles = (files: FileList | File[]) => {
    const valid = sanitizeFiles(files);
    if (valid.length !== files.length) {
      toast.error('تأكد أن الإيصالات صور وبحجم إجمالي لا يتجاوز 4 ميجابايت');
    }

    setReceiptFiles((current) => [
      ...current,
      ...valid.map((file) => ({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    ]);
  };

  const removeReceipt = (id: string) => {
    setReceiptFiles((current) => {
      const target = current.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return current.filter((item) => item.id !== id);
    });
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('تم النسخ');
    } catch {
      toast.error('تعذر النسخ');
    }
  };

  const handlePromoChange = (value: string) => {
    setPromoCode(value);
    setPromoStatus('idle');
    setPromoMessage('');
    setPromoDiscountPercent(0);
    setPromoExpiresAt('');
  };

  const validatePromoCode = async () => {
    const code = promoCode.trim();
    if (!code) {
      setPromoStatus('invalid');
      setPromoMessage('اكتب كود الخصم أولاً');
      return;
    }

    try {
      setPromoStatus('checking');
      const res = await fetch('/api/shop/discount-codes/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(json?.error || 'تعذر التحقق من كود الخصم');
      }

      const result = json?.data?.result;
      if (!result) {
        throw new Error('تعذر التحقق من كود الخصم');
      }

      if (result.status === 'VALID') {
        setPromoStatus('valid');
        setPromoMessage(result.message || 'كود الخصم فعال');
        setPromoDiscountPercent(Number(result.discountPercent || 0));
        setPromoExpiresAt(result.expiresAt || '');
        toast.success(result.message || 'كود الخصم فعال');
        return;
      }

      setPromoStatus(result.status === 'EXPIRED' ? 'expired' : 'invalid');
      setPromoMessage(result.message || 'كود الخصم غير صالح');
      setPromoDiscountPercent(0);
      setPromoExpiresAt(result.expiresAt || '');
      toast.error(result.message || 'كود الخصم غير صالح');
    } catch (error: any) {
      setPromoStatus('invalid');
      setPromoMessage(error?.message || 'تعذر التحقق من كود الخصم');
      setPromoDiscountPercent(0);
      setPromoExpiresAt('');
      toast.error(error?.message || 'تعذر التحقق من كود الخصم');
    }
  };

  const handleSubmit = async () => {
    if (submitLockRef.current || submitting) return;
    if (!canSubmit) {
      toast.error('يرجى استكمال البيانات المطلوبة');
      return;
    }

    try {
      submitLockRef.current = true;
      setSubmitting(true);
      const clientRequestId = requestIdRef.current || crypto.randomUUID();
      requestIdRef.current = clientRequestId;
      const formData = new FormData();
      formData.append(
        'payload',
        JSON.stringify({
          clientRequestId,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim() || undefined,
          customerAddress: customerAddress.trim(),
          paymentMethod,
          installmentPercentage: 0,
          promoCode: promoStatus === 'valid' ? promoCode.trim() : undefined,
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
          notes: notes.trim() || undefined,
        }),
      );

      receiptFiles.forEach((item) => {
        formData.append('receiptFiles', item.file, item.file.name);
      });

      const res = await fetch('/api/shop/orders', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json().catch(() => null);

      if (res.status === 401) {
        throw new Error('يجب تسجيل الدخول قبل إتمام الطلب');
      }
      if (!res.ok) {
        throw new Error(json?.error || 'تعذر إنشاء الطلب');
      }

      clearCart();
      receiptFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      setReceiptFiles([]);
      requestIdRef.current = '';
      onSuccess?.(json?.data?.order ?? json?.data ?? json);
      toast.success('تم إرسال الطلب بنجاح');
      onClose();
    } catch (error: any) {
      toast.error(error?.message || 'تعذر إرسال الطلب');
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-0 backdrop-blur-sm touch-pan-y sm:p-4"
      style={{ WebkitOverflowScrolling: 'touch' }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="checkout-title" className="my-auto flex max-h-[100dvh] min-h-0 w-full max-w-5xl flex-col overflow-hidden border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-900 sm:max-h-[min(92dvh,900px)] sm:rounded-[20px]">
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-800">
          <div>
            <h2 id="checkout-title" className="text-xl font-black text-gray-900 dark:text-white">إتمام الطلب</h2>
            <p className="text-xs text-gray-500">يُسجّل الطلب بانتظار مراجعة الدفع</p>
          </div>
          <button onClick={onClose} className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800">
            <X size={18} />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto overscroll-contain touch-pan-y lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)] lg:grid-rows-1" style={{ WebkitOverflowScrolling: 'touch' }}>
          <div className="min-h-0 overflow-y-auto p-5 overscroll-contain">
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="label">اسم العميل</label>
                  <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="input" />
                </div>
                <div>
                  <label className="label">البريد الإلكتروني</label>
                  <input type="email" dir="ltr" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className="input" />
                </div>
              </div>

              <div>
                <label className="label">رقم الهاتف</label>
                <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="input" dir="ltr" />
              </div>

              <div>
                <label className="label">العنوان</label>
                <textarea
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  className="input min-h-24"
                  placeholder="اكتب عنوان التوصيل بالتفصيل"
                />
              </div>

              <div className="space-y-3 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <label className="label">كود الخصم</label>
                    <p className="text-xs text-gray-500">أدخل الكود ثم اضغط تأكيد لمعرفة هل هو فعال أم منتهي.</p>
                  </div>
                  <button
                    type="button"
                    onClick={validatePromoCode}
                    disabled={promoStatus === 'checking'}
                    className="btn-ghost flex items-center gap-2 border border-brand-200 text-brand-600 dark:border-brand-900 dark:text-brand-300 disabled:opacity-60"
                  >
                    {promoStatus === 'checking' ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                    تأكيد الكود
                  </button>
                </div>
                <div className="grid gap-3 md:grid-cols-[1fr_auto]">
                  <input
                    value={promoCode}
                    onChange={(e) => handlePromoChange(e.target.value)}
                    className="input"
                    placeholder="مثال: AYMAN10"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => copyText(promoCode.trim())}
                    className="btn-ghost flex items-center gap-2 border border-gray-200 dark:border-gray-800"
                  >
                    <Copy size={14} />
                    نسخ
                  </button>
                </div>
                {promoMessage ? (
                  <div
                    className={cn(
                      'rounded-2xl px-3 py-2 text-sm font-semibold',
                      promoStatus === 'valid'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : promoStatus === 'expired'
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
                    )}
                  >
                    <div>{promoMessage}</div>
                    {promoStatus === 'valid' && promoDiscountPercent > 0 ? (
                      <div className="mt-1 text-xs opacity-80">
                        الخصم المطبق {promoDiscountPercent}%{promoExpiresAt ? ` • ينتهي ${new Date(promoExpiresAt).toLocaleDateString('ar-EG')}` : ''}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div>
                <label className="label">طريقة الدفع</label>
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
                  {([
                    { id: 'CASH', label: 'نقدي', icon: CreditCard },
                    { id: 'INSTAPAY', label: 'إنستا باي', icon: Smartphone },
                    { id: 'VODAFONE_CASH', label: 'فودافون كاش', icon: Smartphone },
                  ] as const).map((method) => {
                    const Icon = method.icon;
                    const active = paymentMethod === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setPaymentMethod(method.id)}
                        className={cn(
                          'flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-sm font-semibold transition-all',
                          active
                            ? 'border-brand-500 bg-brand-50 text-brand-600 dark:border-brand-400 dark:bg-brand-950 dark:text-brand-300'
                            : 'border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-400 dark:hover:bg-gray-800',
                        )}
                      >
                        <Icon size={16} />
                        {method.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {requiredTransfer && (
                <div className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-900 dark:bg-orange-950/40">
                  <div className="flex items-center gap-2 text-sm font-bold text-orange-700 dark:text-orange-300">
                    <Landmark size={16} />
                    {activeTransfer?.label}
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <button type="button" onClick={() => activeTransfer && copyText(activeTransfer.phone)} className="rounded-2xl bg-white px-3 py-3 text-start text-sm shadow-sm dark:bg-gray-900">
                      <span className="block text-xs text-gray-400">إنستاباي / فودافون كاش</span>
                      <span className="block font-bold text-gray-900 dark:text-white">{activeTransfer?.phone}</span>
                    </button>
                    <button type="button" onClick={() => activeTransfer && copyText(activeTransfer.accountName)} className="rounded-2xl bg-white px-3 py-3 text-start text-sm shadow-sm dark:bg-gray-900">
                      <span className="block text-xs text-gray-400">صاحب الحساب</span>
                      <span className="block font-bold text-gray-900 dark:text-white">{activeTransfer?.accountName}</span>
                    </button>
                  </div>
                </div>
              )}

              {requiredTransfer && (
                <div className="space-y-3 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-gray-900 dark:text-white">إيصالات الدفع</h3>
                      <p className="text-xs text-gray-500">يمكنك رفع صورة واحدة أو عدة صور، من الكاميرا أو المعرض.</p>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(event) => {
                        if (event.target.files?.length) handleFiles(event.target.files);
                        event.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="btn-brand flex items-center gap-2 py-2.5"
                    >
                      <Upload size={16} />
                      رفع إيصال الدفع
                    </button>
                  </div>

                  {receiptFiles.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {receiptFiles.map((item) => (
                        <div key={item.id} className="relative overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-800">
                          <img src={item.previewUrl} alt={item.file.name} className="h-32 w-full object-cover" />
                          <button
                            type="button"
                            onClick={() => removeReceipt(item.id)}
                            className="absolute end-2 top-2 rounded-full bg-black/60 p-1.5 text-white"
                          >
                            <X size={13} />
                          </button>
                          <div className="border-t border-gray-200 px-2 py-1 text-[11px] text-gray-500 dark:border-gray-700 dark:text-gray-400">
                            {item.file.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-orange-300 px-4 py-8 text-sm font-semibold text-orange-600 transition-colors hover:bg-orange-100 dark:border-orange-900 dark:text-orange-300 dark:hover:bg-orange-950/30"
                    >
                      <Camera size={16} />
                      اختر صور الإيصال
                    </button>
                  )}
                </div>
              )}

              <div>
                <label className="label">ملاحظات</label>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="input min-h-28" />
              </div>
            </div>
          </div>

          <div className="flex min-h-0 flex-col border-t border-gray-100 bg-gray-50/80 p-5 dark:border-gray-800 dark:bg-gray-900/60 lg:border-t-0 lg:border-s">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-gray-950">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm text-gray-500">الملخص</span>
                  <span className="text-xs font-semibold text-gray-400">{cart.length} منتج</span>
                </div>

                <div className="space-y-3">
                  {cart.map((item: ShopCartItem) => (
                    <div key={item.productId} className="flex items-start gap-3 rounded-2xl border border-gray-100 p-3 dark:border-gray-800">
                      <ProductImage
                        src={item.image}
                        alt={item.nameAr || item.name}
                        className="h-14 w-14 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{item.nameAr || item.name}</p>
                        <p className="text-xs text-gray-400">{formatCurrency(item.price, currency)} × {item.quantity}</p>
                        <div className="mt-2 flex items-center gap-2">
                          <button type="button" onClick={() => updateQuantity(item.productId, item.quantity - 1)} className="rounded-lg bg-gray-100 p-1.5 text-gray-600 dark:bg-gray-800">
                            <Minus size={12} />
                          </button>
                          <span className="min-w-6 text-center text-xs font-bold">{item.quantity}</span>
                          <button type="button" onClick={() => updateQuantity(item.productId, item.quantity + 1)} className="rounded-lg bg-gray-100 p-1.5 text-gray-600 dark:bg-gray-800">
                            <Plus size={12} />
                          </button>
                          <button type="button" onClick={() => removeItem(item.productId)} className="ms-auto rounded-lg bg-red-50 p-1.5 text-red-500 dark:bg-red-950">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

              <div className="shrink-0 rounded-3xl bg-white p-4 shadow-sm dark:bg-gray-950">
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between text-gray-500">
                    <span>الإجمالي قبل التقسيط</span>
                    <span>{formatCurrency(baseTotal, currency)}</span>
                  </div>
                  <div className="flex items-center justify-between text-gray-500">
                    <span>الخصم</span>
                    <span>-{formatCurrency(discountAmount, currency)}</span>
                  </div>
                  {promoDiscountAmount > 0 ? (
                    <div className="flex items-center justify-between text-gray-500">
                      <span>خصم الكود</span>
                      <span>-{formatCurrency(promoDiscountAmount, currency)}</span>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between text-gray-500">
                    <span>الضريبة</span>
                    <span>{formatCurrency(taxAmount, currency)}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3 text-lg font-black text-gray-900 dark:border-gray-800 dark:text-white">
                    <span>الإجمالي النهائي</span>
                    <span>{formatCurrency(total, currency)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canSubmit || submitting}
                  onClick={handleSubmit}
                  className="btn-brand mt-4 flex w-full items-center justify-center gap-2 py-3.5 text-base font-black disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
                  إتمام الطلب
                </button>
                <p className="mt-2 text-center text-xs text-gray-400">
                  عند الإرسال سيُنشأ طلب جديد بانتظار مراجعة الدفع.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
  );
}
