import type { Metadata } from 'next';
import Link from 'next/link';
import { StoreInfoPage } from '@/components/common/StoreInfoPage';
import { Search, ShoppingCart, PackageCheck, BadgePercent, CreditCard, MessageCircle } from 'lucide-react';
import { publicMetadata } from '@/lib/seo';

export const metadata: Metadata = publicMetadata({
  title: 'خدمات متجر الأدوات المنزلية',
  description: 'اكتشف خدمات تسوق الأدوات المنزلية في متجر أولاد أيمن، من تصفح الأقسام وإضافة المنتجات إلى الطلب ومتابعة المساعدة.',
  path: '/services',
});

const services = [
  { icon: Search, title: 'تصفح المنتجات والأقسام', body: 'ابحث عن الأدوات المنزلية ومستلزمات المطبخ والتنظيف والتنظيم وتصفحها بحسب الأقسام.', href: '/categories' },
  { icon: ShoppingCart, title: 'تجربة تسوق إلكترونية', body: 'أضف المنتجات إلى سلة الشراء وشاهد التفاصيل والأسعار قبل إتمام الطلب.', href: '/' },
  { icon: PackageCheck, title: 'تأكيد الطلب والتوفر', body: 'يتم مراجعة الطلب والتوفر وبيانات العميل قبل تأكيد التجهيز والخطوات التالية.', href: '/terms' },
  { icon: BadgePercent, title: 'العروض والخصومات', body: 'اطلع على المنتجات ذات السعر المخفض والعروض المتاحة في المتجر.', href: '/offers' },
  { icon: CreditCard, title: 'الدفع وطرق الشراء', body: 'تعرف على خيارات الدفع الظاهرة أثناء إتمام الطلب وتأكيدها مع فريق المتجر عند الحاجة.', href: '/terms' },
  { icon: MessageCircle, title: 'الاستفسارات وخدمة ما بعد البيع', body: 'تواصل مع المتجر للاستفسار عن المنتجات أو متابعة الطلب أو طلب المساعدة في الاستبدال والاسترجاع.', href: '/contact' },
];

export default function ServicesPage() {
  return (
    <StoreInfoPage
      eyebrow="خدمات المتجر"
      title="خدمات التسوق في أولاد أيمن"
      description="خدمات متاحة للعميل لتصفح المنتجات وإتمام الطلب والحصول على المساعدة قبل الشراء وبعده."
      icon={ShoppingCart}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {services.map(({ icon: Icon, title, body, href }) => (
          <Link key={title} href={href} className="rounded-2xl border border-gray-100 p-5 transition-colors hover:border-brand-200 hover:bg-brand-50/40 dark:border-gray-800 dark:hover:bg-brand-950/20">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300"><Icon size={19} /></span>
            <h2 className="mt-4 font-black">{title}</h2>
            <p className="mt-2 text-sm leading-7 text-gray-600 dark:text-gray-300">{body}</p>
          </Link>
        ))}
      </div>
    </StoreInfoPage>
  );
}
