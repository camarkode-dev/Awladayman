export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { getAuthUser, ok, unauthorized, forbidden, err, handleError } from '@/lib/api-utils';
import { uploadCategoryImage } from '@/lib/category-images';

export async function POST(request: NextRequest) {
  try {
    const { dbUser } = await getAuthUser('ADMIN');
    if (!dbUser) return unauthorized();
    if (dbUser.role === 'CASHIER') return forbidden();

    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return err('ملف الصورة مطلوب.', 400);

    return ok({ url: await uploadCategoryImage(file) }, 201);
  } catch (error) {
    return handleError(error, 'POST category image upload');
  }
}
