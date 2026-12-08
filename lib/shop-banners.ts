import { randomUUID } from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';

export const SHOP_BANNER_BUCKET = 'shop-banners';
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export async function uploadShopBannerImage(file: File) {
  if (!ALLOWED_IMAGE_TYPES.has(file.type) || file.size > 8 * 1024 * 1024) throw new Error('اختر صورة بصيغة JPG أو PNG أو WebP أو AVIF لا يتجاوز حجمها 8 ميجابايت.');
  const admin = createAdminClient();
  if (!admin) throw new Error('تخزين الصور غير مهيأ.');
  const listed = await admin.storage.listBuckets();
  if (!listed.data?.some((bucket) => bucket.name === SHOP_BANNER_BUCKET)) {
    const created = await admin.storage.createBucket(SHOP_BANNER_BUCKET, { public: true, fileSizeLimit: 8 * 1024 * 1024, allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] });
    if (created.error) throw created.error;
  }
  const ext = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'img';
  const path = `${randomUUID()}.${ext}`;
  const { error } = await admin.storage.from(SHOP_BANNER_BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (error) throw error;
  return admin.storage.from(SHOP_BANNER_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function deleteShopBannerImages(urls: Array<string | null | undefined>) {
  const prefix = `/storage/v1/object/public/${SHOP_BANNER_BUCKET}/`;
  const paths = urls.flatMap((value) => {
    if (!value) return [];
    try {
      const pathname = new URL(value).pathname;
      const index = pathname.indexOf(prefix);
      return index < 0 ? [] : [decodeURIComponent(pathname.slice(index + prefix.length))];
    } catch {
      return [];
    }
  });
  if (!paths.length) return;
  const admin = createAdminClient();
  if (!admin) throw new Error('تخزين الصور غير مهيأ.');
  const { error } = await admin.storage.from(SHOP_BANNER_BUCKET).remove(paths);
  if (error) throw error;
}
