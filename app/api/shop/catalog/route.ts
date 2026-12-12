export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { handleError, ok } from '@/lib/api-utils';
import { getPublicStoreCatalog } from '@/lib/public-store-catalog';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const rawMaxPrice = Number(searchParams.get('maxPrice'));
    const maxPrice = Number.isFinite(rawMaxPrice) && rawMaxPrice > 0 ? rawMaxPrice : undefined;
    const rawLimit = Number.parseInt(searchParams.get('limit') || '200', 10);

    const catalog = await getPublicStoreCatalog({
      search: searchParams.get('search') || '',
      categoryId: searchParams.get('categoryId') || undefined,
      maxPrice,
      sort: searchParams.get('sort') || 'latest',
      limit: Math.min(rawLimit, 500),
    });

    return ok(catalog);
  } catch (error) {
    return handleError(error, 'GET /api/shop/catalog');
  }
}
