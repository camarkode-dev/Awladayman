export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, notFound, handleError } from '@/lib/api-utils';

type P = { params: { id: string } };

const similarityStopWords = new Set([
  'من', 'في', 'على', 'الى', 'إلى', 'عن', 'مع', 'هذا', 'هذه', 'ذلك', 'التي', 'الذي',
  'لل', 'وال', 'بال', 'منتج', 'مميز', 'جديد', 'جودة', 'عالي', 'افضل', 'أفضل',
  'طقم', 'اطقم', 'ادوات', 'المنزلية', 'the', 'and', 'for', 'with', 'new', 'product', 'home', 'best',
]);

function productTerms(...values: Array<string | null | undefined>) {
  const text = values.filter(Boolean).join(' ').toLocaleLowerCase('ar-EG')
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^0-9A-Za-z\u0600-\u06FF\s]/g, ' ');

  return new Set(text.split(/\s+/).filter((term) => term.length > 2 && !similarityStopWords.has(term)));
}

export async function GET(_: NextRequest, { params }: P) {
  try {
    const product = await prisma.product.findFirst({
      where: { id: params.id, isActive: true },
      include: {
        category: true,
        inventory: { include: { branch: { select: { id: true, name: true, nameAr: true } } } },
      },
    });

    if (!product) return notFound('Product');

    const titleTerms = productTerms(product.name, product.nameAr);
    const descriptionTerms = productTerms(product.description);
    const rawSearchTerms = [product.nameAr, product.name, product.description]
      .filter(Boolean)
      .flatMap((value) => (value || '').normalize('NFKC').toLocaleLowerCase('ar-EG').split(/[^0-9A-Za-z\u0600-\u06FF]+/g))
      .filter((term) => term.length > 2 && !similarityStopWords.has(term));
    const searchTerms = Array.from(new Set(rawSearchTerms.concat(Array.from(titleTerms), Array.from(descriptionTerms)))).slice(0, 12);
    const similarityFilters = [
      ...(product.categoryId ? [{ categoryId: product.categoryId }] : []),
      ...searchTerms.map((term) => ({
        OR: [
          { name: { contains: term, mode: 'insensitive' as const } },
          { nameAr: { contains: term, mode: 'insensitive' as const } },
          { description: { contains: term, mode: 'insensitive' as const } },
        ],
      })),
    ];
    const candidates = similarityFilters.length
      ? await prisma.product.findMany({
          where: { isActive: true, id: { not: product.id }, OR: similarityFilters },
          select: {
            id: true,
            name: true,
            nameAr: true,
            description: true,
            price: true,
            compareAtPrice: true,
            discountPercent: true,
            categoryId: true,
            category: { select: { id: true, name: true, nameAr: true } },
            image: true,
            galleryImages: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 120,
        })
      : [];

    const related = candidates
      .map((candidate) => {
        const candidateTitleTerms = productTerms(candidate.name, candidate.nameAr);
        const candidateDescriptionTerms = productTerms(candidate.description);
        const sharedTitleTerms = Array.from(titleTerms).filter((term) => candidateTitleTerms.has(term)).length;
        const sharedDescriptionTerms = Array.from(descriptionTerms).filter((term) => candidateDescriptionTerms.has(term)).length;
        const titleInDescription = Array.from(titleTerms).filter((term) => candidateDescriptionTerms.has(term)).length;
        const descriptionInTitle = Array.from(descriptionTerms).filter((term) => candidateTitleTerms.has(term)).length;
        const sameCategory = Boolean(product.categoryId && candidate.categoryId === product.categoryId);
        const score = (sameCategory ? 3 : 0) + sharedTitleTerms * 4 + titleInDescription * 1.5 + descriptionInTitle * 2 + sharedDescriptionTerms * 0.5;
        const isRelevant = sharedTitleTerms > 0 || titleInDescription > 0 || descriptionInTitle > 0 || sharedDescriptionTerms > 1;
        return { candidate, score, isRelevant };
      })
      .filter((item) => item.isRelevant)
      .sort((a, b) => b.score - a.score || Math.abs(a.candidate.price - product.price) - Math.abs(b.candidate.price - product.price) || b.candidate.createdAt.getTime() - a.candidate.createdAt.getTime())
      .slice(0, 8)
      .map(({ candidate }) => candidate);

    return ok({
      product: (() => {
        const { inventory, ...publicProduct } = product;
        return {
          id: publicProduct.id,
          name: publicProduct.name,
          nameAr: publicProduct.nameAr,
          sku: publicProduct.sku,
          barcode: publicProduct.barcode,
          price: publicProduct.price,
          compareAtPrice: publicProduct.compareAtPrice,
          discountPercent: publicProduct.discountPercent,
          taxRate: publicProduct.taxRate,
          categoryId: publicProduct.categoryId,
          category: publicProduct.category,
          image: publicProduct.image,
          description: publicProduct.description,
          createdAt: publicProduct.createdAt,
          galleryImages: Array.isArray(product.galleryImages) ? product.galleryImages : [],
        };
      })(),
      related: related.map((item) => ({
        id: item.id,
        name: item.name,
        nameAr: item.nameAr,
        price: item.price,
        compareAtPrice: item.compareAtPrice,
        discountPercent: item.discountPercent,
        categoryId: item.categoryId,
        category: item.category,
        image: item.image,
        description: item.description,
        galleryImages: Array.isArray(item.galleryImages) ? item.galleryImages : [],
      })),
    });
  } catch (error) {
    return handleError(error, 'GET /api/shop/products/:id');
  }
}
