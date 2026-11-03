'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bell, CalendarClock, Check, CircleAlert, Copy, Eye, Filter, Loader2, PenSquare, RefreshCw, Save, ShieldAlert, Tag, Trash2, Megaphone } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminNotificationsApi } from '@/lib/api';
import { cn, formatDate } from '@/lib/utils';

type CampaignKind = 'OFFER' | 'PROMO_CODE' | 'ANNOUNCEMENT';

type Campaign = {
  id: string;
  kind: CampaignKind;
  title: string;
  titleAr?: string | null;
  message: string;
  messageAr?: string | null;
  code?: string | null;
  discountPercent?: number | null;
  targetUrl?: string | null;
  isActive: boolean;
  startsAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: string;
  } | null;
};

type CampaignForm = {
  kind: CampaignKind;
  title: string;
  titleAr: string;
  message: string;
  messageAr: string;
  code: string;
  discountPercent: string;
  targetUrl: string;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
};

const emptyForm: CampaignForm = {
  kind: 'OFFER',
  title: '',
  titleAr: '',
  message: '',
  messageAr: '',
  code: '',
  discountPercent: '',
  targetUrl: '',
  startsAt: '',
  expiresAt: '',
  isActive: true,
};

const kindBadge: Record<CampaignKind, string> = {
  OFFER: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  PROMO_CODE: 'bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300',
  ANNOUNCEMENT: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
};

function campaignKindLabel(kind: CampaignKind) {
  switch (kind) {
    case 'PROMO_CODE':
      return 'كود خصم';
    case 'OFFER':
      return 'عرض';
    default:
      return 'إعلان';
  }
}

function toInputDate(value?: string | null) {
  return value ? new Date(value).toISOString().slice(0, 16) : '';
}

function parseOptionalNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export default function AdminNotificationsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CampaignForm>(emptyForm);
  const [search, setSearch] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | CampaignKind>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');

  const load = async () => {
    setLoading(true);
    try {
      const data: any = await adminNotificationsApi.list({
        search: search.trim() || undefined,
        kind: filterKind === 'all' ? undefined : filterKind,
        status: filterStatus === 'all' ? undefined : filterStatus,
      });
      setCampaigns(Array.isArray(data?.campaigns) ? data.campaigns : []);
    } catch (error: any) {
      toast.error(error?.message || 'تعذر تحميل الإشعارات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reset = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const startEdit = (campaign: Campaign) => {
    setEditingId(campaign.id);
    setForm({
      kind: campaign.kind,
      title: campaign.title,
      titleAr: campaign.titleAr || '',
      message: campaign.message,
      messageAr: campaign.messageAr || '',
      code: campaign.code || '',
      discountPercent: campaign.discountPercent != null ? String(campaign.discountPercent) : '',
      targetUrl: campaign.targetUrl || '',
      startsAt: toInputDate(campaign.startsAt),
      expiresAt: toInputDate(campaign.expiresAt),
      isActive: campaign.isActive,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!form.title.trim() || !form.message.trim()) {
      toast.error('العنوان والوصف مطلوبان');
      return;
    }
    if (form.kind === 'PROMO_CODE' && !form.code.trim()) {
      toast.error('كود الخصم مطلوب');
      return;
    }

    const payload = {
      kind: form.kind,
      title: form.title.trim(),
      titleAr: form.titleAr.trim() || undefined,
      message: form.message.trim(),
      messageAr: form.messageAr.trim() || undefined,
      code: form.code.trim() || undefined,
      discountPercent: parseOptionalNumber(form.discountPercent),
      targetUrl: form.targetUrl.trim() || undefined,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : undefined,
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : undefined,
      isActive: form.isActive,
    };

    try {
      setSaving(true);
      if (editingId) {
        await adminNotificationsApi.update(editingId, payload);
        toast.success('تم تحديث الإشعار');
      } else {
        await adminNotificationsApi.create(payload);
        toast.success('تمت إضافة الإشعار وإرساله للمستخدمين');
      }
      reset();
      await load();
    } catch (error: any) {
      toast.error(error?.message || 'تعذر حفظ الإشعار');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm('هل تريد حذف هذه الحملة؟')) return;
    try {
      setSaving(true);
      await adminNotificationsApi.delete(id);
      toast.success('تم حذف الإشعار');
      if (editingId === id) reset();
      await load();
    } catch (error: any) {
      toast.error(error?.message || 'تعذر الحذف');
    } finally {
      setSaving(false);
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

  const stats = useMemo(() => {
    const active = campaigns.filter((item) => item.isActive).length;
    const promos = campaigns.filter((item) => item.kind === 'PROMO_CODE').length;
    const offers = campaigns.filter((item) => item.kind === 'OFFER').length;
    const announcements = campaigns.filter((item) => item.kind === 'ANNOUNCEMENT').length;
    return { active, promos, offers, announcements };
  }, [campaigns]);

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <Megaphone size={14} />
              لوحة إدارة الإشعارات
            </div>
            <h1 className="mt-3 text-2xl font-black text-gray-900 dark:text-white">إدارة العروض وأكواد الخصم</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              أضف إعلانًا أو عرضًا أو كود خصم، وسيصل إشعار تلقائي إلى مستخدمي المتجر.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={load} className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200 dark:hover:bg-gray-800">
              <RefreshCw size={16} />
              تحديث
            </button>
            <button onClick={reset} className="inline-flex items-center gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-900 dark:bg-brand-950 dark:text-brand-300">
              <Save size={16} />
              إشعار جديد
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-4">
          {[
            { label: 'الإجمالي', value: campaigns.length, icon: Bell },
            { label: 'النشط', value: stats.active, icon: Check },
            { label: 'العروض', value: stats.offers, icon: Tag },
            { label: 'الأكواد', value: stats.promos, icon: Copy },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-800">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
                <Icon size={15} className="text-brand-500" />
                {label}
              </div>
              <p className="mt-2 text-2xl font-black text-gray-900 dark:text-white">{value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <form onSubmit={submit} className="rounded-[28px] border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-gray-900 dark:text-white">{editingId ? 'تعديل الحملة' : 'إضافة حملة جديدة'}</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">املأ الحقول الأساسية ثم احفظ لتصلك الإشعارات للمستخدمين مباشرة.</p>
            </div>
            {editingId ? (
              <button type="button" onClick={reset} className="rounded-2xl border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-gray-800">
                إلغاء التعديل
              </button>
            ) : null}
          </div>

          <div className="mt-5 grid gap-4">
            <div>
              <label className="label">نوع الحملة</label>
              <select value={form.kind} onChange={(e) => setForm((prev) => ({ ...prev, kind: e.target.value as CampaignKind }))} className="input">
                <option value="OFFER">عرض</option>
                <option value="PROMO_CODE">كود خصم</option>
                <option value="ANNOUNCEMENT">إعلان</option>
              </select>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="label">العنوان</label>
                <input className="input" value={form.title} onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))} placeholder="خصم 20% لفترة محدودة" />
              </div>
              <div>
                <label className="label">العنوان بالعربية</label>
                <input className="input" value={form.titleAr} onChange={(e) => setForm((prev) => ({ ...prev, titleAr: e.target.value }))} placeholder="عرض خاص لفترة محدودة" />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="label">الوصف</label>
                <textarea className="input min-h-28" value={form.message} onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))} placeholder="اكتب وصفًا واضحًا للعرض أو الكود" />
              </div>
              <div>
                <label className="label">الوصف بالعربية</label>
                <textarea className="input min-h-28" value={form.messageAr} onChange={(e) => setForm((prev) => ({ ...prev, messageAr: e.target.value }))} placeholder="اكتب الوصف العربي" />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="label">كود الخصم</label>
                <input className="input font-mono uppercase" value={form.code} onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))} placeholder="SAVE20" dir="ltr" />
              </div>
              <div>
                <label className="label">نسبة الخصم %</label>
                <input className="input" type="number" min="0" max="100" step="0.01" value={form.discountPercent} onChange={(e) => setForm((prev) => ({ ...prev, discountPercent: e.target.value }))} placeholder="20" dir="ltr" />
              </div>
            </div>

            <div>
              <label className="label">رابط العرض</label>
              <input className="input" value={form.targetUrl} onChange={(e) => setForm((prev) => ({ ...prev, targetUrl: e.target.value }))} placeholder="https://..." dir="ltr" />
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="label">بداية العرض</label>
                <input className="input" type="datetime-local" value={form.startsAt} onChange={(e) => setForm((prev) => ({ ...prev, startsAt: e.target.value }))} dir="ltr" />
              </div>
              <div>
                <label className="label">نهاية العرض</label>
                <input className="input" type="datetime-local" value={form.expiresAt} onChange={(e) => setForm((prev) => ({ ...prev, expiresAt: e.target.value }))} dir="ltr" />
              </div>
            </div>

            <label className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-700 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
              />
              تفعيل الحملة وإرسالها للمستخدمين
            </label>

            <button type="submit" disabled={saving} className="btn-brand flex items-center justify-center gap-2 py-3.5 text-base font-black disabled:opacity-60">
              {saving ? <Loader2 className="animate-spin" size={18} /> : editingId ? <PenSquare size={18} /> : <Save size={18} />}
              {editingId ? 'حفظ التعديل' : 'نشر الإشعار'}
            </button>
          </div>
        </form>

        <div className="space-y-4">
          <div className="rounded-[28px] border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-lg font-black text-gray-900 dark:text-white">الحملات المنشورة</h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">يمكنك تعديل الحملة أو حذفها، وسيتم إرسال إشعار للمستخدمين بعد كل عملية.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Filter size={15} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input className="input pe-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث..." />
                </div>
                <select className="input min-w-32" value={filterKind} onChange={(e) => setFilterKind(e.target.value as any)}>
                  <option value="all">الأنواع</option>
                  <option value="OFFER">العروض</option>
                  <option value="PROMO_CODE">الأكواد</option>
                  <option value="ANNOUNCEMENT">الإعلانات</option>
                </select>
                <select className="input min-w-32" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as any)}>
                  <option value="all">الحالة</option>
                  <option value="active">نشط</option>
                  <option value="inactive">غير نشط</option>
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="rounded-[28px] border border-gray-200 bg-white p-10 text-center shadow-sm dark:border-gray-800 dark:bg-gray-900">
              <Loader2 className="mx-auto animate-spin text-brand-500" size={24} />
              <p className="mt-3 text-sm text-gray-500">جاري تحميل الحملات...</p>
            </div>
          ) : campaigns.length === 0 ? (
            <div className="rounded-[28px] border border-dashed border-gray-300 bg-white p-10 text-center shadow-sm dark:border-gray-700 dark:bg-gray-900">
              <CircleAlert className="mx-auto text-gray-300 dark:text-gray-600" size={32} />
              <p className="mt-3 text-sm font-semibold text-gray-500">لا توجد حملات بعد</p>
            </div>
          ) : (
            <div className="space-y-3">
              {campaigns.map((campaign) => (
                <article key={campaign.id} className="rounded-[24px] border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-black text-gray-900 dark:text-white">{campaign.titleAr || campaign.title}</h3>
                        <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold', kindBadge[campaign.kind])}>{campaignKindLabel(campaign.kind)}</span>
                        <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold', campaign.isActive ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300')}>
                          {campaign.isActive ? 'نشط' : 'متوقف'}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-gray-500 dark:text-gray-400">{campaign.messageAr || campaign.message}</p>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {campaign.code ? (
                          <button
                            type="button"
                            onClick={() => copyCode(campaign.code)}
                            className="inline-flex items-center gap-2 rounded-2xl border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-700 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
                          >
                            <Copy size={14} />
                            {campaign.code}
                          </button>
                        ) : null}
                        {typeof campaign.discountPercent === 'number' ? (
                          <span className="rounded-2xl bg-brand-50 px-3 py-2 text-sm font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                            خصم {campaign.discountPercent}%
                          </span>
                        ) : null}
                        {campaign.targetUrl ? (
                          <a href={campaign.targetUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200 dark:hover:bg-gray-800">
                            <Eye size={14} />
                            فتح الرابط
                          </a>
                        ) : null}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-gray-400">
                        <span className="inline-flex items-center gap-1"><CalendarClock size={13} /> {formatDate(campaign.createdAt)}</span>
                        <span>بواسطة {campaign.createdBy?.firstName ? `${campaign.createdBy.firstName} ${campaign.createdBy.lastName}` : 'الإدارة'}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 xl:justify-end">
                      <button type="button" onClick={() => startEdit(campaign)} className="inline-flex items-center gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-900 dark:bg-brand-950 dark:text-brand-300">
                        <PenSquare size={15} />
                        تعديل
                      </button>
                      <button type="button" onClick={() => remove(campaign.id)} className="inline-flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                        <Trash2 size={15} />
                        حذف
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
