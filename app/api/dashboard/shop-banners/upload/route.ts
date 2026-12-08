export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { getAuthUser, ok, unauthorized, forbidden, err, handleError } from '@/lib/api-utils';
import { uploadShopBannerImage } from '@/lib/shop-banners';

export async function POST(request: NextRequest) {
  try {
    const { dbUser } = await getAuthUser('ADMIN');
    if (!dbUser) return unauthorized();
    if (!['OWNER', 'ADMIN'].includes(dbUser.role)) return forbidden();
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return err('ملف الصورة مطلوب.', 400);
    return ok({ url: await uploadShopBannerImage(file) }, 201);
  } catch (error) { return handleError(error, 'POST dashboard shop banner upload'); }
}
