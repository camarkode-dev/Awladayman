import type { Metadata } from 'next';
import Link from 'next/link';
import { StoreWelcome } from '@/components/shop/store-welcome';
import { publicMetadata } from '@/lib/seo';
import { prisma } from '@/lib/prisma';

export const metadata: Metadata = publicMetadata({
  title: 'عن متجر أولاد أيمن للأدوات المنزلية',
  description: 'تعرف على متجر أولاد أيمن، وتصفح أدوات المنزل والمطبخ والعروض المتاحة وطرق التواصل.',
  path: '/welcome',
});

export const dynamic = 'force-dynamic';

export default async function WelcomePage() {
  const [store, offer] = await Promise.all([
    prisma.tenant.findFirst({ select: { nameAr: true, name: true, phone: true } }).catch(() => null),
    prisma.product.findFirst({
      where: { isActive: true, OR: [{ discountPercent: { gt: 0 } }, { compareAtPrice: { gt: 0 } }] },
      orderBy: { updatedAt: 'desc' },
      select: { nameAr: true, name: true, discountPercent: true, compareAtPrice: true, price: true },
    }).catch(() => null),
  ]);
  const actualDiscount = offer?.discountPercent && offer.discountPercent > 0
    ? offer.discountPercent
    : offer?.compareAtPrice && offer.compareAtPrice > offer.price
      ? Math.round((1 - offer.price / offer.compareAtPrice) * 100)
      : null;

  return (
    <main className="mx-auto min-h-dvh max-w-7xl space-y-5 bg-gray-50 px-4 py-5 dark:bg-gray-950 sm:py-8" dir="rtl">
      <nav className="flex items-center justify-between gap-3">
        <Link href="/" className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-bold text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200">العودة إلى المتجر</Link>
        <Link href="/login" className="text-sm font-bold text-orange-600">تسجيل الدخول</Link>
      </nav>
      <StoreWelcome
        storeName={store?.nameAr || store?.name}
        phone={store?.phone}
        offerName={offer?.nameAr || offer?.name}
        offerPercent={actualDiscount}
        showDismiss={false}
      />
      <section className="grid gap-4 rounded-3xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 sm:grid-cols-3 sm:p-7">
        <div><h2 className="font-black">تصفح المنتجات</h2><p className="mt-2 text-sm leading-6 text-gray-500">شاهد المنتجات المنشورة وأسعارها وصورها وتفاصيلها قبل الطلب.</p></div>
        <div><h2 className="font-black">العروض المتاحة</h2><p className="mt-2 text-sm leading-6 text-gray-500">تظهر التخفيضات اعتمادًا على أسعار المنتجات المسجلة في المتجر.</p></div>
        <div><h2 className="font-black">الدعم والتواصل</h2><p className="mt-2 text-sm leading-6 text-gray-500">للاستفسار عن منتج أو طلب، استخدم وسائل التواصل المنشورة للمتجر.</p></div>
      </section>
    </main>
  );
}
