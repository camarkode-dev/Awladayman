import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';
import { absoluteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl('/'),
      changeFrequency: 'daily',
      priority: 1,
      lastModified: new Date(),
    },
    { url: absoluteUrl('/contact'), changeFrequency: 'monthly', priority: 0.7 },
    { url: absoluteUrl('/about'), changeFrequency: 'monthly', priority: 0.7 },
    { url: absoluteUrl('/services'), changeFrequency: 'monthly', priority: 0.7 },
    { url: absoluteUrl('/categories'), changeFrequency: 'weekly', priority: 0.8 },
    { url: absoluteUrl('/offers'), changeFrequency: 'daily', priority: 0.8 },
    { url: absoluteUrl('/welcome'), changeFrequency: 'monthly', priority: 0.6 },
    { url: absoluteUrl('/returns'), changeFrequency: 'monthly', priority: 0.5 },
    { url: absoluteUrl('/privacy'), changeFrequency: 'yearly', priority: 0.3 },
    { url: absoluteUrl('/terms'), changeFrequency: 'yearly', priority: 0.3 },
  ];

  try {
    const [categories, products] = await Promise.all([
      prisma.category.findMany({
        where: { products: { some: { isActive: true } } },
        select: { id: true, name: true, nameAr: true },
      }),
      prisma.product.findMany({
        where: { isActive: true },
        select: { id: true, updatedAt: true, name: true, nameAr: true },
      }),
    ]);

    for (const category of categories) {
      entries.push({
        url: absoluteUrl(`/category/${category.id}`),
        changeFrequency: 'weekly',
        priority: 0.75,
      });
    }

    for (const product of products) {
      entries.push({
        url: absoluteUrl(`/product/${product.id}`),
        lastModified: product.updatedAt,
        changeFrequency: 'weekly',
        priority: 0.85,
      });
    }
  } catch {
    // Keep the public static routes available if the database is temporarily unavailable.
  }

  return entries;
}
