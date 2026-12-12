'use client';

import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { formatCurrency, formatDate, getPaymentMethodLabel, summarizePaymentMethods } from '@/lib/utils';
import { Logo } from '@/components/common/Logo';
import { X, Printer, Share2, ShoppingCart } from 'lucide-react';
import { useScrollLock } from '@/components/common/use-scroll-lock';

interface ReceiptModalProps {
  sale: any;
  tenant: any;
  cashierName: string;
  currency: string;
  paperWidth: '58mm' | '80mm';
  systemPrint: boolean;
  onClose: () => void;
  onPrint: () => void;
}

export function ReceiptModal({ sale, tenant, cashierName, currency, paperWidth, systemPrint, onClose, onPrint }: ReceiptModalProps) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const printLockRef = useRef(false);
  const [qrOne, setQrOne] = useState('');
  const [qrTwo, setQrTwo] = useState('');
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState('');
  useScrollLock({ enabled: true });

  const invoiceSettings = tenant?.invoiceSettings;
  const showLogo = invoiceSettings?.showLogo !== false;
  const storePhone = invoiceSettings?.paymentPhone || tenant?.phone || '';
  const qrOneValue = invoiceSettings?.qrOneValue || '';
  const qrTwoValue = invoiceSettings?.qrTwoValue || '';
  const addressValue = invoiceSettings?.addressAr || invoiceSettings?.address || '';

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [first, second] = await Promise.all([
          qrOneValue ? QRCode.toDataURL(qrOneValue, { margin: 1, width: 180 }) : Promise.resolve(''),
          qrTwoValue ? QRCode.toDataURL(qrTwoValue, { margin: 1, width: 180 }) : Promise.resolve(''),
        ]);
        if (!active) return;
        setQrOne(first);
        setQrTwo(second);
      } catch {
        if (active) {
          setQrOne('');
          setQrTwo('');
        }
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [qrOneValue, qrTwoValue]);

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: `فاتورة ${sale.invoiceNumber}`,
        text: `إجمالي الفاتورة: ${formatCurrency(sale.total, currency)}`,
      });
    }
  };

  const paymentLabel = sale.payments?.length
    ? summarizePaymentMethods(sale.payments)
    : sale.creditInvoice
      ? 'آجل'
      : getPaymentMethodLabel(sale.paymentMethod);

  const remainingAmount = sale.creditInvoice?.remainingAmount ?? Math.max(0, (sale.total || 0) - (sale.paidAmount || 0));

  const handlePrint = async () => {
    if (printLockRef.current) return;
    printLockRef.current = true;
    setPrinting(true);
    setPrintError('');
    try {
      await onPrint();
    } catch (error) {
      setPrintError(error instanceof Error ? error.message : 'تعذر بدء الطباعة.');
    } finally {
      printLockRef.current = false;
      setPrinting(false);
    }
  };

  return (
    <div className="receipt-print-overlay fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm touch-pan-y">
      <div className="receipt-print-container my-4 flex max-h-[calc(100dvh-2rem)] w-full max-w-sm flex-col overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-900 touch-pan-y">
        <div className="flex items-center justify-between border-b border-gray-100 p-4 dark:border-gray-800">
          <h2 className="font-bold text-gray-900 dark:text-white">تمت العملية ✓</h2>
          <div className="flex gap-2">
            <button onClick={handlePrint} disabled={printing} className="flex items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-600 transition-colors hover:bg-brand-100 disabled:opacity-50 dark:bg-brand-950 dark:hover:bg-brand-900">
              <Printer size={15} /> {printing ? 'جار الطباعة...' : systemPrint ? 'طباعة عبر النظام' : 'طباعة'}
            </button>
            {typeof navigator.share !== 'undefined' && (
              <button onClick={handleShare} className="rounded-xl p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800">
                <Share2 size={16} />
              </button>
            )}
            <button onClick={onClose} className="rounded-xl p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="receipt-print-content flex-1 overflow-y-auto touch-pan-y">
          {printError && <p className="px-4 pt-3 text-sm text-red-600" role="alert">{printError}</p>}
          <div ref={receiptRef} className="receipt p-5 font-mono text-xs" data-paper-width={paperWidth} dir="rtl">
            <div className="mb-4 text-center">
              <div className="mb-2 flex justify-center">
                {showLogo ? (
                  tenant?.invoiceSettings?.logoUrl || tenant?.logo ? (
                    <img src={tenant?.invoiceSettings?.logoUrl || tenant.logo} alt="شعار المتجر" className="h-10 w-10 rounded-lg object-contain" />
                  ) : (
                    <Logo size="sm" variant="icon" />
                  )
                ) : null}
              </div>
              <p className="font-black text-base">{tenant?.nameAr || tenant?.name || 'أولاد أيمن للأدوات المنزلية'}</p>
              {addressValue && <p className="text-gray-500">{addressValue}</p>}
              {storePhone && <p className="text-gray-500">هاتف: {storePhone}</p>}
            </div>

            <div className="my-3 border-t border-dashed border-gray-300" />

            <div className="mb-3 space-y-1">
              <div className="flex justify-between"><span className="text-gray-500">رقم الفاتورة:</span><span className="font-bold">{sale.invoiceNumber}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">التاريخ:</span><span>{formatDate(sale.createdAt || new Date())}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">الكاشير:</span><span>{cashierName}</span></div>
              {sale.customer?.name && <div className="flex justify-between"><span className="text-gray-500">العميل:</span><span>{sale.customer.name}</span></div>}
            </div>

            <div className="my-3 border-t border-dashed border-gray-300" />

            <div className="mb-3 space-y-2">
              {(sale.items || []).map((item: any, i: number) => (
                <div key={i}>
                  <div className="flex justify-between">
                    <span className="flex-1 font-semibold">{item.nameAr || item.name}</span>
                    <span className="font-bold">{formatCurrency(item.total, currency)}</span>
                  </div>
                  <div className="text-gray-400">{item.quantity} × {formatCurrency(item.unitPrice, currency)}</div>
                  {item.discountAmount > 0 && <div className="text-green-500">خصم: -{formatCurrency(item.discountAmount, currency)}</div>}
                </div>
              ))}
            </div>

            <div className="my-3 border-t border-dashed border-gray-300" />

            <div className="mb-2 space-y-1">
              {sale.discountAmount > 0 && <div className="flex justify-between text-green-600"><span>الخصم</span><span>-{formatCurrency(sale.discountAmount, currency)}</span></div>}
              {sale.taxAmount > 0 && <div className="flex justify-between text-gray-500"><span>الضريبة</span><span>{formatCurrency(sale.taxAmount, currency)}</span></div>}
              <div className="flex justify-between text-base font-black"><span>الإجمالي</span><span>{formatCurrency(sale.total, currency)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">المدفوع ({paymentLabel})</span><span>{formatCurrency(sale.paidAmount, currency)}</span></div>
              {sale.changeAmount > 0 && <div className="flex justify-between font-bold text-green-600"><span>الباقي للعميل</span><span>{formatCurrency(sale.changeAmount, currency)}</span></div>}
              {(sale.creditInvoice || sale.status === 'PARTIAL' || (sale.paymentMethod === 'CREDIT' && sale.paidAmount < sale.total)) && (
                <div className="mt-1 flex justify-between border-t border-dashed border-gray-300 pt-1 font-bold text-red-600">
                  <span>المتبقي على العميل</span>
                  <span>{formatCurrency(remainingAmount, currency)}</span>
                </div>
              )}
              {sale.loyaltyEarned > 0 && <div className="flex justify-between text-brand-500"><span>نقاط مكتسبة</span><span>+{sale.loyaltyEarned} نقطة</span></div>}
            </div>

            <div className="my-3 border-t border-dashed border-gray-300" />
            <p className="text-center font-sans text-gray-400">شكرًا لتسوقكم معنا</p>

            {(qrOne || qrTwo) && (
              <div className="mt-4 grid grid-cols-2 gap-3">
                {qrOne && (
                  <div className="rounded-2xl border border-gray-200 p-3 text-center dark:border-gray-800">
                    <img src={qrOne} alt="QR 1" className="mx-auto h-28 w-28" />
                    <p className="mt-2 text-[11px] font-semibold text-gray-500">{invoiceSettings?.qrOneLabel || 'QR 1'}</p>
                  </div>
                )}
                {qrTwo && (
                  <div className="rounded-2xl border border-gray-200 p-3 text-center dark:border-gray-800">
                    <img src={qrTwo} alt="QR 2" className="mx-auto h-28 w-28" />
                    <p className="mt-2 text-[11px] font-semibold text-gray-500">{invoiceSettings?.qrTwoLabel || 'QR 2'}</p>
                  </div>
                )}
              </div>
            )}

            {sale.offline && (
              <p className="mt-2 text-center text-xs text-amber-500">⚠ تم الحفظ دون اتصال — ستتم مزامنته تلقائيًا</p>
            )}
          </div>
        </div>

        <div className="border-t border-gray-100 p-4 dark:border-gray-800">
          <button onClick={onClose} className="btn-brand flex w-full items-center justify-center gap-2 py-3 font-bold">
            <ShoppingCart size={18} />
            بيع جديد
          </button>
        </div>
      </div>
    </div>
  );
}
