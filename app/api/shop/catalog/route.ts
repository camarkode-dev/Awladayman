export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, handleError } from '@/lib/api-utils';
import { catalogProductStock, getCatalogProducts } from '@/lib/shop-catalog';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const search = searchParams.get('search') || '';
    const categoryId = searchParams.get('categoryId') || undefined;
    const sort = searchParams.get('sort') || 'latest';
    const limit = Math.min(parseInt(searchParams.get('limit') || '200'), 500);

    const catalogSort = sort === 'price' || sort === 'price-asc' ? 'price-asc' : sort === 'price-desc' ? 'price-desc' : sort === 'name' ? 'name' : 'latest';

    const [shop, categories, productResult, topProductsRaw] = await Promise.all([
      prisma.tenant.findFirst({
        select: {
          id: true,
          name: true,
          nameAr: true,
          phone: true,
          currency: true,
          taxRate: true,
          logo: true,
          invoiceSettings: {
            select: {
              id: true,
              logoUrl: true,
              footerNote: true,
              footerNoteAr: true,
              address: true,
              addressAr: true,
              paymentName: true,
              paymentPhone: true,
              paymentEmail: true,
              qrOneLabel: true,
              qrOneValue: true,
              qrTwoLabel: true,
              qrTwoValue: true,
              showTaxNumber: true,
              taxNumber: true,
              showLogo: true,
            },
          },
        },
      }),
      prisma.category.findMany({
        include: { _count: { select: { products: true } } },
        orderBy: { name: 'asc' },
      }),
      getCatalogProducts({ search, categoryId, sort: catalogSort, take: limit }),
      prisma.saleItem.groupBy({
        by: ['productId'],
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 50,
      }),
    ]);

    const productIds = topProductsRaw.map((item) => item.productId);
    const topProductDetails = productIds.length
      ? await prisma.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true, name: true, nameAr: true },
        })
      : [];
    const topLookup = new Map(topProductDetails.map((product) => [product.id, product]));
    const topProducts = topProductsRaw.map((item) => ({
      productId: item.productId,
      quantity: item._sum.quantity || 0,
      name: topLookup.get(item.productId)?.name || '',
      nameAr: topLookup.get(item.productId)?.nameAr || null,
    }));

    const shapedProducts = productResult.products.map((product) => ({
      ...product,
      stock: catalogProductStock(product),
      galleryImages: Array.isArray(product.galleryImages) ? product.galleryImages : [],
    }));

    if (sort === 'top') {
      const rank = new Map(topProducts.map((item, index) => [item.productId, index]));
      shapedProducts.sort((a, b) => (rank.get(a.id) ?? 9999) - (rank.get(b.id) ?? 9999));
    }

    return ok({ categories, products: shapedProducts, topProducts, shop });
  } catch (error) {
    return handleError(error, 'GET /api/shop/catalog');
  }
}
