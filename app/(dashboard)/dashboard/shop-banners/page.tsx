'use client';

import { ChangeEvent, useEffect, useState } from 'react';
import Image from 'next/image';
import { ImagePlus, Loader2, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';

type Banner = { id: string; title: string; description: string | null; buttonText: string | null; buttonUrl: string | null; desktopImage: string; mobileImage: string | null; placement: 'HERO' | 'INLINE'; sortOrder: number; isActive: boolean; startsAt: string | null; endsAt: string | null };
type LinkType = 'none' | 'page' | 'category' | 'product' | 'custom';
type CatalogTarget = { id: string; name: string; nameAr?: string | null; price?: number; category?: { name?: string; nameAr?: string | null } | null };
type FormState = Omit<Banner, 'id'> & { id?: string; linkType: LinkType; linkTarget: string };
const blank: FormState = { title: '', description: '', buttonText: '', buttonUrl: '', linkType: 'none', linkTarget: '', desktopImage: '', mobileImage: '', placement: 'HERO', sortOrder: 0, isActive: true, startsAt: '', endsAt: '' };

const SHOP_PAGES = [
  { path: '/', label: 'الصفحة الرئيسية' },
  { path: '/categories', label: 'كل الأقسام' },
  { path: '/offers', label: 'العروض والخصومات' },
  { path: '/services', label: 'خدمات المتجر' },
  { path: '/about', label: 'من نحن' },
  { path: '/contact', label: 'تواصل معنا' },
  { path: '/returns', label: 'الاستبدال والاسترجاع' },
];

function getLinkTarget(buttonUrl: string | null) {
  if (!buttonUrl) return { linkType: 'none' as LinkType, linkTarget: '' };
  const page = SHOP_PAGES.find(({ path }) => path === buttonUrl);
  if (page) return { linkType: 'page' as LinkType, linkTarget: page.path };
  const category = buttonUrl.match(/^\/category\/([^/?#]+)/);
  if (category) return { linkType: 'category' as LinkType, linkTarget: category[1] };
  const product = buttonUrl.match(/^\/product\/([^/?#]+)/);
  if (product) return { linkType: 'product' as LinkType, linkTarget: product[1] };
  return { linkType: 'custom' as LinkType, linkTarget: buttonUrl };
}

export default function ShopBannersPage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [form, setForm] = useState<FormState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<'desktopImage' | 'mobileImage' | null>(null);
  const [categories, setCategories] = useState<CatalogTarget[]>([]);
  const [products, setProducts] = useState<CatalogTarget[]>([]);
  const [targetsLoading, setTargetsLoading] = useState(false);
  const [targetsLoaded, setTargetsLoaded] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const loadTargets = async () => {
    if (targetsLoaded || targetsLoading) return;
    setTargetsLoading(true);
    try {
      const res = await fetch('/api/shop/catalog?limit=500', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'تعذر تحميل الأقسام والمنتجات.');
      const data = json.data || json;
      setCategories(Array.isArray(data.categories) ? data.categories : []);
      setProducts(Array.isArray(data.products) ? data.products : []);
      setTargetsLoaded(true);
    } catch (error: any) {
      toast.error(error.message || 'تعذر تحميل الأقسام والمنتجات.');
    } finally {
      setTargetsLoading(false);
    }
  };
  const openForm = (banner?: Banner) => {
    if (!banner) {
      setForm({ ...blank });
    } else {
      setForm({
        ...banner,
        ...getLinkTarget(banner.buttonUrl),
        startsAt: banner.startsAt?.slice(0, 16) || '',
        endsAt: banner.endsAt?.slice(0, 16) || '',
      });
    }
    setProductSearch('');
    void loadTargets();
  };
  const load = async () => {
    setLoading(true);
    try { const res = await fetch('/api/dashboard/shop-banners'); const json = await res.json(); if (!res.ok) throw new Error(json.error || 'تعذر تحميل البنرات.'); setBanners(json.data || []); }
    catch (error: any) { toast.error(error.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const upload = async (field: 'desktopImage' | 'mobileImage', event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; if (!file) return;
    setUploading(field);
    try { const body = new FormData(); body.set('file', file); const res = await fetch('/api/dashboard/shop-banners/upload', { method: 'POST', body }); const json = await res.json(); if (!res.ok) throw new Error(json.error || 'تعذر رفع الصورة.'); setForm((current) => current ? { ...current, [field]: json.data.url } : current); toast.success('تم رفع الصورة.'); }
    catch (error: any) { toast.error(error.message); }
    finally { setUploading(null); event.target.value = ''; }
  };
  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const { id, linkType, linkTarget, ...payload } = form;
      const buttonUrl = linkType === 'page'
        ? linkTarget
        : linkType === 'category'
          ? `/category/${linkTarget}`
          : linkType === 'product'
            ? `/product/${linkTarget}`
            : linkType === 'custom'
              ? linkTarget.trim()
              : '';
      const saveRes = await fetch('/api/dashboard/shop-banners', { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(id ? { id, ...payload, buttonUrl } : { ...payload, buttonUrl }) });
      const json = await saveRes.json(); if (!saveRes.ok) throw new Error(json.error || 'تعذر حفظ البنر.');
      toast.success('تم حفظ البنر.'); setForm(null); await load();
    } catch (error: any) { toast.error(error.message); }
    finally { setSaving(false); }
  };
  const change = async (banner: Banner, payload: Record<string, unknown>) => {
    try { const res = await fetch('/api/dashboard/shop-banners', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: banner.id, ...payload }) }); const json = await res.json(); if (!res.ok) throw new Error(json.error || 'تعذر تحديث البنر.'); await load(); }
    catch (error: any) { toast.error(error.message); }
  };
  const filteredProducts = products.filter((product) =>
    `${product.nameAr || ''} ${product.name} ${product.category?.nameAr || ''} ${product.category?.name || ''}`
      .toLocaleLowerCase()
      .includes(productSearch.trim().toLocaleLowerCase()),
  );
  return <div className="mx-auto max-w-6xl space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-black">إدارة البنرات</h1><p className="mt-1 text-sm text-gray-500">أضف صور العروض ورسائلها ورتّب ظهورها في واجهة المتجر.</p></div><button type="button" onClick={() => openForm()} className="btn-brand inline-flex items-center gap-2"><Plus size={18}/>بنر جديد</button></header>
    {loading ? <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-500"/></div> : banners.length ? <div className="grid gap-4 md:grid-cols-2">{banners.map((banner) => <article key={banner.id} className="card overflow-hidden"><Image src={banner.desktopImage} alt={banner.title} width={960} height={360} unoptimized className="h-44 w-full object-cover"/><div className="space-y-3 p-4"><div className="flex items-start justify-between gap-3"><div><h2 className="font-black">{banner.title}</h2><p className="mt-1 line-clamp-2 text-sm text-gray-500">{banner.description}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${banner.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{banner.isActive ? 'مفعّل' : 'متوقف'}</span></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => openForm(banner)} className="btn-ghost inline-flex items-center gap-2 border border-gray-200"><Pencil size={15}/>تعديل</button><button type="button" onClick={() => void change(banner, { isActive: !banner.isActive })} className="btn-ghost border border-gray-200">{banner.isActive ? 'إيقاف' : 'تفعيل'}</button><button type="button" onClick={() => { if (window.confirm('هل تريد حذف هذا البنر؟')) void change(banner, { action: 'delete' }); }} className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600"><Trash2 size={15}/>حذف</button></div></div></article>)}</div> : <div className="card p-10 text-center text-sm text-gray-500">لا توجد بنرات بعد. أضف أول بنر ليظهر في المتجر.</div>}
    {form && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setForm(null)}><section role="dialog" aria-modal="true" aria-label="تحرير بنر" onClick={(event) => event.stopPropagation()} className="max-h-[94dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-gray-900 sm:rounded-3xl sm:p-6"><header className="mb-5 flex items-center justify-between"><h2 className="text-xl font-black">{form.id ? 'تعديل البنر' : 'إضافة بنر'}</h2><button type="button" onClick={() => setForm(null)} aria-label="إغلاق"><X/></button></header><div className="grid gap-4 sm:grid-cols-2">
      <label className="label sm:col-span-2">العنوان<input className="input mt-1" maxLength={180} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}/></label>
      <label className="label sm:col-span-2">الوصف<textarea className="input mt-1" rows={3} value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })}/></label>
      {(['desktopImage', 'mobileImage'] as const).map((field) => <div key={field} className="space-y-2"><span className="label">{field === 'desktopImage' ? 'صورة الكمبيوتر (مطلوبة)' : 'صورة الهاتف (اختيارية)'}</span><label className="flex min-h-28 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-gray-300 bg-gray-50 dark:border-gray-700 dark:bg-gray-800">{form[field] ? <Image src={form[field]!} alt="معاينة" width={640} height={240} unoptimized className="h-32 w-full object-cover"/> : <span className="flex items-center gap-2 text-sm text-gray-500"><ImagePlus size={18}/>اختر صورة</span>}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(e) => void upload(field, e)}/></label>{uploading === field && <p className="text-xs text-brand-600">جارٍ الرفع…</p>}</div>)}
      <label className="label">موضع العرض<select className="input mt-1" value={form.placement} onChange={(e) => setForm({ ...form, placement: e.target.value as Banner['placement'] })}><option value="HERO">البنر الرئيسي</option><option value="INLINE">بين أقسام المنتجات</option></select></label>
      <label className="label">نص الزر<input className="input mt-1" placeholder="مثال: تسوق الآن" value={form.buttonText || ''} onChange={(e) => setForm({ ...form, buttonText: e.target.value })}/></label>
      <div className="space-y-2 sm:col-span-2">
        <label className="label" htmlFor="banner-link-type">وجهة الزر</label>
        <select id="banner-link-type" className="input" value={form.linkType} onChange={(e) => setForm({ ...form, linkType: e.target.value as LinkType, linkTarget: '' })}>
          <option value="none">بدون رابط</option>
          <option value="page">صفحة من المتجر</option>
          <option value="category">قسم من الأقسام</option>
          <option value="product">منتج محدد</option>
          <option value="custom">رابط مخصص</option>
        </select>
        {form.linkType === 'page' && (
          <select className="input" aria-label="اختر صفحة المتجر" value={form.linkTarget} onChange={(e) => setForm({ ...form, linkTarget: e.target.value })}>
            <option value="">اختر صفحة</option>
            {SHOP_PAGES.map((page) => <option key={page.path} value={page.path}>{page.label}</option>)}
          </select>
        )}
        {form.linkType === 'category' && (
          <select className="input" aria-label="اختر قسمًا" value={form.linkTarget} disabled={targetsLoading} onChange={(e) => setForm({ ...form, linkTarget: e.target.value })}>
            <option value="">{targetsLoading ? 'جارٍ تحميل الأقسام…' : 'اختر قسمًا'}</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.nameAr || category.name}</option>)}
          </select>
        )}
        {form.linkType === 'product' && (
          <div className="space-y-2">
            <input className="input" aria-label="ابحث عن منتج" placeholder="ابحث باسم المنتج أو القسم…" value={productSearch} onChange={(e) => setProductSearch(e.target.value)} />
            <select className="input" aria-label="اختر منتجًا" value={form.linkTarget} disabled={targetsLoading} onChange={(e) => setForm({ ...form, linkTarget: e.target.value })}>
              <option value="">{targetsLoading ? 'جارٍ تحميل المنتجات…' : products.length ? 'اختر منتجًا' : 'لا توجد منتجات متاحة'}</option>
              {filteredProducts.map((product) => <option key={product.id} value={product.id}>{product.nameAr || product.name}{product.category ? ` — ${product.category.nameAr || product.category.name}` : ''}{typeof product.price === 'number' ? ` — ${product.price}` : ''}</option>)}
            </select>
          </div>
        )}
        {form.linkType === 'custom' && (
          <div>
            <input className="input" type="url" dir="ltr" placeholder="https://example.com أو /offers" value={form.linkTarget} onChange={(e) => setForm({ ...form, linkTarget: e.target.value })} />
            <p className="mt-1 text-xs text-gray-500">استخدم رابطًا داخليًا يبدأ بـ / أو رابطًا خارجيًا آمنًا يبدأ بـ https://.</p>
          </div>
        )}
        {form.linkType === 'category' && !targetsLoading && categories.length === 0 && <p className="text-xs text-amber-600">لا توجد أقسام متاحة للاختيار حالياً.</p>}
      </div>
      <label className="label">ترتيب العرض<input type="number" className="input mt-1" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}/></label>
      <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })}/>بنر مفعّل</label>
      <label className="label">بداية العرض<input type="datetime-local" className="input mt-1" value={form.startsAt || ''} onChange={(e) => setForm({ ...form, startsAt: e.target.value })}/></label><label className="label">نهاية العرض<input type="datetime-local" className="input mt-1" value={form.endsAt || ''} onChange={(e) => setForm({ ...form, endsAt: e.target.value })}/></label>
    </div><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setForm(null)} className="btn-ghost">إلغاء</button><button type="button" disabled={saving || !form.title.trim() || !form.desktopImage || (form.linkType !== 'none' && !form.linkTarget.trim())} onClick={() => void save()} className="btn-brand inline-flex items-center gap-2 disabled:opacity-50">{saving ? <Loader2 className="animate-spin" size={17}/> : <Save size={17}/>}حفظ</button></div></section></div>}
  </div>;
}
