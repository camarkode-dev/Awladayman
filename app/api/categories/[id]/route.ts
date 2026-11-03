export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, ok, unauthorized, forbidden, notFound, handleError } from '@/lib/api-utils';
import { categorySchema } from '@/lib/validations';
import { notifyAllActiveUsers } from '@/lib/notifications';

type P = { params: { id: string } };

export async function PUT(req: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();
  try {
    const body = categorySchema.partial().parse(await req.json());
    const cat = await prisma.category.update({ where: { id: params.id }, data: body });
    await notifyAllActiveUsers({
      type: 'SYSTEM',
      title: 'Category updated',
      titleAr: 'تم تعديل تصنيف',
      message: `Category ${cat.name} was updated`,
      messageAr: `تم تعديل التصنيف ${cat.nameAr || cat.name}`,
      data: { entity: 'category', entityId: cat.id, action: 'UPDATE' },
    });
    return ok(cat);
  } catch (e) { return handleError(e); }
}

export async function DELETE(_: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();
  try {
    await prisma.category.delete({ where: { id: params.id } });
    await notifyAllActiveUsers({
      type: 'SYSTEM',
      title: 'Category deleted',
      titleAr: 'تم حذف تصنيف',
      message: 'Category was deleted',
      messageAr: 'تم حذف تصنيف من النظام',
      data: { entity: 'category', entityId: params.id, action: 'DELETE' },
    });
    return ok({ message: 'Deleted' });
  } catch (e) { return handleError(e); }
}
