import type { Metadata } from 'next';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { StoreInfoPage } from '@/components/common/StoreInfoPage';
import { LayoutGrid } from 'lucide-react';
import { publicMetadata } from '@/lib/seo';

export const metadata: Metadata = publicMetadata({
  title: 'أقسام الأدوات المنزلية',
  description: 'تصفح أقسام الأدوات المنزلية والمطبخ والتنظيف والتنظيم والمنتجات المتنوعة لدى متجر أولاد أيمن.',
  path: '/categories',
});

export const dynamic = 'force-dynamic';

export default async function CategoriesPage() {
  const categories = await prisma.category.findMany({
    include: { _count: { select: { products: { where: { isActive: true } } } } },
    orderBy: { name: 'asc' },
  });

  return (
    <StoreInfoPage
      eyebrow="تصنيفات المتجر"
      title="أقسام الأدوات المنزلية"
      description="استعرض أقسام المتجر واختر المنتجات المناسبة للاستخدام اليومي واحتياجات البيت والمطبخ."
      icon={LayoutGrid}
    >
      {categories.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {categories.map((category) => (
            <Link key={category.id} href={`/category/${category.id}`} className="flex items-center justify-between rounded-2xl border border-gray-100 p-5 hover:border-brand-200 hover:bg-brand-50/40 dark:border-gray-800">
              <div>
                <h2 className="font-black">{category.nameAr || category.name}</h2>
                <p className="mt-1 text-xs text-gray-500">{category._count.products} منتج منشور</p>
              </div>
              <span aria-hidden="true" className="text-brand-500">←</span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-sm text-gray-500">لا توجد أقسام منشورة حالياً.</p>
      )}
    </StoreInfoPage>
  );
}
