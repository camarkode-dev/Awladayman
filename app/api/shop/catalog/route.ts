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
    const rawMaxPrice = Number(searchParams.get('maxPrice'));
    const maxPrice = Number.isFinite(rawMaxPrice) && rawMaxPrice > 0 ? rawMaxPrice : undefined;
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
        include: {
          _count: { select: { products: true } },
          products: {
            where: { isActive: true },
            select: { image: true, galleryImages: true },
            orderBy: { createdAt: 'desc' },
             take: 8,
          },
        },
        orderBy: { name: 'asc' },
      }),
      getCatalogProducts({ search, categoryId, maxPrice, sort: catalogSort, take: limit }),
      prisma.saleItem.groupBy({
        by: ['productId'],
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 50,
      }),
    ]);

    const now = new Date();
    const banners = shop
      ? await prisma.shopBanner.findMany({
          where: {
            tenantId: shop.id,
            isActive: true,
            AND: [
              { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
              { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
            ],
          },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
          select: { id: true, title: true, description: true, buttonText: true, buttonUrl: true, desktopImage: true, mobileImage: true, placement: true },
        })
      : [];
    const inlineBanners = banners.filter((banner) => banner.placement === 'INLINE');
    const heroBanners = banners.filter((banner) => banner.placement !== 'INLINE');
    const shapedCategories = categories.map(({ products: categoryProducts, ...category }) => {
        const productImage = categoryProducts.find((product) => typeof product.image === 'string' && product.image.trim())?.image;
        const firstGalleryImage = categoryProducts.flatMap((product) =>
          Array.isArray(product.galleryImages)
            ? product.galleryImages.map((image) => typeof image === 'string' ? image : image && typeof image === 'object' && 'url' in image ? image.url : image && typeof image === 'object' && 'src' in image ? image.src : null)
            : [],
        ).find((image) => typeof image === 'string' && image.trim());
        return { ...category, image: category.image || productImage || firstGalleryImage || null };
    });

    const productIds = topProductsRaw.map((item) => item.productId);
    const topProductDetails = productIds.length
      ? await prisma.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true, name: true, nameAr: true },
        })
      : [];
    const topLookup = new Map(topProductDetails.map((product) => [product.id, product]));
    const topProductOrder = topProductsRaw.map((item) => ({
      productId: item.productId,
      name: topLookup.get(item.productId)?.name || '',
      nameAr: topLookup.get(item.productId)?.nameAr || null,
    }));

    const shapedProducts = productResult.products.map((product) => {
      const { inventory, ...publicProduct } = product;
      return {
        id: publicProduct.id,
        name: publicProduct.name,
        nameAr: publicProduct.nameAr,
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
    });

    if (sort === 'top') {
      const rank = new Map(topProductOrder.map((item, index) => [item.productId, index]));
      shapedProducts.sort((a, b) => (rank.get(a.id) ?? 9999) - (rank.get(b.id) ?? 9999));
    }

    return ok({ categories: shapedCategories, products: shapedProducts, topProductIds: topProductOrder.map((item) => item.productId), shop, banners: heroBanners, inlineBanners });
  } catch (error) {
    return handleError(error, 'GET /api/shop/catalog');
  }
}
