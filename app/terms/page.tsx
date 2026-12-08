import { BadgeCheck, CreditCard, PackageCheck, ShoppingBag } from 'lucide-react';
import { StoreInfoPage } from '@/components/common/StoreInfoPage';
import type { Metadata } from 'next';
import { publicMetadata } from '@/lib/seo';

export const metadata: Metadata = publicMetadata({
  title: 'الشروط والأحكام',
  description: 'تعرف على شروط عرض المنتجات والدفع والتوصيل وتأكيد الطلبات في متجر أولاد أيمن للأدوات المنزلية.',
  path: '/terms',
});

const sections = [
  {
    icon: ShoppingBag,
    title: 'المنتجات والأسعار',
    body: 'نحرص على عرض معلومات المنتجات وأسعارها بوضوح. قد تختلف ألوان بعض المنتجات أو تفاصيلها الظاهرة في الصور عن المنتج الفعلي، كما أن الأسعار والتوفر يخضعان للتحديث.',
  },
  {
    icon: PackageCheck,
    title: 'تأكيد الطلب والتوفر',
    body: 'استلام الطلب إلكترونيًا لا يعني اكتمال تأكيده. يراجع فريق المتجر تفاصيل الطلب والتوفر وبيانات التوصيل، ثم يتواصل معك لتأكيد الخطوات التالية أو توضيح أي تغيير قبل التجهيز.',
  },
  {
    icon: CreditCard,
    title: 'الدفع والتوصيل',
    body: 'تظهر خيارات الدفع المتاحة أثناء إتمام الطلب. تُراجع إيصالات التحويل يدويًا عند اختيار الدفع الإلكتروني، وتُتفق تفاصيل التوصيل مع العميل بحسب المنطقة والطلب.',
  },
  {
    icon: BadgeCheck,
    title: 'العروض والاستفسارات',
    body: 'تطبق شروط العرض ومدته كما تظهر في المتجر. إذا احتجت إلى توضيح بخصوص منتج أو طلب، تواصل معنا قبل إتمام الشراء وسنساعدك.',
  },
];

export default function TermsPage() {
  return (
    <StoreInfoPage
      eyebrow="معلومات المتجر"
      title="الشروط والأحكام"
      description="نوضح هنا آلية عرض المنتجات وتأكيد الطلب والدفع والتوصيل في متجر أولاد أيمن للأدوات المنزلية."
      icon={BadgeCheck}
    >
      {sections.map(({ icon: Icon, title, body }) => (
        <section key={title} className="flex gap-4 rounded-2xl border border-gray-100 p-4 dark:border-gray-800 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300"><Icon size={19} /></span>
          <div>
            <h2 className="font-black">{title}</h2>
            <p className="mt-2 text-sm leading-7 text-gray-600 dark:text-gray-300">{body}</p>
          </div>
        </section>
      ))}
      <p className="text-xs leading-6 text-gray-400">للاستفسار عن حالة طلب بعينه أو تفاصيل عرض، يُرجى التواصل مع المتجر مباشرة.</p>
    </StoreInfoPage>
  );
}
