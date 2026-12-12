'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Bluetooth,
  CheckCircle2,
  Globe,
  PlugZap,
  Printer,
  QrCode,
  RotateCcw,
  Save,
  Settings,
  Shield,
  Upload,
  Usb,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { tenantApi } from '@/lib/api';
import {
  COUNTRY_OPTIONS,
  type SupportedCountry,
  getCountryByCurrency,
  getRegionalConfig,
} from '@/lib/currency';
import { bluetoothSupportMessage, isAppleMobileDevice, thermalPrinter } from '@/lib/printing';
import { useAuthStore } from '@/stores/auth.store';
import { type PrinterConfig, useSettingsStore } from '@/stores/settings.store';

const tabs = [
  { id: 'store', label: 'المتجر', icon: Settings },
  { id: 'invoice', label: 'الفاتورة', icon: Settings },
  { id: 'payment', label: 'طرق الدفع', icon: PlugZap },
  { id: 'printer', label: 'الطابعة', icon: Printer },
  { id: 'language', label: 'اللغة', icon: Globe },
  { id: 'security', label: 'الأمان', icon: Shield },
] as const;

export default function SettingsPage() {
  const { tenant, updateTenant } = useAuthStore();
  const {
    language,
    setLanguage,
    cashierPrinter,
    autoPrint,
    updateCashierPrinter,
    setAutoPrint,
    country,
    currency: settingsCurrency,
    setRegionalSettings,
  } = useSettingsStore();

  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]['id']>('store');
  const [storeSaving, setStoreSaving] = useState(false);
  const [invoiceSaving, setInvoiceSaving] = useState(false);
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [printerBusy, setPrinterBusy] = useState<string | null>(null);
  const [printerStatus, setPrinterStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [appleMobileDevice, setAppleMobileDevice] = useState(false);
  const [bluetoothUnavailableMessage, setBluetoothUnavailableMessage] = useState<string | null>(null);
  const [bluetoothConnected, setBluetoothConnected] = useState(false);
  const [printerEnvironmentReady, setPrinterEnvironmentReady] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [storeForm, setStoreForm] = useState({
    name: '',
    nameAr: '',
    phone: '',
    logo: '',
    taxRate: '0',
    country: 'EG' as SupportedCountry,
    currency: getRegionalConfig('EG').currency,
  });
  const [invoiceForm, setInvoiceForm] = useState({
    address: '',
    addressAr: '',
    footerNote: '',
    footerNoteAr: '',
    taxNumber: '',
    showTaxNumber: false,
    showLogo: true,
  });
  const [paymentForm, setPaymentForm] = useState({
    paymentName: '',
    paymentPhone: '',
    paymentEmail: '',
    qrOneLabel: 'QR 1',
    qrOneValue: '',
    qrTwoLabel: 'QR 2',
    qrTwoValue: '',
  });

  useEffect(() => {
    setAppleMobileDevice(isAppleMobileDevice());
    setBluetoothUnavailableMessage(bluetoothSupportMessage());
    setPrinterEnvironmentReady(true);
  }, []);

  useEffect(() => {
    const refreshConnectionState = () => {
      setBluetoothConnected(thermalPrinter.isBluetoothConnected(cashierPrinter.deviceId));
    };
    refreshConnectionState();
    const timer = window.setInterval(refreshConnectionState, 1500);
    return () => window.clearInterval(timer);
  }, [cashierPrinter.deviceId]);

  const resizeLogo = (file: File) =>
    new Promise<string>((resolve, reject) => {
      if (!file.type.startsWith('image/')) {
        reject(new Error('يرجى اختيار صورة صالحة'));
        return;
      }
      if (file.size > 3 * 1024 * 1024) {
        reject(new Error('حجم الصورة يجب ألا يزيد عن 3 ميجابايت'));
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const image = new Image();
        image.onload = () => {
          const maxSize = 512;
          const ratio = Math.min(maxSize / image.width, maxSize / image.height, 1);
          const width = Math.max(1, Math.round(image.width * ratio));
          const height = Math.max(1, Math.round(image.height * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = maxSize;
          canvas.height = maxSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('تعذر تجهيز الصورة'));
            return;
          }

          ctx.fillStyle = '#1d2026';
          ctx.fillRect(0, 0, maxSize, maxSize);
          ctx.drawImage(image, (maxSize - width) / 2, (maxSize - height) / 2, width, height);
          resolve(canvas.toDataURL('image/png'));
        };
        image.onerror = () => reject(new Error('تعذر قراءة الصورة'));
        image.src = String(reader.result || '');
      };
      reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
      reader.readAsDataURL(file);
    });

  useEffect(() => {
    const resolvedCountry = country || getCountryByCurrency(tenant?.currency || settingsCurrency || 'EGP');
    const resolvedCurrency = getRegionalConfig(resolvedCountry).currency;
    setStoreForm({
      name: tenant?.name || '',
      nameAr: tenant?.nameAr || '',
      phone: tenant?.phone || '',
      logo: tenant?.logo || '',
      taxRate: tenant?.taxRate?.toString() || '0',
      country: resolvedCountry,
      currency: resolvedCurrency,
    });
    const settings = tenant?.invoiceSettings || null;
    setInvoiceForm({
      address: settings?.address || '',
      addressAr: settings?.addressAr || '',
      footerNote: settings?.footerNote || '',
      footerNoteAr: settings?.footerNoteAr || '',
      taxNumber: settings?.taxNumber || '',
      showTaxNumber: Boolean(settings?.showTaxNumber),
      showLogo: settings?.showLogo ?? true,
    });
    setPaymentForm({
      paymentName: settings?.paymentName || '',
      paymentPhone: settings?.paymentPhone || '',
      paymentEmail: settings?.paymentEmail || '',
      qrOneLabel: settings?.qrOneLabel || 'QR 1',
      qrOneValue: settings?.qrOneValue || '',
      qrTwoLabel: settings?.qrTwoLabel || 'QR 2',
      qrTwoValue: settings?.qrTwoValue || '',
    });
  }, [country, settingsCurrency, tenant]);

  const regional = useMemo(() => getRegionalConfig(storeForm.country), [storeForm.country]);

  const handleCountryChange = (value: SupportedCountry) => {
    const next = getRegionalConfig(value);
    setStoreForm((current) => ({ ...current, country: value, currency: next.currency }));
  };

  const saveStore = async () => {
    setStoreSaving(true);
    try {
      const payload = {
        name: storeForm.name,
        nameAr: storeForm.nameAr,
        phone: storeForm.phone,
        logo: storeForm.logo || null,
        taxRate: parseFloat(storeForm.taxRate || '0'),
        currency: storeForm.currency,
        country: storeForm.country,
      };
      const updatedTenant = await tenantApi.update(payload);
      setRegionalSettings(storeForm.country, storeForm.currency);
      updateTenant(updatedTenant || payload);
      toast.success('تم حفظ إعدادات المتجر');
    } catch (error: any) {
      toast.error(error?.message || 'تعذر حفظ الإعدادات');
    } finally {
      setStoreSaving(false);
    }
  };

  const saveInvoiceSettings = async () => {
    setInvoiceSaving(true);
    try {
      const payload = {
        name: storeForm.name,
        nameAr: storeForm.nameAr,
        phone: storeForm.phone,
        logo: storeForm.logo || null,
        taxRate: parseFloat(storeForm.taxRate || '0'),
        currency: storeForm.currency,
        country: storeForm.country,
        invoiceSettings: {
          address: invoiceForm.address || null,
          addressAr: invoiceForm.addressAr || null,
          footerNote: invoiceForm.footerNote || null,
          footerNoteAr: invoiceForm.footerNoteAr || null,
          taxNumber: invoiceForm.taxNumber || null,
          showTaxNumber: invoiceForm.showTaxNumber,
          showLogo: invoiceForm.showLogo,
          logoUrl: storeForm.logo || tenant?.logo || null,
        },
      };
      const updatedTenant = await tenantApi.update(payload);
      updateTenant(updatedTenant || payload);
      toast.success('تم حفظ بيانات الفاتورة وطرق الدفع');
    } catch (error: any) {
      toast.error(error?.message || 'تعذر حفظ بيانات الفاتورة');
    } finally {
      setInvoiceSaving(false);
    }
  };

  const savePaymentSettings = async () => {
    setPaymentSaving(true);
    try {
      const payload = {
        name: storeForm.name,
        nameAr: storeForm.nameAr,
        phone: storeForm.phone,
        logo: storeForm.logo || null,
        taxRate: parseFloat(storeForm.taxRate || '0'),
        currency: storeForm.currency,
        country: storeForm.country,
        invoiceSettings: {
          paymentName: paymentForm.paymentName || null,
          paymentPhone: paymentForm.paymentPhone || null,
          paymentEmail: paymentForm.paymentEmail || null,
          qrOneLabel: paymentForm.qrOneLabel || null,
          qrOneValue: paymentForm.qrOneValue || null,
          qrTwoLabel: paymentForm.qrTwoLabel || null,
          qrTwoValue: paymentForm.qrTwoValue || null,
        },
      };
      const updatedTenant = await tenantApi.update(payload);
      updateTenant(updatedTenant || payload);
      toast.success('تم حفظ بيانات الدفع');
    } catch (error: any) {
      toast.error(error?.message || 'تعذر حفظ بيانات الدفع');
    } finally {
      setPaymentSaving(false);
    }
  };

  const handleLogoUpload = async (file?: File | null) => {
    if (!file) return;
    try {
      const logo = await resizeLogo(file);
      setStoreForm((current) => ({ ...current, logo }));
      toast.success('تم تجهيز اللوجو، اضغط حفظ لتطبيق التغيير');
    } catch (error: any) {
      toast.error(error?.message || 'تعذر رفع اللوجو');
    }
  };

  const updatePrinter = (patch: Partial<PrinterConfig>) => {
    setPrinterStatus(null);
    updateCashierPrinter(patch);
  };

  const runPrinterAction = async (action: 'search' | 'reconnect' | 'disconnect' | 'connect' | 'arabic' | 'qr') => {
    setPrinterBusy(action);
    setPrinterStatus(null);
    try {
      if (action === 'search') {
        const device = await thermalPrinter.discoverBluetoothPrinter();
        updateCashierPrinter({
          connectionType: 'bluetooth',
          deviceName: device.name,
          deviceId: device.id,
          deviceAddress: device.id,
          lastConnected: new Date().toISOString(),
        });
        setPrinterStatus({ ok: true, message: `تم الاتصال بـ ${device.name}. اطبع اختبارًا للتأكد من توافق ESC/POS.` });
        return;
      }
      if (action === 'reconnect') {
        const device = await thermalPrinter.reconnectBluetoothPrinter(cashierPrinter.deviceId);
        updateCashierPrinter({ deviceName: device.name, lastConnected: new Date().toISOString() });
        setPrinterStatus({ ok: true, message: `تمت إعادة الاتصال بـ ${device.name}.` });
        return;
      }
      if (action === 'disconnect') {
        thermalPrinter.disconnectBluetoothPrinter();
        setPrinterStatus({ ok: true, message: 'تم فصل الطابعة عن هذا المتصفح.' });
        return;
      }

      const result = action === 'connect'
        ? await thermalPrinter.testConnection(cashierPrinter)
        : action === 'qr'
          ? await thermalPrinter.printQrTest(cashierPrinter)
          : await thermalPrinter.printArabicTest(cashierPrinter);
      setPrinterStatus({ ok: result.ok, message: result.message });
      if (result.ok) updateCashierPrinter({ lastConnected: new Date().toISOString() });
    } catch (error: any) {
      setPrinterStatus({ ok: false, message: error?.message || 'تعذر تنفيذ اختبار الطابعة.' });
    } finally {
      setPrinterBusy(null);
    }
  };

  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!oldPassword || !newPassword || !confirmPassword) {
      toast.error('يرجى ملء جميع الحقول');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('تأكيد كلمة المرور غير متطابق');
      return;
    }

    setChangingPassword(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'فشل تغيير كلمة المرور');
      toast.success('تم تغيير كلمة المرور بنجاح');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      toast.error(error?.message || 'فشل تغيير كلمة المرور');
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h2 className="text-xl font-black text-gray-900 dark:text-white">الإعدادات</h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          اضبط بيانات المتجر، العملة، الطابعة، واللغة من مكان واحد.
        </p>
      </div>

      <div className="flex gap-1 rounded-2xl bg-gray-100 p-1 dark:bg-gray-800">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition-all ${
                activeTab === tab.id
                  ? 'bg-white text-gray-900 shadow dark:bg-gray-700 dark:text-white'
                  : 'text-gray-500'
              }`}
            >
              <span className="flex items-center justify-center gap-2">
                <Icon size={15} />
                <span className="hidden sm:inline">{tab.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === 'store' && (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="card p-4">
              <p className="text-xs text-gray-400">الدولة الحالية</p>
              <p className="mt-2 text-lg font-black text-gray-900 dark:text-white">{regional.label}</p>
            </div>
            <div className="card p-4">
              <p className="text-xs text-gray-400">العملة الموحدة</p>
              <p className="mt-2 text-lg font-black text-brand-500">{regional.currency}</p>
            </div>
            <div className="card p-4">
              <p className="text-xs text-gray-400">تنسيق العرض</p>
              <p className="mt-2 text-lg font-black text-gray-900 dark:text-white">{regional.locale}</p>
            </div>
          </div>

          <div className="card space-y-5 p-5">
            <h3 className="font-bold text-gray-900 dark:text-white">هوية المتجر</h3>
            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-gray-900">
                    {storeForm.logo ? (
                      <img src={storeForm.logo} alt="شعار المتجر" className="h-full w-full object-contain" />
                    ) : (
                      <img src="/logo-mark.png" alt="الشعار الافتراضي" className="h-full w-full object-contain" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">شعار المتجر</p>
                    <p className="mt-1 text-xs text-gray-400">يظهر في القائمة، شاشة البيع، والإيصال المطبوع.</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <label className="btn-secondary inline-flex cursor-pointer items-center gap-2">
                    <Upload size={16} />
                    رفع شعار
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => {
                        handleLogoUpload(event.target.files?.[0]);
                        event.currentTarget.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setStoreForm((current) => ({ ...current, logo: '' }))}
                    className="btn-secondary inline-flex items-center gap-2"
                  >
                    <RotateCcw size={16} />
                    الافتراضي
                  </button>
                </div>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="label">اسم المتجر بالعربية</label>
                <input
                  className="input"
                  value={storeForm.nameAr}
                  onChange={(event) => setStoreForm((current) => ({ ...current, nameAr: event.target.value }))}
                />
              </div>
              <div>
                <label className="label">اسم المتجر بالإنجليزية</label>
                <input
                  className="input"
                  value={storeForm.name}
                  onChange={(event) => setStoreForm((current) => ({ ...current, name: event.target.value }))}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="label">رقم الهاتف</label>
                <input
                  className="input"
                  type="tel"
                  value={storeForm.phone}
                  onChange={(event) => setStoreForm((current) => ({ ...current, phone: event.target.value }))}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="label">نسبة الضريبة %</label>
                <input
                  className="input"
                  type="number"
                  step="0.01"
                  value={storeForm.taxRate}
                  onChange={(event) => setStoreForm((current) => ({ ...current, taxRate: event.target.value }))}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="label">الدولة الأساسية</label>
                <select
                  className="input"
                  value={storeForm.country}
                  onChange={(event) => handleCountryChange(event.target.value as SupportedCountry)}
                >
                  {COUNTRY_OPTIONS.map((option) => (
                    <option key={option.country} value={option.country}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">العملة</label>
                <div className="input flex items-center justify-between bg-gray-50 dark:bg-gray-800">
                  <span className="font-bold text-gray-900 dark:text-white">{regional.currency}</span>
                  <span className="text-xs text-gray-400">تتغير حسب الدولة</span>
                </div>
              </div>
            </div>
            <button onClick={saveStore} disabled={storeSaving} className="btn-brand inline-flex items-center gap-2">
              {storeSaving ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Save size={16} />}
              حفظ إعدادات المتجر
            </button>
          </div>
        </div>
      )}

      {activeTab === 'invoice' && (
        <div className="space-y-4">
          <div className="card space-y-5 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-bold text-gray-900 dark:text-white">بيانات الفاتورة</h3>
                <p className="mt-1 text-sm text-gray-400">هذا القسم مستقل عن طرق الدفع والطابعة، ويخص شكل الفاتورة المطبوعة فقط.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setInvoiceForm((current) => ({ ...current, showTaxNumber: !current.showTaxNumber }))}
                  className={`rounded-2xl border px-4 py-2 text-sm font-semibold transition-all ${
                    invoiceForm.showTaxNumber
                      ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-950'
                      : 'border-gray-200 text-gray-600 dark:border-gray-800'
                  }`}
                >
                  {invoiceForm.showTaxNumber ? 'إخفاء الرقم الضريبي' : 'إظهار الرقم الضريبي'}
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceForm((current) => ({ ...current, showLogo: !current.showLogo }))}
                  className={`rounded-2xl border px-4 py-2 text-sm font-semibold transition-all ${
                    invoiceForm.showLogo
                      ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-950'
                      : 'border-gray-200 text-gray-600 dark:border-gray-800'
                  }`}
                >
                  {invoiceForm.showLogo ? 'إخفاء الشعار' : 'إظهار الشعار'}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-gray-900">
                    {storeForm.logo ? (
                      <img src={storeForm.logo} alt="شعار الفاتورة" className="h-full w-full object-contain" />
                    ) : (
                      <img src="/logo-mark.png" alt="الشعار الافتراضي" className="h-full w-full object-contain" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">شعار الفاتورة</p>
                    <p className="mt-1 text-xs text-gray-400">يظهر في الطباعة والإيصال الرسمي.</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <label className="btn-secondary inline-flex cursor-pointer items-center gap-2">
                    <Upload size={16} />
                    رفع شعار
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => {
                        handleLogoUpload(event.target.files?.[0]);
                        event.currentTarget.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setStoreForm((current) => ({ ...current, logo: '' }))}
                    className="btn-secondary inline-flex items-center gap-2"
                  >
                    <RotateCcw size={16} />
                    الافتراضي
                  </button>
                </div>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="label">عنوان الفاتورة بالعربية</label>
                <input
                  className="input"
                  value={invoiceForm.addressAr}
                  onChange={(event) => setInvoiceForm((current) => ({ ...current, addressAr: event.target.value }))}
                  placeholder="العنوان كما يظهر بالعربية"
                />
              </div>
              <div>
                <label className="label">عنوان الفاتورة (بالإنجليزية)</label>
                <input
                  className="input"
                  value={invoiceForm.address}
                  onChange={(event) => setInvoiceForm((current) => ({ ...current, address: event.target.value }))}
                  dir="ltr"
                  placeholder="العنوان الذي يظهر في الفاتورة"
                />
              </div>
              <div>
                <label className="label">نص أسفل الفاتورة بالعربية</label>
                <input
                  className="input"
                  value={invoiceForm.footerNoteAr}
                  onChange={(event) => setInvoiceForm((current) => ({ ...current, footerNoteAr: event.target.value }))}
                />
              </div>
              <div>
                <label className="label">نص أسفل الفاتورة (بالإنجليزية)</label>
                <input
                  className="input"
                  value={invoiceForm.footerNote}
                  onChange={(event) => setInvoiceForm((current) => ({ ...current, footerNote: event.target.value }))}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="label">الرقم الضريبي</label>
                <input
                  className="input"
                  value={invoiceForm.taxNumber}
                  onChange={(event) => setInvoiceForm((current) => ({ ...current, taxNumber: event.target.value }))}
                  dir="ltr"
                />
              </div>
            </div>

            <button onClick={saveInvoiceSettings} disabled={invoiceSaving} className="btn-brand inline-flex items-center gap-2">
              {invoiceSaving ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Save size={16} />}
              حفظ بيانات الفاتورة
            </button>
          </div>
        </div>
      )}

      {activeTab === 'payment' && (
        <div className="space-y-4">
          <div className="card space-y-5 p-5">
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">طرق الدفع</h3>
              <p className="mt-1 text-sm text-gray-400">هذا القسم مستقل عن الفاتورة والطابعة، ويخص بيانات التحويل والـ QR فقط.</p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="label">اسم استلام التحويل</label>
                <input
                  className="input"
                  value={paymentForm.paymentName}
                  onChange={(event) => setPaymentForm((current) => ({ ...current, paymentName: event.target.value }))}
                  placeholder="Mar Kode"
                />
              </div>
              <div>
                <label className="label">رقم استلام التحويل</label>
                <input
                  className="input"
                  value={paymentForm.paymentPhone}
                  onChange={(event) => setPaymentForm((current) => ({ ...current, paymentPhone: event.target.value }))}
                  dir="ltr"
                  placeholder="010..."
                />
              </div>
              <div>
                <label className="label">البريد الداخلي للتحويل</label>
                <input
                  className="input"
                  value={paymentForm.paymentEmail}
                  onChange={(event) => setPaymentForm((current) => ({ ...current, paymentEmail: event.target.value }))}
                  dir="ltr"
                  placeholder="يُحفظ للإدارة فقط"
                />
              </div>
              <div>
                <label className="label">QR الأول - الاسم</label>
                <input
                  className="input"
                  value={paymentForm.qrOneLabel}
                  onChange={(event) => setPaymentForm((current) => ({ ...current, qrOneLabel: event.target.value }))}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="label">QR الأول - المحتوى</label>
                <input
                  className="input"
                  value={paymentForm.qrOneValue}
                  onChange={(event) => setPaymentForm((current) => ({ ...current, qrOneValue: event.target.value }))}
                  dir="ltr"
                  placeholder="https://..."
                />
              </div>
              <div>
                <label className="label">QR الثاني - الاسم</label>
                <input
                  className="input"
                  value={paymentForm.qrTwoLabel}
                  onChange={(event) => setPaymentForm((current) => ({ ...current, qrTwoLabel: event.target.value }))}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="label">QR الثاني - المحتوى</label>
                <input
                  className="input"
                  value={paymentForm.qrTwoValue}
                  onChange={(event) => setPaymentForm((current) => ({ ...current, qrTwoValue: event.target.value }))}
                  dir="ltr"
                  placeholder="https://..."
                />
              </div>
            </div>

            <button onClick={savePaymentSettings} disabled={paymentSaving} className="btn-brand inline-flex items-center gap-2">
              {paymentSaving ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Save size={16} />}
              حفظ بيانات الدفع
            </button>
          </div>
        </div>
      )}

      {activeTab === 'printer' && (
        <div className="space-y-4">
          <div className="card space-y-5 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-bold text-gray-900 dark:text-white">طابعة الكاشير</h3>
                <p className="mt-1 text-sm text-gray-400">
                  فاتورة كاملة مع الأسعار، الإجمالي، الضريبة، الخصم، طريقة الدفع، بيانات العميل، QR، واللوجو إن وجد.
                </p>
              </div>
              <button
                onClick={() => updatePrinter({ isEnabled: !cashierPrinter.isEnabled })}
                className={`relative h-6 w-12 flex-shrink-0 rounded-full transition-all ${
                  cashierPrinter.isEnabled ? 'bg-brand-500' : 'bg-gray-300 dark:bg-gray-600'
                }`}
                title={cashierPrinter.isEnabled ? 'تعطيل الطابعة' : 'تفعيل الطابعة'}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                    cashierPrinter.isEnabled ? 'start-6' : 'start-0.5'
                  }`}
                />
              </button>
            </div>

            <div>
              <label className="label">نوع الاتصال</label>
              {appleMobileDevice ? (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200" role="status">
                  <div className="flex items-center gap-2 font-bold"><Printer size={17} /> الطباعة عبر نظام iPhone / iPad (AirPrint)</div>
                  <p className="mt-2 leading-6">اتصال الويب المباشر عبر Bluetooth وUSB غير متاح على iOS. عند طباعة الفاتورة اختر طابعة AirPrint من نافذة النظام؛ يجب أن تكون الطابعة تدعم AirPrint وعلى شبكة Wi‑Fi نفسها.</p>
                  <p className="mt-1 leading-6">إعداد USB أو Bluetooth أو IP المحفوظ لا يُستخدم على هذا الجهاز. اختيار الطابعة الافتراضية يتم من نافذة iOS ولا يستطيع موقع الويب تغييره.</p>
                  <p className="mt-1 leading-6">إذا لم تظهر نافذة الطباعة عند فتح التطبيق من الشاشة الرئيسية، افتح الموقع في Safari ثم أعد الطباعة.</p>
                  {cashierPrinter.connectionType === 'bluetooth' ? <p className="mt-1 font-semibold">الطابعة المحفوظة ({cashierPrinter.deviceName || 'Bluetooth'}) لن تتصل مباشرة من Safari أو التطبيق المثبّت.</p> : null}
                </div>
              ) : (
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  { id: 'usb', label: 'USB', desc: 'اتصال مباشر عبر USB', icon: Usb },
                  { id: 'bluetooth', label: 'بلوتوث BLE', desc: 'BLE + ESC/POS فقط، ليس Bluetooth Classic', icon: Bluetooth },
                  { id: 'network', label: 'شبكة محلية', desc: 'اتصال عبر جسر HTTP', icon: PlugZap },
                ].filter((option) => option.id !== 'bluetooth' || (printerEnvironmentReady && !bluetoothUnavailableMessage)).map((option) => {
                  const Icon = option.icon;
                  const selected = cashierPrinter.connectionType === option.id;
                  return (
                    <button
                      key={option.id}
                      onClick={() => updatePrinter({ connectionType: option.id as any })}
                      className={`rounded-xl border-2 p-3 text-start transition-all ${
                        selected
                          ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-950'
                          : 'border-gray-100 text-gray-600 hover:border-gray-200 dark:border-gray-800'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        <Icon size={16} />
                        {option.label}
                      </span>
                      <p className="mt-1 text-xs text-gray-400">{option.desc}</p>
                    </button>
                  );
                })}
              </div>
              )}
            </div>

            {bluetoothUnavailableMessage && !appleMobileDevice && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200" role="status">
                <p className="font-semibold">{appleMobileDevice ? 'الاقتران المباشر عبر Bluetooth غير متاح على هذا الجهاز' : 'Bluetooth غير متاح في هذا المتصفح'}</p>
                <p className="mt-1">{bluetoothUnavailableMessage}</p>
                {cashierPrinter.connectionType === 'bluetooth' && (
                  <p className="mt-1">الطابعة المحفوظة: {cashierPrinter.deviceName || 'غير محددة'}؛ لن يحاول التطبيق الاتصال بها هنا.</p>
                )}
              </div>
            )}

            {!bluetoothUnavailableMessage && cashierPrinter.connectionType === 'bluetooth' && (
              <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950/30">
                <div>
                  <p className="text-sm font-bold text-blue-900 dark:text-blue-200">طابعة Bluetooth BLE</p>
                  <p className="mt-1 text-xs text-blue-800 dark:text-blue-300">
                    البحث يفتح قائمة الأجهزة التي يوفرها المتصفح؛ لا يمكن للتطبيق تعداد الأجهزة دون موافقتك. يلزم دعم BLE وخاصية GATT قابلة للكتابة وبروتوكول ESC/POS.
                  </p>
                  <p className="mt-1 text-xs font-semibold text-blue-900 dark:text-blue-200">
                    الحالة: {bluetoothConnected ? 'متصلة بهذا المتصفح' : 'غير متصلة'} — {cashierPrinter.deviceName || 'لم تُحفظ طابعة'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => runPrinterAction('search')}
                    disabled={!!printerBusy}
                    className="btn-secondary flex items-center gap-2 disabled:opacity-50"
                  >
                    <Bluetooth size={16} />
                    {printerBusy === 'search' ? 'جار البحث...' : 'بحث وربط طابعة'}
                  </button>
                  <button
                    onClick={() => runPrinterAction('reconnect')}
                    disabled={!!printerBusy || !cashierPrinter.deviceId}
                    className="btn-secondary flex items-center gap-2 disabled:opacity-50"
                  >
                    <RotateCcw size={16} />
                    {printerBusy === 'reconnect' ? 'جار إعادة الاتصال...' : 'إعادة الاتصال'}
                  </button>
                  <button
                    onClick={() => runPrinterAction('disconnect')}
                    disabled={!!printerBusy || !bluetoothConnected}
                    className="btn-secondary flex items-center gap-2 disabled:opacity-50"
                  >
                    <XCircle size={16} />
                    فصل الاتصال
                  </button>
                </div>
              </div>
            )}

            {appleMobileDevice && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
                لطباعة الفاتورة على iPhone أو iPad، افتح الفاتورة واضغط «طباعة» ثم اختر طابعة AirPrint المتاحة من نافذة iOS. اختيار الطابعة وإعدادها الافتراضي يتمان من النظام؛ طابعات Bluetooth غير المتوافقة مع AirPrint تحتاج تطبيق الشركة المصنّعة أو تكاملاً أصليًا غير موجود في تطبيق الويب.
              </div>
            )}

            {!appleMobileDevice && (
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="label">اسم الجهاز</label>
                  <input
                    className="input"
                    value={cashierPrinter.deviceName}
                    onChange={(event) => updatePrinter({ deviceName: event.target.value })}
                    placeholder="طابعة الكاشير"
                  />
                </div>
                <div>
                  <label className="label">معرّف الجهاز أو عنوانه</label>
                  <input
                    className="input"
                    value={cashierPrinter.deviceId || cashierPrinter.deviceAddress}
                    onChange={(event) => updatePrinter({ deviceId: event.target.value, deviceAddress: event.target.value })}
                    dir="ltr"
                    placeholder="اختياري"
                  />
                </div>
              </div>
            )}

            {cashierPrinter.connectionType === 'network' && (
              <div className="grid gap-3 md:grid-cols-[1fr,160px]">
                <div>
                  <label className="label">IP الطابعة</label>
                  <input
                    className="input"
                    placeholder="192.168.1.100"
                    value={cashierPrinter.ip}
                    onChange={(event) => updatePrinter({ ip: event.target.value })}
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="label">المنفذ (Port)</label>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    value={cashierPrinter.port}
                    onChange={(event) => updatePrinter({ port: Number(event.target.value) || 3002 })}
                    dir="ltr"
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label className="label">عرض الورق</label>
                <div className="flex gap-2">
                  {(['58mm', '80mm'] as const).map((size) => (
                    <button
                      key={size}
                      onClick={() => updatePrinter({ paperWidth: size })}
                      className={`flex-1 rounded-xl border-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                        cashierPrinter.paperWidth === size
                          ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-950'
                          : 'border-gray-100 text-gray-600 dark:border-gray-800'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">مقاس الخط</label>
                <input
                  className="input"
                  type="number"
                  min={0.75}
                  max={1.4}
                  step={0.05}
                  value={cashierPrinter.fontScale}
                  onChange={(event) => updatePrinter({ fontScale: Number(event.target.value) || 1 })}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="label">عدد المحاولات</label>
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={5}
                  value={cashierPrinter.retryAttempts}
                  onChange={(event) => updatePrinter({ retryAttempts: Number(event.target.value) || 0 })}
                  dir="ltr"
                />
              </div>
            </div>

            <div className="rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800">
              <span className="text-gray-400">آخر اتصال: </span>
              <span className="font-semibold text-gray-900 dark:text-white">
                {cashierPrinter.lastConnected ? new Date(cashierPrinter.lastConnected).toLocaleString('ar-EG') : 'لم يتم الاتصال بعد'}
              </span>
            </div>

            {!appleMobileDevice ? (
              <div className="grid gap-2 sm:grid-cols-3">
                <button
                  onClick={() => runPrinterAction('connect')}
                  disabled={!!printerBusy || !cashierPrinter.isEnabled}
                  className="btn-secondary flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <PlugZap size={16} />
                  {printerBusy === 'connect' ? 'جار الاختبار...' : 'اختبار اتصال'}
                </button>
                <button
                  onClick={() => runPrinterAction('arabic')}
                  disabled={!!printerBusy || !cashierPrinter.isEnabled}
                  className="btn-secondary flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Printer size={16} />
                  {printerBusy === 'arabic' ? 'جار الطباعة...' : 'اختبار عربي'}
                </button>
                <button
                  onClick={() => runPrinterAction('qr')}
                  disabled={!!printerBusy || !cashierPrinter.isEnabled}
                  className="btn-secondary flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <QrCode size={16} />
                  {printerBusy === 'qr' ? 'جار الطباعة...' : 'اختبار QR'}
                </button>
              </div>
            ) : (
              <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                لا يمكن اختبار اتصال Bluetooth أو إرسال ESC/POS مباشرة من iOS. اختبر الطباعة عبر AirPrint من زر «طباعة عبر النظام» داخل فاتورة محفوظة.
              </p>
            )}

            {printerStatus && (
              <div
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${
                  printerStatus.ok
                    ? 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300'
                    : 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'
                }`}
              >
                {printerStatus.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                {printerStatus.message}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
            <div>
              <p className="text-sm font-semibold">طباعة تلقائية بعد الدفع</p>
              <p className="mt-0.5 text-xs text-gray-400">
                {appleMobileDevice ? 'غير متاحة على iOS؛ افتح الفاتورة واضغط طباعة لتأكيدها من نافذة النظام.' : 'فشل الطباعة لا يمنع إتمام البيع.'}
              </p>
            </div>
            <button
              onClick={() => setAutoPrint(!autoPrint)}
              disabled={appleMobileDevice}
              className={`relative h-6 w-12 rounded-full transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                autoPrint ? 'bg-brand-500' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  autoPrint ? 'start-6' : 'start-0.5'
                }`}
              />
            </button>
          </div>
        </div>
      )}

      {activeTab === 'language' && (
        <div className="card space-y-4 p-5">
          <h3 className="font-bold text-gray-900 dark:text-white">اللغة والعرض</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { id: 'ar', label: 'عربي' },
              { id: 'en', label: 'الإنجليزية' },
            ].map((lang) => (
              <button
                key={lang.id}
                onClick={() => setLanguage(lang.id as 'ar' | 'en')}
                className={`rounded-2xl border-2 p-4 text-center font-bold transition-all ${
                  language === lang.id
                    ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-950'
                    : 'border-gray-100 text-gray-600 dark:border-gray-800'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="card mx-auto max-w-md space-y-4 p-5">
          <h3 className="font-bold text-gray-900 dark:text-white">تغيير كلمة المرور</h3>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="label">كلمة المرور الحالية</label>
              <input
                className="input"
                type="password"
                value={oldPassword}
                onChange={(event) => setOldPassword(event.target.value)}
                autoComplete="current-password"
              />
            </div>
            <div>
              <label className="label">كلمة المرور الجديدة</label>
              <input
                className="input"
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
              />
            </div>
            <div>
              <label className="label">تأكيد كلمة المرور الجديدة</label>
              <input
                className="input"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
              />
            </div>
            <button type="submit" className="btn-brand flex w-full items-center justify-center gap-2" disabled={changingPassword}>
              {changingPassword ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Save size={16} />}
              تغيير كلمة المرور
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
