'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, Check, FileUp, LoaderCircle, RefreshCw, Trash2, Upload } from 'lucide-react';
import { branchesApi, categoriesApi, productImportExportApi } from '@/lib/api';
import {
  extractProductsFromPageText,
  normalizeProductCode,
  PDF_IMPORT_MAX_BYTES,
  PDF_IMPORT_MAX_PAGES,
  PDF_IMPORT_MAX_ROWS,
  type PdfProductRow,
} from '@/lib/pdf-product-import';
import { useAuthStore } from '@/stores/auth.store';
import { useSettingsStore } from '@/stores/settings.store';

type DuplicateProduct = {
  id: string;
  name: string;
  nameAr?: string | null;
  sku?: string | null;
  barcode?: string | null;
  price: number;
  categoryId?: string | null;
  category?: { name?: string | null; nameAr?: string | null } | null;
  inventory?: Array<{ quantity: number }>;
};

type ImportReviewRow = PdfProductRow & {
  nameAr: string;
  categoryId: string;
  selected: boolean;
  action: 'create' | 'update' | 'skip';
  duplicateProduct: DuplicateProduct | null;
  duplicateConflict: boolean;
  duplicateInFileRowId: string | null;
};

type ImportResult = {
  batchId: string;
  alreadyProcessed: boolean;
  summary: { created: number; updated: number; skipped: number; failed: number };
  items: Array<{ rowId: string; status: 'created' | 'updated' | 'skipped' | 'failed'; message: string }>;
};

type CategoryOption = { id: string; name: string; nameAr?: string | null };
type BranchOption = { id: string; name: string; nameAr?: string | null; tenantId?: string | null };
type Phase = 'idle' | 'reading' | 'matching' | 'saving';

function unwrapList(result: any) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.data?.data)) return result.data.data;
  return [];
}

function hasArabic(value: string) {
  return /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/.test(value.normalize('NFKC'));
}

function amountValue(value: string) {
  if (!value.trim()) return undefined;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : undefined;
}

function quantityValue(value: string) {
  if (!value.trim()) return undefined;
  if (!/^\d+$/.test(value.trim())) return undefined;
  const quantity = Number(value);
  return Number.isSafeInteger(quantity) && quantity >= 0 && quantity <= 2147483647 ? quantity : undefined;
}

