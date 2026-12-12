'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, FileDown, LoaderCircle } from 'lucide-react';
import { branchesApi, categoriesApi, productImportExportApi, productsApi } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { useSettingsStore } from '@/stores/settings.store';

type ExportScope = 'all' | 'count' | 'page' | 'range';
type ExportField = 'name' | 'sku' | 'barcode' | 'category' | 'price' | 'stock';
type ExportProduct = {
  id: string;
  name: string;
  nameAr?: string | null;
  sku?: string | null;
  barcode?: string | null;
  price: number;
  category?: { name?: string | null; nameAr?: string | null } | null;
  inventory?: Array<{ quantity: number }>;
};
type Option = { id: string; name: string; nameAr?: string | null; tenantId?: string | null };

const FIELD_LABELS: Record<ExportField, string> = {
  name: 'اسم المنتج',
  sku: 'SKU',
  barcode: 'الباركود',
  category: 'التصنيف',
  price: 'سعر البيع',
  stock: 'الكمية المتاحة',
};
const PAGE_SIZE = 200;
const MAX_EXPORT_PRODUCTS = 10_000;
const ROWS_PER_PAGE = 15;

function unwrapList(result: any) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.data?.data)) return result.data.data;
  return [];
}

function getPageData(response: any) {
  const data = Array.isArray(response?.data?.data)
    ? response.data.data
    : Array.isArray(response?.data)
      ? response.data
      : Array.isArray(response)
        ? response
        : [];
  const meta = response?.data?.meta || response?.meta || {};
  return { data: data as ExportProduct[], meta };
}

function splitCanvasText(context: CanvasRenderingContext2D, value: string, maxWidth: number, maxLines: number) {
  const words = String(value || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || context.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }
    lines.push(current);
    current = word;
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const visible = lines.slice(0, maxLines);
  let last = `${visible[maxLines - 1].replace(/[.…]+$/g, '')}…`;
  while (last.length > 1 && context.measureText(last).width > maxWidth) {
    last = `${Array.from(last).slice(0, -2).join('')}…`;
  }
  visible[maxLines - 1] = last;
  return visible;
}

function drawCellText(
  context: CanvasRenderingContext2D,
  text: string,
  left: number,
  right: number,
  top: number,
  height: number,
  options: { numeric?: boolean; header?: boolean; maxLines?: number; fontFamily?: string } = {},
) {
  const value = String(text ?? '');
  const numeric = options.numeric || /^[\x00-\x7f]*$/.test(value);
  const rtl = !numeric && /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/.test(value);
  context.direction = rtl ? 'rtl' : 'ltr';
  context.textAlign = options.numeric ? 'center' : rtl ? 'right' : 'left';
  context.textBaseline = 'middle';
  context.fillStyle = '#20242c';
  const fontFamily = options.fontFamily || 'Tahoma, Arial, sans-serif';
  context.font = options.header ? `700 14px ${fontFamily}` : `400 13px ${fontFamily}`;
  const padding = 9;
  const textWidth = Math.max(8, right - left - padding * 2);
  const lines = splitCanvasText(context, value, textWidth, options.maxLines || 1);
  const lineHeight = 14;
  const startY = top + height / 2 - ((lines.length - 1) * lineHeight) / 2;
  const x = options.numeric ? (left + right) / 2 : rtl ? right - padding : left + padding;
  lines.forEach((line, index) => context.fillText(line, x, startY + index * lineHeight, textWidth));
}

async function loadExportLogo() {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  const loaded = new Promise<HTMLImageElement | null>((resolve) => {
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
  });
  image.src = `${window.location.origin}/logo-mark.png`;
  if (image.complete) return image.naturalWidth ? image : null;
  return loaded;
}

