export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, ok, unauthorized, forbidden, err, handleError } from '@/lib/api-utils';
import { deleteShopBannerImages } from '@/lib/shop-banners';

function isSafeButtonUrl(value: string) {
  return (value.startsWith('/') && !value.startsWith('//')) || /^https:\/\//i.test(value);
}

async function authorized() {
  const { dbUser } = await getAuthUser('ADMIN');
  return dbUser && (dbUser.role === 'OWNER' || dbUser.role === 'ADMIN') ? dbUser : null;
}

export async function GET() {
  try {
    const user = await authorized();
    if (!user) return unauthorized();
    const tenantId = user.tenantId || user.tenant?.id;
    if (!tenantId) return forbidden();
    return ok(await prisma.shopBanner.findMany({ where: { tenantId }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] }));
  } catch (error) { return handleError(error, 'GET dashboard shop banners'); }
}

export async function POST(request: NextRequest) {
  try {
    const user = await authorized();
    if (!user) return unauthorized();
    const tenantId = user.tenantId || user.tenant?.id;
    if (!tenantId) return forbidden();
    const body = await request.json();
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 180) : '';
    const desktopImage = typeof body.desktopImage === 'string' ? body.desktopImage.trim() : '';
    if (!title || !desktopImage) return err('العنوان وصورة الكمبيوتر مطلوبان.', 400);
    const placement = body.placement === undefined || body.placement === 'HERO' ? 'HERO' : body.placement === 'INLINE' ? 'INLINE' : null;
    if (!placement) return err('موضع عرض البنر غير صالح.', 400);
    const buttonUrl = typeof body.buttonUrl === 'string' ? body.buttonUrl.trim().slice(0, 1000) : '';
    if (buttonUrl && !isSafeButtonUrl(buttonUrl)) return err('رابط الزر يجب أن يبدأ بـ / أو يستخدم HTTPS.', 400);
    const data = {
      tenantId, title, desktopImage,
      description: typeof body.description === 'string' ? body.description.trim().slice(0, 1000) : null,
      buttonText: typeof body.buttonText === 'string' ? body.buttonText.trim().slice(0, 80) : null,
      buttonUrl: buttonUrl || null,
      mobileImage: typeof body.mobileImage === 'string' && body.mobileImage ? body.mobileImage : null,
      placement,
      sortOrder: Number.isFinite(Number(body.sortOrder)) ? Math.trunc(Number(body.sortOrder)) : 0,
      isActive: body.isActive !== false,
      startsAt: body.startsAt ? new Date(body.startsAt) : null,
      endsAt: body.endsAt ? new Date(body.endsAt) : null,
    };
    if (data.startsAt && Number.isNaN(data.startsAt.getTime()) || data.endsAt && Number.isNaN(data.endsAt.getTime())) return err('تاريخ العرض غير صالح.', 400);
    if (data.startsAt && data.endsAt && data.startsAt >= data.endsAt) return err('يجب أن يكون تاريخ نهاية العرض بعد تاريخ بدايته.', 400);
    return ok(await prisma.shopBanner.create({ data }), 201);
  } catch (error) { return handleError(error, 'POST dashboard shop banner'); }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await authorized();
    if (!user) return unauthorized();
    const tenantId = user.tenantId || user.tenant?.id;
    if (!tenantId) return forbidden();
    const body = await request.json();
    if (typeof body.id !== 'string') return err('معرّف البنر مطلوب.', 400);
    const existing = await prisma.shopBanner.findFirst({ where: { id: body.id, tenantId } });
    if (!existing) return err('البنر غير موجود.', 404);
    if (body.action === 'delete') {
      await prisma.shopBanner.delete({ where: { id: existing.id } });
      try {
        await deleteShopBannerImages([existing.desktopImage, existing.mobileImage]);
        return ok({ deleted: true, imagesDeleted: true });
      } catch {
        return ok({ deleted: true, imagesDeleted: false });
      }
    }
    const buttonUrl = body.buttonUrl === undefined ? existing.buttonUrl : String(body.buttonUrl || '').trim();
    if (buttonUrl && !isSafeButtonUrl(buttonUrl)) return err('رابط الزر يجب أن يبدأ بـ / أو يستخدم HTTPS.', 400);
    const title = body.title === undefined ? existing.title : String(body.title).trim().slice(0, 180);
    const desktopImage = body.desktopImage === undefined ? existing.desktopImage : String(body.desktopImage).trim();
    const placement = body.placement === undefined ? existing.placement : body.placement === 'INLINE' ? 'INLINE' : body.placement === 'HERO' ? 'HERO' : null;
    if (!placement) return err('موضع عرض البنر غير صالح.', 400);
    if (!title || !desktopImage) return err('العنوان وصورة الكمبيوتر مطلوبان.', 400);
    const startsAt = body.startsAt === undefined ? existing.startsAt : body.startsAt ? new Date(body.startsAt) : null;
    const endsAt = body.endsAt === undefined ? existing.endsAt : body.endsAt ? new Date(body.endsAt) : null;
    if (startsAt && Number.isNaN(startsAt.getTime()) || endsAt && Number.isNaN(endsAt.getTime())) return err('تاريخ العرض غير صالح.', 400);
    if (startsAt && endsAt && startsAt >= endsAt) return err('يجب أن يكون تاريخ نهاية العرض بعد تاريخ بدايته.', 400);
    const updated = await prisma.shopBanner.update({ where: { id: existing.id }, data: {
      title,
      description: body.description === undefined ? existing.description : String(body.description || '').trim().slice(0, 1000) || null,
      buttonText: body.buttonText === undefined ? existing.buttonText : String(body.buttonText || '').trim().slice(0, 80) || null,
      buttonUrl: buttonUrl || null,
      desktopImage,
      mobileImage: body.mobileImage === undefined ? existing.mobileImage : String(body.mobileImage || '').trim() || null,
      placement,
      sortOrder: body.sortOrder === undefined ? existing.sortOrder : Math.trunc(Number(body.sortOrder) || 0),
      isActive: body.isActive === undefined ? existing.isActive : body.isActive === true,
      startsAt,
      endsAt,
    } });
    return ok(updated);
  } catch (error) { return handleError(error, 'PATCH dashboard shop banner'); }
}
