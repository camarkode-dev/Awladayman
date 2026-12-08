import type { Metadata } from 'next';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { StoreInfoPage } from '@/components/common/StoreInfoPage';
import { BadgePercent } from 'lucide-react';
import { publicMetadata } from '@/lib/seo';
import { ProductImage } from '@/components/shop/product-image';
import { formatCurrency } from '@/lib/utils';

export const metadata: Metadata = publicMetadata({
  title: 'عروض الأدوات المنزلية',
  description: 'اطلع على عروض وخصومات الأدوات المنزلية والمستلزمات المتاحة لدى متجر أولاد أيمن.',
  path: '/offers',
});

export const dynamic = 'force-dynamic';

export default async function OffersPage() {
  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      OR: [
        { discountPercent: { gt: 0 } },
        { compareAtPrice: { gt: 0 } },
      ],
    },
    include: { category: true },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  });

  return (
    <StoreInfoPage
      eyebrow="عروض المتجر"
      title="عروض الأدوات المنزلية"
      description="مجموعة المنتجات التي تتضمن سعرًا مقارنة أو نسبة خصم منشورة في متجر أولاد أيمن."
      icon={BadgePercent}
    >
      {products.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {products.map((product) => (
            <Link key={product.id} href={`/product/${product.id}`} className="group overflow-hidden rounded-2xl border border-gray-100 transition hover:border-brand-200 hover:shadow-md dark:border-gray-800">
              <ProductImage src={product.image} alt={`صورة ${product.nameAr || product.name}`} className="aspect-[4/3] w-full bg-gray-50 object-contain p-3 transition-transform group-hover:scale-[1.02]" />
              <div className="p-5">
                <h2 className="font-black">{product.nameAr || product.name}</h2>
                <div className="mt-2 flex items-center gap-2"><p className="text-sm font-bold text-brand-600">{formatCurrency(product.price, 'EGP')}</p>{product.compareAtPrice && product.compareAtPrice > product.price ? <del className="text-xs text-gray-400">{formatCurrency(product.compareAtPrice, 'EGP')}</del> : null}{product.discountPercent && product.discountPercent > 0 ? <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-bold text-red-600">خصم {product.discountPercent}%</span> : null}</div>
                {product.category && <p className="mt-1 text-xs text-gray-500">{product.category.nameAr || product.category.name}</p>}
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl bg-gray-50 p-5 text-sm text-gray-500 dark:bg-gray-800">لا توجد عروض منشورة حالياً.</p>
      )}
    </StoreInfoPage>
  );
}
