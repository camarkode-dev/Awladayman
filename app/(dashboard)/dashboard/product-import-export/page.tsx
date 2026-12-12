import { FileSpreadsheet } from 'lucide-react';
import { PdfProductExport } from '@/components/products/PdfProductExport';
import { PdfProductImport } from '@/components/products/PdfProductImport';

export default function ProductImportExportPage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6" dir="rtl">
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-7">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
            <FileSpreadsheet size={23} />
          </span>
          <div>
            <h1 className="text-xl font-black text-gray-900 dark:text-white sm:text-2xl">استيراد وتصدير المنتجات (PDF Import / Export)</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-500 dark:text-gray-400">
              راجع المنتجات المستخرجة من ملف PDF قبل حفظها، وطابق الأكواد المتكررة وحدد طريقة تحديث مخزون الفرع. يمكنك أيضاً إنشاء تقرير PDF قابل للطباعة من المنتجات الحالية.
            </p>
          </div>
        </div>
        <PdfProductExport />
      </header>

      <PdfProductImport />
    </div>
  );
}
