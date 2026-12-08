import { ClipboardCheck, PackageCheck, Phone, ShieldCheck } from 'lucide-react';
import { StoreInfoPage } from '@/components/common/StoreInfoPage';
import type { Metadata } from 'next';
import { publicMetadata } from '@/lib/seo';

export const metadata: Metadata = publicMetadata({
  title: 'الاستبدال والاسترجاع',
  description: 'إرشادات التواصل ومراجعة طلبات الاستبدال والاسترجاع في متجر أولاد أيمن للأدوات المنزلية.',
  path: '/returns',
});

const steps = [
  { icon: Phone, title: 'تواصل مع المتجر', body: 'أرسل رقم الطلب أو الفاتورة واشرح المنتج المطلوب استبداله أو إرجاعه قبل التوجه إلى الفرع.' },
  { icon: ClipboardCheck, title: 'مراجعة الطلب', body: 'يراجع الفريق حالة المنتج والطلب والفاتورة، ويوضح لك الخيارات المتاحة والخطوات المناسبة.' },
  { icon: PackageCheck, title: 'إحضار المنتج والفاتورة', body: 'احتفظ بالمنتج وملحقاته وبيانات الشراء حتى تكتمل المراجعة. قد تختلف إمكانية الاستبدال أو الاسترجاع بحسب حالة المنتج ونوعه.' },
];

export default function ReturnsPage() {
  return (
    <StoreInfoPage
      eyebrow="خدمة ما بعد البيع"
      title="الاستبدال والاسترجاع"
      description="نساعدك في مراجعة طلب الاستبدال أو الاسترجاع بوضوح، مع الاحتفاظ ببيانات الشراء لتسهيل المتابعة."
      icon={PackageCheck}
    >
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        تخضع الطلبات لمراجعة حالة المنتج والفاتورة. المنتجات المستخدمة أو المتضررة بسبب سوء الاستخدام لا يشملها الاسترجاع وفق سياسة المتجر.
      </div>
      {steps.map(({ icon: Icon, title, body }, index) => (
        <section key={title} className="flex gap-4 rounded-2xl border border-gray-100 p-4 dark:border-gray-800 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300"><Icon size={19} /></span>
          <div>
            <h2 className="font-black">{index + 1}. {title}</h2>
            <p className="mt-2 text-sm leading-7 text-gray-600 dark:text-gray-300">{body}</p>
          </div>
        </section>
      ))}
      <div className="flex items-start gap-3 rounded-2xl bg-gray-50 p-4 text-sm leading-6 text-gray-500 dark:bg-gray-800 dark:text-gray-300">
        <ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand-500" />
        لا تتردد في التواصل معنا قبل إرسال المنتج؛ سيوضح لك الفريق الإجراء الأنسب لحالتك.
      </div>
    </StoreInfoPage>
  );
}
