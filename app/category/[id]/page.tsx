import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { ShopStorefront } from '@/components/shop/storefront';
import { publicMetadata, absoluteUrl } from '@/lib/seo';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const category = await prisma.category.findUnique({ where: { id: params.id } });
  if (!category) return publicMetadata({ title: 'القسم غير موجود', description: 'لا يوجد قسم بهذا الرابط.', path: `/category/${params.id}`, noIndex: true });
  const name = category.nameAr || category.name;
  return publicMetadata({
    title: `أدوات ومنتجات ${name}`,
    description: `تصفح منتجات قسم ${name} وأدواته المتاحة لدى متجر أولاد أيمن للأدوات المنزلية.`,
    path: `/category/${category.id}`,
  });
}

export default async function CategoryPage({ params }: { params: { id: string } }) {
  const category = await prisma.category.findUnique({
    where: { id: params.id },
    include: { _count: { select: { products: { where: { isActive: true } } } } },
  });
  if (!category) notFound();

  const name = category.nameAr || category.name;
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: absoluteUrl('/') },
      { '@type': 'ListItem', position: 2, name: 'الأقسام', item: absoluteUrl('/categories') },
      { '@type': 'ListItem', position: 3, name, item: absoluteUrl(`/category/${category.id}`) },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, '\\u003c') }} />
      <ShopStorefront
        initialCategoryId={category.id}
        pageTitle={`منتجات ${name}`}
        pageDescription={`اكتشف منتجات ${name} المتاحة في متجر أولاد أيمن، واطلع على الصور والتفاصيل والأسعار قبل اختيار ما يناسب احتياجات منزلك.`}
      />
    </>
  );
}
