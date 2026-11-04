import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export type CatalogSort = 'latest' | 'price-asc' | 'price-desc' | 'name';

function searchTermForms(term: string) {
  const normalizedArabic = term.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  return Array.from(new Set([term, normalizedArabic]));
}

export function buildCatalogProductWhere(options: {
  search?: string;
  searchTerms?: string[];
  categoryId?: string;
  availableOnly?: boolean;
  maxPrice?: number;
  productIds?: string[];
}): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = { isActive: true };
  if (options.search) {
    where.OR = [
      { name: { contains: options.search, mode: 'insensitive' } },
      { nameAr: { contains: options.search, mode: 'insensitive' } },
      { sku: { contains: options.search, mode: 'insensitive' } },
      { barcode: { contains: options.search } },
    ];
  }
  if (options.searchTerms?.length) {
    where.AND = options.searchTerms.map((term) => ({
      OR: searchTermForms(term).flatMap((form) => [
        { name: { contains: form, mode: 'insensitive' as const } },
        { nameAr: { contains: form, mode: 'insensitive' as const } },
        { description: { contains: form, mode: 'insensitive' as const } },
        { sku: { contains: form, mode: 'insensitive' as const } },
        { barcode: { contains: form } },
      ]),
    }));
  }
  if (options.categoryId) where.categoryId = options.categoryId;
  if (options.availableOnly) where.inventory = { some: { quantity: { gt: 0 } } };
  if (options.maxPrice != null) where.price = { lte: options.maxPrice };
  if (options.productIds) where.id = { in: options.productIds };
  return where;
}

export function catalogProductOrder(sort: CatalogSort) {
  if (sort === 'price-asc') return { price: 'asc' as const };
  if (sort === 'price-desc') return { price: 'desc' as const };
  if (sort === 'name') return { name: 'asc' as const };
  return { createdAt: 'desc' as const };
}

export async function getCatalogProducts(options: {
  search?: string;
  searchTerms?: string[];
  categoryId?: string;
  availableOnly?: boolean;
  maxPrice?: number;
  productIds?: string[];
  sort?: CatalogSort;
  skip?: number;
  take: number;
}) {
  const where = buildCatalogProductWhere(options);
  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: { category: true, inventory: { include: { branch: { select: { id: true, name: true, nameAr: true } } } } },
      orderBy: catalogProductOrder(options.sort || 'latest'),
      skip: options.skip || 0,
      take: options.take,
    }),
    prisma.product.count({ where }),
  ]);
  return { products, total };
}

export function catalogProductStock(product: { inventory?: Array<{ quantity: number }> }) {
  return product.inventory?.reduce((sum, row) => sum + row.quantity, 0) ?? 0;
}