function drawPageCanvas(
  canvas: HTMLCanvasElement,
  products: ExportProduct[],
  fields: ExportField[],
  serialOffset: number,
  pageNumber: number,
  pageCount: number,
  totalProductCount: number,
  logo: HTMLImageElement | null,
) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('تعذر إنشاء محتوى PDF.');
  const scale = 2;
  canvas.width = 1100 * scale;
  canvas.height = 740 * scale;
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, 1100, 740);
  context.fillStyle = '#20242c';
  context.strokeStyle = '#d7dce1';

  const fontFamily = getComputedStyle(document.body).fontFamily || 'Tahoma, Arial, sans-serif';
  context.direction = 'rtl';
  context.textAlign = 'right';
  context.textBaseline = 'middle';
  if (logo) context.drawImage(logo, 1004, 26, 56, 56);
  context.fillStyle = '#a74921';
  context.font = '800 22px ' + fontFamily;
  context.fillText('أولاد أيمن للأدوات المنزلية', 990, 48, 280);
  context.fillStyle = '#68717d';
  context.font = '400 13px ' + fontFamily;
  context.fillText('تقرير المنتجات والمخزون', 990, 72, 280);
  context.direction = 'rtl';
  context.textAlign = 'left';
  context.font = '400 12px ' + fontFamily;
  context.fillText(`تاريخ الإنشاء: ${new Date().toLocaleDateString('ar-EG')}`, 40, 47, 260);
  context.fillText(`إجمالي المنتجات: ${totalProductCount.toLocaleString('ar-EG')}`, 40, 71, 260);

  context.fillStyle = '#20242c';
  context.direction = 'rtl';
  context.textAlign = 'right';
  context.font = '800 18px ' + fontFamily;
  context.fillText('قائمة المنتجات', 1060, 123);
  context.fillStyle = '#68717d';
  context.font = '400 12px ' + fontFamily;
  context.direction = 'ltr';
  context.textAlign = 'left';
  context.fillText(`${products.length.toLocaleString('en-US')} منتج في هذه الصفحة`, 40, 123);
  context.strokeStyle = '#a74921';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(40, 145);
  context.lineTo(1060, 145);
  context.stroke();

  const widthWeights: Record<ExportField, number> = {
    name: 29, sku: 14, barcode: 18, category: 17, price: 14, stock: 14,
  };
  const totalWidthWeight = 5 + fields.reduce((total, field) => total + widthWeights[field], 0);
  const columns: Array<{ field: ExportField | 'serial'; label: string; width: number }> = [
    { field: 'serial', label: 'م', width: (5 / totalWidthWeight) * 1020 },
    ...fields.map((field) => ({ field, label: FIELD_LABELS[field], width: (widthWeights[field] / totalWidthWeight) * 1020 })),
  ];
  const tableTop = 158;
  const tableLeft = 40;
  const tableRight = 1060;
  const headerHeight = 34;
  const rowHeight = 33;
  let currentRight = tableRight;
  const columnPositions = columns.map((column) => {
    const position = { ...column, left: currentRight - column.width, right: currentRight };
    currentRight = position.left;
    return position;
  });

  context.fillStyle = '#f5f6f7';
  context.fillRect(tableLeft, tableTop, tableRight - tableLeft, headerHeight);
  context.font = '700 14px ' + fontFamily;
  for (const column of columnPositions) {
    context.strokeStyle = '#cbd2d9';
    context.lineWidth = 1;
    context.strokeRect(column.left, tableTop, column.width, headerHeight);
    drawCellText(context, column.label, column.left, column.right, tableTop, headerHeight, { header: true, numeric: column.field === 'serial', fontFamily });
  }

  products.forEach((product, index) => {
    const values: Record<ExportField, string> = {
      name: product.nameAr || product.name || '',
      sku: product.sku || '',
      barcode: product.barcode || '',
      category: product.category?.nameAr || product.category?.name || '',
      price: Number.isFinite(Number(product.price)) ? Number(product.price).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '',
      stock: Number(product.inventory?.[0]?.quantity ?? 0).toLocaleString('en-US'),
    };
    const top = tableTop + headerHeight + index * rowHeight;
    context.fillStyle = index % 2 === 1 ? '#fafafa' : '#ffffff';
    context.fillRect(tableLeft, top, tableRight - tableLeft, rowHeight);
    context.font = '400 13px ' + fontFamily;
    for (const column of columnPositions) {
      context.strokeStyle = '#d7dce1';
      context.lineWidth = 1;
      context.strokeRect(column.left, top, column.width, rowHeight);
      const value = column.field === 'serial' ? (serialOffset + index + 1).toLocaleString('en-US') : values[column.field];
      drawCellText(context, value, column.left, column.right, top, rowHeight, {
        numeric: column.field === 'serial' || column.field === 'price' || column.field === 'stock' || column.field === 'sku' || column.field === 'barcode',
        maxLines: column.field === 'name' ? 2 : 1,
        fontFamily,
      });
    }
  });

  const footerY = tableTop + headerHeight + products.length * rowHeight + 16;
  context.strokeStyle = '#d7dce1';
  context.beginPath();
  context.moveTo(40, footerY);
  context.lineTo(1060, footerY);
  context.stroke();
  context.fillStyle = '#68717d';
  context.direction = 'rtl';
  context.textAlign = 'right';
  context.font = '400 11px ' + fontFamily;
  context.fillText('أولاد أيمن للأدوات المنزلية', 1060, footerY + 18);
  context.direction = 'ltr';
  context.textAlign = 'left';
  context.direction = 'rtl';
  context.fillText(`صفحة ${pageNumber} من ${pageCount}`, 40, footerY + 18);
}

