import { randomUUID } from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';

const CATEGORY_IMAGE_BUCKET = 'category-images';
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const MAX_IMAGE_SIZE = 8 * 1024 * 1024;

export async function uploadCategoryImage(file: File) {
  if (!ALLOWED_IMAGE_TYPES.has(file.type) || file.size > MAX_IMAGE_SIZE) {
    throw new Error('اختر صورة بصيغة JPG أو PNG أو WebP أو AVIF لا يتجاوز حجمها 8 ميجابايت.');
  }

  const admin = createAdminClient();
  if (!admin) throw new Error('تخزين الصور غير مهيأ.');

  const { data: buckets, error: listError } = await admin.storage.listBuckets();
  if (listError) throw listError;
  if (!buckets) throw new Error('تعذر التحقق من إعداد تخزين الصور.');

  if (!buckets.some((bucket) => bucket.name === CATEGORY_IMAGE_BUCKET)) {
    const { error } = await admin.storage.createBucket(CATEGORY_IMAGE_BUCKET, {
      public: true,
      fileSizeLimit: MAX_IMAGE_SIZE,
      allowedMimeTypes: Array.from(ALLOWED_IMAGE_TYPES),
    });
    if (error) {
      const { data: verifiedBuckets, error: verifyError } = await admin.storage.listBuckets();
      if (verifyError) throw verifyError;
      if (!verifiedBuckets?.some((bucket) => bucket.name === CATEGORY_IMAGE_BUCKET)) throw error;
    }
  }

  const extension = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'img';
  const path = `${randomUUID()}.${extension}`;
  const { error: uploadError } = await admin.storage
    .from(CATEGORY_IMAGE_BUCKET)
    .upload(path, Buffer.from(await file.arrayBuffer()), {
      contentType: file.type,
      upsert: false,
    });
  if (uploadError) throw uploadError;

  return admin.storage.from(CATEGORY_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
}