export function PdfProductImport() {
  const { user } = useAuthStore();
  const { activeBranchId } = useSettingsStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const requestLockRef = useRef(false);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [branchId, setBranchId] = useState(activeBranchId || user?.branchId || '');
  const [stockMode, setStockMode] = useState<'add' | 'replace'>('add');
  const [rows, setRows] = useState<ImportReviewRow[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState('');
  const [batchId, setBatchId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [duplicatesStale, setDuplicatesStale] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const loadOptions = useCallback(async () => {
    try {
      const [categoryResult, branchResult] = await Promise.all([categoriesApi.list(), branchesApi.list()]);
      setCategories(unwrapList(categoryResult));
      const loadedBranches = unwrapList(branchResult).filter((branch: BranchOption) =>
        !user?.tenantId || !branch.tenantId || branch.tenantId === user.tenantId,
      );
      setBranches(loadedBranches);
      setBranchId((current) => current || activeBranchId || user?.branchId || loadedBranches[0]?.id || '');
    } catch {
      toast.error('تعذر تحميل الفروع والتصنيفات');
    }
  }, [activeBranchId, user?.branchId, user?.tenantId]);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  const checkDuplicates = useCallback(async (nextRows: ImportReviewRow[], nextBatchId: string) => {
    setPhase('matching');
    setProgress(78);
    setError('');
    try {
      const response: any = await productImportExportApi.process({
        mode: 'preview',
        batchId: nextBatchId,
        branchId: branchId || undefined,
        rows: nextRows.filter((row) => row.selected).map((row) => ({
          rowId: row.rowId,
          sku: row.sku || undefined,
          barcode: row.barcode || undefined,
          action: row.action,
        })),
      });
      const matches = new Map((response?.matches || []).map((match: any) => [match.rowId, match]));
      const repeated = new Map((response?.repeatedRows || []).map((item: any) => [item.rowId, item.firstRowId]));
      setRows((current) => current.map((row) => {
        const match: any = matches.get(row.rowId);
        const duplicateProduct = match?.product || null;
        const duplicateConflict = Boolean(match?.conflict);
        const duplicateInFileRowId = (repeated.get(row.rowId) as string | undefined) || null;
        const action = duplicateProduct && row.action === 'create' ? 'skip' : row.action;
        return { ...row, duplicateProduct, duplicateConflict, duplicateInFileRowId, action };
      }));
      setDuplicatesStale(false);
      setProgress(100);
      setPhase('idle');
      setNotice('اكتمل فحص SKU والباركود مقابل المنتجات الحالية.');
    } catch (checkError: any) {
      setDuplicatesStale(true);
      setPhase('idle');
      setError(checkError?.message || 'تعذر فحص المنتجات المكررة');
    }
  }, [branchId]);

  const handleFile = useCallback(async (file?: File) => {
    if (!file) return;
    setError('');
    setNotice('');
    setResult(null);
    setRows([]);
    setFileName(file.name);
    setProgress(0);

    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setError('اختر ملف PDF صالحاً.');
      return;
    }
    if (file.size === 0 || file.size > PDF_IMPORT_MAX_BYTES) {
      setError('حجم الملف فارغ أو يتجاوز الحد المسموح (10 ميغابايت).');
      return;
    }

    setPhase('reading');
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const signature = new TextDecoder().decode(bytes.subarray(0, 5));
      if (signature !== '%PDF-') throw new Error('الملف غير صالح أو تالف.');

      const pdfjs: any = await import('pdfjs-dist/legacy/build/pdf.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      const loadingTask = pdfjs.getDocument({ data: bytes, isEvalSupported: false });
      const document = await loadingTask.promise;
      if (document.numPages > PDF_IMPORT_MAX_PAGES) {
        await loadingTask.destroy();
        throw new Error(`الحد الأقصى ${PDF_IMPORT_MAX_PAGES} صفحة لكل ملف.`);
      }

      const nextBatchId = crypto.randomUUID();
      const extracted: PdfProductRow[] = [];
      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
        const page = await document.getPage(pageNumber);
        const textContent = await page.getTextContent();
        const pageRows = extractProductsFromPageText(textContent.items, pageNumber, nextBatchId);
        const remainingCapacity = PDF_IMPORT_MAX_ROWS + 1 - extracted.length;
        extracted.push(...pageRows.slice(0, remainingCapacity));
        page.cleanup();
        setProgress(Math.min(72, Math.round((pageNumber / document.numPages) * 72)));
        if (extracted.length > PDF_IMPORT_MAX_ROWS) break;
      }
      await loadingTask.destroy();

      const limitedRows = extracted.slice(0, PDF_IMPORT_MAX_ROWS);
      if (!limitedRows.length) {
        throw new Error('لم يُعثر على نص قابل للاستخراج. إذا كان الملف ممسوحاً ضوئياً فحوّله إلى PDF نصي ثم أعد المحاولة.');
      }

      const categoryIndex = new Map<string, CategoryOption>();
      categories.forEach((category) => {
        categoryIndex.set(normalizeProductCode(category.nameAr || category.name), category);
        categoryIndex.set(normalizeProductCode(category.name), category);
      });
      const reviewRows: ImportReviewRow[] = limitedRows.map((row) => {
        const matchingCategory = row.category
          ? categoryIndex.get(normalizeProductCode(row.category))
          : undefined;
        return {
          ...row,
          nameAr: hasArabic(row.name) ? row.name : '',
          categoryId: matchingCategory?.id || '',
          selected: true,
          action: 'create',
          duplicateProduct: null,
          duplicateConflict: false,
          duplicateInFileRowId: null,
        };
      });

      setRows(reviewRows);
      setBatchId(nextBatchId);
      if (extracted.length > PDF_IMPORT_MAX_ROWS) {
        setNotice(`عُرض أول ${PDF_IMPORT_MAX_ROWS} صفوف؛ قسّم الملف لاستيراد البقية.`);
      }
      await checkDuplicates(reviewRows, nextBatchId);
    } catch (parseError: any) {
      setPhase('idle');
      setError(parseError?.message || 'تعذر قراءة ملف PDF. تأكد أنه غير محمي بكلمة مرور.');
      setProgress(0);
    }
  }, [categories, checkDuplicates]);

  const updateRow = (rowId: string, changes: Partial<ImportReviewRow>) => {
    setRows((current) => current.map((row) => row.rowId === rowId ? { ...row, ...changes } : row));
    if (changes.sku !== undefined || changes.barcode !== undefined || changes.selected !== undefined || changes.action !== undefined) {
      setDuplicatesStale(true);
    }
    setResult(null);
  };

  const selectedRows = useMemo(() => rows.filter((row) => row.selected), [rows]);
  const missingCount = useMemo(
    () => rows.filter((row) => !row.name.trim() || amountValue(row.price) === undefined).length,
    [rows],
  );
  const duplicateCount = useMemo(
    () => rows.filter((row) => row.duplicateProduct || row.duplicateConflict || row.duplicateInFileRowId).length,
    [rows],
  );
  const readyCount = useMemo(() => rows.filter((row) => {
    if (!row.selected || row.action === 'skip' || row.duplicateConflict || row.duplicateInFileRowId) return false;
    if (row.action === 'create' && (!row.name.trim() || amountValue(row.price) === undefined)) return false;
    if (row.action === 'update' && !row.duplicateProduct) return false;
    if (row.quantity && quantityValue(row.quantity) === undefined) return false;
    if (row.quantity && !branchId) return false;
    return !duplicatesStale;
  }).length, [branchId, duplicatesStale, rows]);

  const rowValidation = (row: ImportReviewRow) => {
    if (!row.selected || row.action === 'skip') return '';
    if (duplicatesStale) return 'أعد فحص الأكواد بعد تعديل SKU أو الباركود';
    if (row.duplicateConflict) return 'SKU والباركود يطابقان منتجين مختلفين';
    if (row.duplicateInFileRowId) return 'الكود مكرر داخل الملف؛ عدّله أو تخطّ الصف';
    if (row.action === 'update' && !row.duplicateProduct) return 'حدد منتجاً مطابقاً أو اختر الإضافة';
    if (row.action === 'create' && row.duplicateProduct) return 'المنتج موجود؛ اختر تحديثه أو تخطيه';
    if (row.action === 'create' && !row.name.trim()) return 'اسم المنتج مطلوب';
    if (row.action === 'create' && amountValue(row.price) === undefined) return 'سعر البيع مطلوب';
    if (row.price.trim() && amountValue(row.price) === undefined) return 'سعر غير صالح';
    if (row.quantity.trim() && quantityValue(row.quantity) === undefined) return 'الكمية يجب أن تكون عدداً صحيحاً بين صفر و2147483647';
    if (row.quantity.trim() && !branchId) return 'حدد فرعاً للمخزون';
    if (row.action === 'update' && !row.name.trim() && !row.price.trim() && !row.sku.trim() && !row.barcode.trim() && !row.categoryId && !row.quantity.trim()) return 'لا توجد بيانات جديدة للتحديث';
    return '';
  };

  const importSelected = async () => {
    if (requestLockRef.current || phase !== 'idle') return;
    const readySelected = selectedRows.filter((row) => row.action !== 'skip');
    if (selectedRows.length === 0 || readySelected.length === 0) {
      toast.error('حدد صفوفاً جاهزة للاستيراد أولاً');
      return;
    }
    if (selectedRows.length > 500) {
      toast.error('الحد الأقصى 500 صف في الدفعة الواحدة');
      return;
    }
    const invalid = readySelected.map((row) => ({ row, message: rowValidation(row) })).find((item) => item.message);
    if (invalid) {
      toast.error(`${invalid.row.name || 'أحد الصفوف'}: ${invalid.message}`);
      return;
    }

    requestLockRef.current = true;
    setPhase('saving');
    setProgress(0);
    setError('');
    try {
      const response: ImportResult = await productImportExportApi.process({
        mode: 'commit',
        batchId,
        fileName,
        branchId: branchId || undefined,
        stockMode,
        rows: selectedRows.map((row) => ({
          rowId: row.rowId,
          name: row.name.trim() || undefined,
          nameAr: row.nameAr.trim() || undefined,
          sku: row.sku.trim() || undefined,
          barcode: row.barcode.trim() || undefined,
          price: amountValue(row.price),
          quantity: quantityValue(row.quantity),
          categoryId: row.categoryId || undefined,
          action: row.action,
        })),
      });
      setResult(response);
      setProgress(100);
      if (response.alreadyProcessed) {
        toast.success('هذه الدفعة عولجت سابقاً؛ لم تُكرر الإضافة.');
      } else if (response.summary.failed > 0) {
        toast('انتهى الاستيراد مع صفوف تحتاج إلى مراجعة.', { icon: '⚠️' });
      } else {
        toast.success('اكتمل استيراد المنتجات بنجاح');
      }
    } catch (saveError: any) {
      setError(saveError?.message || 'تعذر حفظ المنتجات. بقيت بيانات المعاينة كما هي.');
      toast.error(saveError?.message || 'تعذر حفظ المنتجات');
    } finally {
      requestLockRef.current = false;
      setPhase('idle');
    }
  };

  const retryFailedRows = async () => {
    if (!result || result.alreadyProcessed) return;
    const failedIds = new Set(result.items.filter((item) => item.status === 'failed').map((item) => item.rowId));
    const failedRows = rows.filter((row) => failedIds.has(row.rowId)).map((row) => ({ ...row, selected: true }));
    if (!failedRows.length) return;
    const nextBatchId = crypto.randomUUID();
    setRows(failedRows);
    setBatchId(nextBatchId);
    setResult(null);
    setNotice('تم تجهيز الصفوف الفاشلة فقط لمحاولة جديدة.');
    await checkDuplicates(failedRows, nextBatchId);
  };

  const phaseLabel = phase === 'reading'
    ? 'قراءة الصفحات واستخراج النص…'
    : phase === 'matching'
      ? 'فحص SKU والباركود…'
      : phase === 'saving'
        ? 'حفظ المنتجات وتحديث المخزون…'
        : '';

  return (
    <section className="space-y-5" aria-labelledby="pdf-import-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="pdf-import-title" className="text-lg font-black text-gray-900 dark:text-white">استيراد منتجات من PDF</h2>
          <p className="mt-1 max-w-3xl text-sm text-gray-500 dark:text-gray-400">
            تتم قراءة الملف في متصفحك. راجع كل صف واختر ما تريد إضافته قبل إرسال البيانات إلى النظام.
          </p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.currentTarget.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={phase !== 'idle'}
          className="btn-brand flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-black disabled:opacity-60"
        >
          {phase === 'reading' ? <LoaderCircle size={18} className="animate-spin" /> : <FileUp size={18} />}
          استيراد منتجات من PDF
        </button>
      </div>

      {phase !== 'idle' && (
        <div className="rounded-2xl border border-brand-100 bg-brand-50 p-4 dark:border-brand-900 dark:bg-brand-950/50" role="status" aria-live="polite">
          <div className="mb-2 flex items-center justify-between gap-3 text-sm font-semibold text-brand-800 dark:text-brand-200">
            <span className="flex items-center gap-2"><LoaderCircle size={16} className="animate-spin" />{phaseLabel}</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white dark:bg-gray-800">
            <div className={`h-full rounded-full bg-brand-500 transition-[width] duration-300 ${phase === 'saving' ? 'w-full animate-pulse' : ''}`} style={phase === 'saving' ? undefined : { width: `${progress}%` }} />
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300" role="alert">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">{notice}</p>}

      {rows.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['المتعرف عليها', rows.length],
              ['بيانات أساسية ناقصة', missingCount],
              ['مكررة', duplicateCount],
              ['جاهزة للاستيراد', readyCount],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
                <p className="text-xs font-semibold text-gray-500">{label}</p>
                <p className="mt-1 text-2xl font-black text-gray-900 dark:text-white">{value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 md:grid-cols-2">
            <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">
              فرع المخزون
              <select className="input mt-1 min-h-11" value={branchId} onChange={(event) => { setBranchId(event.target.value); setDuplicatesStale(true); }}>
                <option value="">اختر الفرع</option>
                {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.nameAr || branch.name}</option>)}
              </select>
            </label>
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-gray-700 dark:text-gray-200">طريقة معالجة الكميات المذكورة</legend>
              <div className="flex flex-wrap gap-2">
                <label className="flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 px-3 text-sm dark:border-gray-700">
                  <input type="radio" name="pdf-stock-mode" checked={stockMode === 'add'} onChange={() => setStockMode('add')} />
                  إضافة إلى المخزون الحالي
                </label>
                <label className="flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 px-3 text-sm dark:border-gray-700">
                  <input type="radio" name="pdf-stock-mode" checked={stockMode === 'replace'} onChange={() => setStockMode('replace')} />
                  استبدال كمية الفرع
                </label>
              </div>
              <p className="text-xs text-gray-500">الصف الذي لا يحتوي على كمية لن يغيّر مخزون المنتج الموجود. المنتج الجديد يبدأ بصفر في الفروع الأخرى وفق نظام المخزون الحالي.</p>
            </fieldset>
          </div>

          {duplicatesStale && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <span>تغيّرت الأكواد أو الفرع؛ أعد فحص التكرار قبل الاستيراد.</span>
              <button type="button" onClick={() => void checkDuplicates(rows, batchId)} disabled={phase !== 'idle'} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-white px-3 font-bold dark:bg-gray-900">
                <RefreshCw size={15} /> إعادة الفحص
              </button>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 dark:border-gray-800">
              <div>
                <h3 className="font-black text-gray-900 dark:text-white">مراجعة بيانات الملف</h3>
                <p className="mt-0.5 text-xs text-gray-500">{fileName} · الصفوف المحددة: {selectedRows.length}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setRows((current) => current.map((row) => ({ ...row, selected: true })))} className="min-h-10 rounded-xl border border-gray-200 px-3 text-xs font-bold dark:border-gray-700">تحديد الكل</button>
                <button type="button" onClick={() => setRows((current) => current.map((row) => ({ ...row, selected: false })))} className="min-h-10 rounded-xl border border-gray-200 px-3 text-xs font-bold dark:border-gray-700">إلغاء التحديد</button>
              </div>
            </div>
            <div className="max-h-[65dvh] overflow-auto">
              <table className="min-w-[1120px] w-full text-start text-sm">
                <thead className="sticky top-0 z-10 bg-gray-50 text-xs text-gray-500 dark:bg-gray-800">
                  <tr>
                    <th className="px-3 py-3">اختيار</th>
                    <th className="px-3 py-3">المنتج</th>
                    <th className="px-3 py-3">SKU</th>
                    <th className="px-3 py-3">الباركود</th>
                    <th className="px-3 py-3">السعر</th>
                    <th className="px-3 py-3">الكمية</th>
                    <th className="px-3 py-3">التصنيف</th>
                    <th className="px-3 py-3">الإجراء</th>
                    <th className="px-3 py-3">الحالة</th>
                    <th className="px-3 py-3">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {rows.map((row) => {
                    const validation = rowValidation(row);
                    const duplicate = row.duplicateProduct || row.duplicateConflict || row.duplicateInFileRowId;
                    const statusText = row.duplicateConflict
                      ? 'تطابق متعارض'
                      : row.duplicateInFileRowId
                        ? `مكرر في الصف ${rows.findIndex((item) => item.rowId === row.duplicateInFileRowId) + 1}`
                        : row.duplicateProduct
                          ? `موجود: ${row.duplicateProduct.nameAr || row.duplicateProduct.name}`
                          : validation || (row.action === 'skip' ? 'سيتم التخطي' : 'إضافة جديدة');

                    return (
                      <tr key={row.rowId} className={validation ? 'bg-amber-50/60 dark:bg-amber-950/20' : ''}>
                        <td className="px-3 py-2 text-center">
                          <input type="checkbox" checked={row.selected} aria-label={`تحديد ${row.name || 'الصف'}`} onChange={(event) => updateRow(row.rowId, { selected: event.target.checked })} />
                        </td>
                        <td className="min-w-48 px-3 py-2">
                          <input className="input min-h-10 min-w-44 text-sm" value={row.name} aria-label="اسم المنتج" onChange={(event) => updateRow(row.rowId, { name: event.target.value, nameAr: hasArabic(event.target.value) ? event.target.value : row.nameAr })} />
                          <span className="mt-1 block text-[11px] text-gray-400">صفحة {row.sourcePage}{row.nameAr ? ' · عربي' : ''}</span>
                        </td>
                        <td className="px-3 py-2"><input dir="ltr" className="input min-h-10 w-32 font-mono text-xs" value={row.sku} aria-label="SKU" onChange={(event) => updateRow(row.rowId, { sku: event.target.value })} /></td>
                        <td className="px-3 py-2"><input dir="ltr" className="input min-h-10 w-36 font-mono text-xs" value={row.barcode} aria-label="الباركود" onChange={(event) => updateRow(row.rowId, { barcode: event.target.value })} /></td>
                        <td className="px-3 py-2"><input dir="ltr" inputMode="decimal" className="input min-h-10 w-28 text-sm" value={row.price} aria-label="سعر البيع" onChange={(event) => updateRow(row.rowId, { price: event.target.value })} /></td>
                        <td className="px-3 py-2"><input dir="ltr" inputMode="numeric" className="input min-h-10 w-24 text-sm" value={row.quantity} aria-label="الكمية" onChange={(event) => updateRow(row.rowId, { quantity: event.target.value })} /></td>
                        <td className="px-3 py-2">
                          <select className="input min-h-10 min-w-36 text-xs" value={row.categoryId} aria-label="التصنيف" onChange={(event) => updateRow(row.rowId, { categoryId: event.target.value })}>
                            <option value="">بدون تصنيف</option>
                            {categories.map((category) => <option key={category.id} value={category.id}>{category.nameAr || category.name}</option>)}
                          </select>
                          {row.category && !row.categoryId && <span className="mt-1 block max-w-36 truncate text-[10px] text-amber-600">غير مطابق: {row.category}</span>}
                        </td>
                        <td className="px-3 py-2">
                          <select
                            className="input min-h-10 min-w-32 text-xs"
                            value={row.action}
                            aria-label="إجراء المنتج"
                            onChange={(event) => updateRow(row.rowId, { action: event.target.value as ImportReviewRow['action'] })}
                          >
                            {duplicate ? (
                              <>
                                <option value="skip">تخطي</option>
                                {row.duplicateProduct && <option value="update">تحديث الموجود</option>}
                              </>
                            ) : (
                              <>
                                <option value="create">إضافة كمنتج جديد</option>
                                <option value="skip">تخطي</option>
                              </>
                            )}
                          </select>
                        </td>
                        <td className="max-w-56 px-3 py-2">
                          <span className={`block max-w-56 truncate text-xs font-semibold ${validation ? 'text-amber-700 dark:text-amber-300' : duplicate ? 'text-orange-700 dark:text-orange-300' : 'text-emerald-700 dark:text-emerald-300'}`} title={statusText}>{statusText}</span>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button type="button" onClick={() => setRows((current) => current.filter((item) => item.rowId !== row.rowId))} className="flex h-10 w-10 items-center justify-center rounded-xl text-gray-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950" aria-label="حذف الصف">
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-950">
              <p className="max-w-2xl text-xs text-gray-500">الاسم والسعر مطلوبان للمنتج الجديد فقط. SKU والباركود الاختياريان يظلان فارغين إذا لم يردا في الملف. لا يُخترع سعر أو وصف.</p>
              <button type="button" onClick={() => void importSelected()} disabled={phase !== 'idle' || readyCount === 0} className="btn-brand flex min-h-12 items-center gap-2 rounded-xl px-5 py-3 font-black disabled:cursor-not-allowed disabled:opacity-50">
                {phase === 'saving' ? <LoaderCircle size={18} className="animate-spin" /> : <Upload size={18} />}
                استيراد {readyCount} منتج
              </button>
            </div>
          </div>
        </>
      )}

      {result && (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30" aria-live="polite">
          <div className="flex items-start gap-3">
            <Check size={20} className="mt-0.5 shrink-0 text-emerald-600" />
            <div className="min-w-0 flex-1">
              <h3 className="font-black text-emerald-900 dark:text-emerald-200">{result.alreadyProcessed ? 'تم منع تكرار هذه الدفعة' : 'تقرير الاستيراد'}</h3>
              <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-300">
                أضيف {result.summary.created} · حُدث {result.summary.updated} · تُخطي {result.summary.skipped} · فشل {result.summary.failed}
              </p>
            </div>
            {result.summary.failed > 0 && !result.alreadyProcessed && (
              <button type="button" onClick={() => void retryFailedRows()} className="min-h-10 shrink-0 rounded-xl border border-emerald-300 px-3 text-xs font-bold dark:border-emerald-800">إعادة الفاشل</button>
            )}
          </div>
          {result.items.length > 0 && (
            <ul className="max-h-52 space-y-1 overflow-y-auto rounded-xl bg-white/70 p-3 text-xs dark:bg-gray-900/60">
              {result.items.map((item) => {
                const row = rows.find((candidate) => candidate.rowId === item.rowId);
                return <li key={item.rowId} className={item.status === 'failed' ? 'text-red-700 dark:text-red-300' : 'text-gray-700 dark:text-gray-300'}>{row?.name || 'منتج'}: {item.message}</li>;
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