export function PdfProductExport() {
  const { user } = useAuthStore();
  const { activeBranchId } = useSettingsStore();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<ExportScope>('all');
  const [count, setCount] = useState(50);
  const [page, setPage] = useState(1);
  const [pageFrom, setPageFrom] = useState(1);
  const [pageTo, setPageTo] = useState(1);
  const [categoryId, setCategoryId] = useState('');
  const [branchId, setBranchId] = useState(activeBranchId || user?.branchId || '');
  const [categories, setCategories] = useState<Option[]>([]);
  const [branches, setBranches] = useState<Option[]>([]);
  const [pageCount, setPageCount] = useState(1);
  const [selectedFields, setSelectedFields] = useState<Record<ExportField, boolean>>({
    name: true, sku: true, barcode: true, category: true, price: true, stock: true,
  });
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const exportLockRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setLoadingOptions(true);
    Promise.all([categoriesApi.list(), branchesApi.list()])
      .then(([categoryResult, branchResult]) => {
        setCategories(unwrapList(categoryResult));
        const loadedBranches = unwrapList(branchResult).filter((branch: Option) =>
          !user?.tenantId || !branch.tenantId || branch.tenantId === user.tenantId,
        );
        setBranches(loadedBranches);
        setBranchId((current) => current || activeBranchId || user?.branchId || loadedBranches[0]?.id || '');
      })
      .catch(() => toast.error('تعذر تحميل الفروع والتصنيفات'))
      .finally(() => setLoadingOptions(false));
  }, [activeBranchId, open, user?.branchId, user?.tenantId]);

  const visibleFields = useMemo(
    () => (Object.keys(selectedFields) as ExportField[]).filter((field) => selectedFields[field]),
    [selectedFields],
  );

  const loadProducts = async () => {
    if (!branchId) throw new Error('اختر الفرع الذي تريد تصدير مخزونه.');
    const requestPage = async (pageNumber: number) => {
      const response = await productsApi.list({
        branchId,
        withInventory: true,
        categoryId: categoryId || undefined,
        page: pageNumber,
        limit: PAGE_SIZE,
      });
      return getPageData(response);
    };

    if (scope === 'page') {
      const result = await requestPage(Math.max(1, page));
      const actualPageCount = Math.max(1, Number(result.meta.totalPages) || 1);
      setPageCount(actualPageCount);
      if (page > actualPageCount) throw new Error(`رقم الصفحة يتجاوز آخر صفحة متاحة (${actualPageCount}).`);
      return result.data;
    }

    if (scope === 'range') {
      const firstPage = Math.max(1, Math.min(pageFrom, pageTo));
      const lastPage = Math.max(firstPage, Math.max(pageFrom, pageTo));
      const first = await requestPage(firstPage);
      const totalPages = Math.max(1, Number(first.meta.totalPages) || 1);
      setPageCount(totalPages);
      const pages: ExportProduct[] = [...first.data];
      for (let current = firstPage + 1; current <= Math.min(lastPage, totalPages); current += 1) {
        pages.push(...(await requestPage(current)).data);
      }
      if (pages.length > MAX_EXPORT_PRODUCTS) {
        throw new Error(`نطاق الصفحات يتجاوز الحد الأقصى (${MAX_EXPORT_PRODUCTS.toLocaleString('ar-EG')} منتج) للملف الواحد.`);
      }
      return pages;
    }

    const first = await requestPage(1);
    const total = Math.max(0, Number(first.meta.total) || first.data.length);
    const totalPages = Math.max(1, Number(first.meta.totalPages) || Math.ceil(total / PAGE_SIZE));
    setPageCount(totalPages);
    if (total > MAX_EXPORT_PRODUCTS) {
      throw new Error(`يوجد ${total.toLocaleString('ar-EG')} منتج. اختر عدداً أو نطاق صفحات لا يتجاوز ${MAX_EXPORT_PRODUCTS.toLocaleString('ar-EG')} منتج في الملف الواحد.`);
    }

    const products = [...first.data];
    if (scope === 'count') {
      const targetCount = Math.min(count, total);
      for (let current = 2; current <= totalPages && products.length < targetCount; current += 1) {
        products.push(...(await requestPage(current)).data);
      }
      return products.slice(0, targetCount);
    }

    for (let current = 2; current <= totalPages; current += 1) {
      products.push(...(await requestPage(current)).data);
    }
    return products;
  };

  const createPdf = async () => {
    if (exportLockRef.current || generating) return;
    if (!visibleFields.some((field) => field === 'name' || field === 'price' || field === 'stock')) {
      toast.error('اختر عموداً واحداً على الأقل');
      return;
    }
    exportLockRef.current = true;
    setGenerating(true);
    setError('');
    setProgress('تحميل المنتجات من النظام…');
    let canvas: HTMLCanvasElement | null = null;
    try {
      const products = await loadProducts();
      if (!products.length) throw new Error('لا توجد منتجات مطابقة لنطاق التصدير.');
      const fields = visibleFields.filter((field) => products.some((product) => {
        if (field === 'name') return Boolean(product.nameAr || product.name);
        if (field === 'price') return Number.isFinite(Number(product.price));
        if (field === 'stock') return product.inventory?.[0]?.quantity !== undefined;
        if (field === 'sku') return Boolean(product.sku?.trim());
        if (field === 'barcode') return Boolean(product.barcode?.trim());
        return Boolean(product.category?.nameAr || product.category?.name);
      }));
      if (!fields.length) throw new Error('الأعمدة المختارة لا تحتوي على بيانات للتصدير.');

      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
      pdf.setProperties({
        title: 'قائمة منتجات أولاد أيمن',
        subject: 'قائمة المنتجات والمخزون',
        author: 'أولاد أيمن للأدوات المنزلية',
        creator: 'أولاد أيمن',
      });

      await document.fonts.ready;
      const fontFamily = getComputedStyle(document.body).fontFamily || 'Tahoma, Arial, sans-serif';
      await document.fonts.load(`400 13px ${fontFamily}`, 'قائمة المنتجات');
      const logo = await loadExportLogo();
      canvas = document.createElement('canvas');
      const totalPages = Math.ceil(products.length / ROWS_PER_PAGE);
      for (let offset = 0; offset < products.length; offset += ROWS_PER_PAGE) {
        setProgress(`تنسيق صفحة ${Math.floor(offset / ROWS_PER_PAGE) + 1} من ${totalPages}…`);
        const pageProducts = products.slice(offset, offset + ROWS_PER_PAGE);
        drawPageCanvas(canvas, pageProducts, fields, offset, Math.floor(offset / ROWS_PER_PAGE) + 1, totalPages, products.length, logo);
        if (offset > 0) pdf.addPage('a4', 'landscape');
        const pageImage = canvas.toDataURL('image/jpeg', 0.96);
        pdf.addImage(pageImage, 'JPEG', 5, 5, 287, 193, undefined, 'FAST');
      }

      const filename = `awlad-ayman-products-${new Date().toISOString().slice(0, 10)}.pdf`;
      pdf.save(filename);
      try {
        await productImportExportApi.process({
          mode: 'export',
          batchId: crypto.randomUUID(),
          productCount: products.length,
          scope,
          categoryId: categoryId || undefined,
          columns: fields,
        });
      } catch {
        toast('تم إنشاء الملف، لكن تعذّر تسجيل عملية التصدير.', { icon: '⚠️' });
      }
      toast.success(`تم تجهيز PDF ويضم ${products.length.toLocaleString('ar-EG')} منتج`);
      setOpen(false);
    } catch (exportError: any) {
      setError(exportError?.message || 'تعذر إنشاء ملف PDF');
      toast.error(exportError?.message || 'تعذر إنشاء ملف PDF');
    } finally {
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      exportLockRef.current = false;
      setGenerating(false);
      setProgress('');
    }
  };

  return (
    <>
      <button type="button" onClick={() => { setOpen(true); setError(''); }} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-brand-200 bg-white px-4 py-3 text-sm font-black text-brand-700 transition hover:bg-brand-50 dark:border-brand-900 dark:bg-gray-900 dark:text-brand-300 dark:hover:bg-brand-950">
        <FileDown size={18} /> تحميل المنتجات PDF
      </button>

      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !generating) setOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="pdf-export-title" className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-gray-900 sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="pdf-export-title" className="text-lg font-black text-gray-900 dark:text-white">تصدير المنتجات إلى PDF</h2>
                <p className="mt-1 text-sm text-gray-500">يحتوي الملف على جدول عربي منسق وأرقام صفحات وعناوين أعمدة متكررة.</p>
              </div>
              <button type="button" disabled={generating} onClick={() => setOpen(false)} className="h-10 w-10 rounded-xl text-gray-500 hover:bg-gray-100 disabled:opacity-40 dark:hover:bg-gray-800" aria-label="إغلاق">×</button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                نطاق المنتجات
                <select className="input mt-1 min-h-11" value={scope} onChange={(event) => setScope(event.target.value as ExportScope)}>
                  <option value="all">كل المنتجات</option>
                  <option value="count">عدد محدد</option>
                  <option value="page">صفحة محددة</option>
                  <option value="range">نطاق صفحات</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                الفرع
                <select className="input mt-1 min-h-11" value={branchId} onChange={(event) => setBranchId(event.target.value)} disabled={loadingOptions}>
                  <option value="">اختر الفرع</option>
                  {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.nameAr || branch.name}</option>)}
                </select>
              </label>
              {scope === 'count' && (
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                  عدد المنتجات
                  <select className="input mt-1 min-h-11" value={count} onChange={(event) => setCount(Number(event.target.value))}>
                    {[50, 100, 200].map((value) => <option key={value} value={value}>{value} منتج</option>)}
                  </select>
                </label>
              )}
              {scope === 'page' && (
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                  رقم الصفحة
                  <input className="input mt-1 min-h-11" type="number" min={1} max={pageCount} value={page} onChange={(event) => setPage(Math.max(1, Number(event.target.value) || 1))} />
                  <span className="mt-1 block text-xs font-normal text-gray-500">{PAGE_SIZE} منتجاً كحد أقصى في الصفحة.</span>
                </label>
              )}
              {scope === 'range' && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">من صفحة<input className="input mt-1 min-h-11" type="number" min={1} value={pageFrom} onChange={(event) => setPageFrom(Math.max(1, Number(event.target.value) || 1))} /></label>
                  <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">إلى صفحة<input className="input mt-1 min-h-11" type="number" min={1} value={pageTo} onChange={(event) => setPageTo(Math.max(1, Number(event.target.value) || 1))} /></label>
                </div>
              )}
              <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                التصنيف
                <select className="input mt-1 min-h-11" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                  <option value="">كل التصنيفات</option>
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.nameAr || category.name}</option>)}
                </select>
              </label>
            </div>

            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-bold text-gray-800 dark:text-gray-100">الأعمدة التي تريد إظهارها</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(Object.keys(FIELD_LABELS) as ExportField[]).map((field) => (
                  <label key={field} className="flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 px-3 text-sm dark:border-gray-700">
                    <input type="checkbox" checked={selectedFields[field]} onChange={(event) => setSelectedFields((current) => ({ ...current, [field]: event.target.checked }))} />
                    {FIELD_LABELS[field]}
                  </label>
                ))}
              </div>
            </fieldset>

            {error && <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300" role="alert">{error}</p>}
            {generating && <p className="mt-4 flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-300" role="status" aria-live="polite"><LoaderCircle size={16} className="animate-spin" />{progress}</p>}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setOpen(false)} disabled={generating} className="min-h-12 rounded-xl border border-gray-200 px-5 font-bold dark:border-gray-700">إلغاء</button>
              <button type="button" onClick={() => void createPdf()} disabled={generating || loadingOptions} className="btn-brand flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 font-black disabled:opacity-50">
                {generating ? <LoaderCircle size={18} className="animate-spin" /> : <Download size={18} />}
                إنشاء وتحميل PDF
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
