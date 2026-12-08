import { ProductDetail } from '@/components/shop/product-detail';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { absoluteUrl, publicMetadata } from '@/lib/seo';
import Link from 'next/link';
import { ProductImage } from '@/components/shop/product-image';

function normalizeImages(product: { image: string | null; galleryImages: unknown }) {
  const gallery = Array.isArray(product.galleryImages) ? product.galleryImages : [];
  const urls = gallery
    .map((item) => (typeof item === 'string' ? item : item && typeof item === 'object' ? (item as { url?: string; src?: string }).url || (item as { url?: string; src?: string }).src : ''))
    .filter((item): item is string => Boolean(item));
  return [product.image, ...urls].filter((item): item is string => Boolean(item));
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const product = await prisma.product.findFirst({
    where: { id: params.id, isActive: true },
    include: { category: true },
  });

  if (!product) return publicMetadata({ title: 'المنتج غير موجود', description: 'لا يوجد منتج منشور بهذا الرابط.', path: `/product/${params.id}`, noIndex: true });

  const title = `${product.nameAr || product.name}${product.category?.nameAr ? ` - ${product.category.nameAr}` : ''}`;
  const description = product.description?.trim()
    || `اطلع على ${product.nameAr || product.name} وسعره وتفاصيله من متجر أولاد أيمن للأدوات المنزلية.`;

  return publicMetadata({
    title,
    description: description.slice(0, 160),
    path: `/product/${product.id}`,
    image: product.image || '/icon-512.png',
  });
}

export default async function ProductPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const product = await prisma.product.findFirst({
    where: { id, isActive: true },
    include: { category: true, inventory: { select: { quantity: true } } },
  });

  if (!product) notFound();

  const name = product.nameAr || product.name;
  const images = normalizeImages(product);
  const inStock = product.inventory.some((item) => item.quantity > 0);
  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description: product.description?.trim() || `${name} متوفر لدى متجر أولاد أيمن للأدوات المنزلية.`,
    image: images.map((image) => absoluteUrl(image)),
    sku: product.sku || undefined,
    category: product.category?.nameAr || product.category?.name || undefined,
    offers: {
      '@type': 'Offer',
      url: absoluteUrl(`/product/${product.id}`),
      priceCurrency: 'EGP',
      price: product.price,
      itemCondition: 'https://schema.org/NewCondition',
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema).replace(/</g, '\\u003c') }}
      />
      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5" dir="rtl">
        <nav aria-label="مسار التنقل" className="flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <Link href="/" className="hover:text-brand-600">الرئيسية</Link><span aria-hidden="true">/</span>
          {product.category ? <><Link href={`/category/${product.category.id}`} className="hover:text-brand-600">{product.category.nameAr || product.category.name}</Link><span aria-hidden="true">/</span></> : null}
          <span aria-current="page" className="font-bold text-gray-900 dark:text-white">{name}</span>
        </nav>
        <header className="grid gap-5 rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-center sm:p-7">
          <ProductImage src={product.image} alt={`صورة ${name}`} priority className="aspect-square w-full rounded-2xl bg-gray-50 object-contain p-3" />
          <div>
            <h1 className="text-2xl font-black text-gray-900 dark:text-white">{name}</h1>
            <p className="mt-2 text-sm leading-7 text-gray-600 dark:text-gray-300">{product.description?.trim() || `تعرف على ${name} وسعره وتفاصيله، وأضفه إلى سلة التسوق عند ملاءمته لاحتياجاتك.`}</p>
            <p className="mt-3 text-lg font-black text-brand-600">{product.price.toLocaleString('ar-EG')} ج.م</p>
          </div>
        </header>
      <ProductDetail productId={id} />
      </main>
    </>
  );
}
