export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, ok, unauthorized, forbidden, handleError } from '@/lib/api-utils';
import { branchSchema } from '@/lib/validations';
import { notifyAllActiveUsers } from '@/lib/notifications';

type P = { params: { id: string } };

export async function PUT(req: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();
  try {
    const body = branchSchema.partial().parse(await req.json());
    const branch = await prisma.branch.update({ where: { id: params.id }, data: body });
    await notifyAllActiveUsers({
      type: 'SYSTEM',
      title: 'Branch updated',
      titleAr: 'تم تعديل فرع',
      message: `Branch ${branch.name} was updated`,
      messageAr: `تم تعديل الفرع ${branch.nameAr || branch.name}`,
      data: { entity: 'branch', entityId: branch.id, action: 'UPDATE' },
    });
    return ok(branch);
  } catch (e) { return handleError(e); }
}

export async function DELETE(_: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();
  try {
    const branch = await prisma.branch.findUnique({ where: { id: params.id } });
    if (branch?.isMain) return handleError(new Error('Cannot delete main branch'));
    await prisma.branch.update({ where: { id: params.id }, data: { isActive: false } });
    await notifyAllActiveUsers({
      type: 'SYSTEM',
      title: 'Branch deleted',
      titleAr: 'تم حذف فرع',
      message: 'Branch was deleted',
      messageAr: 'تم حذف فرع من النظام',
      data: { entity: 'branch', entityId: params.id, action: 'DELETE' },
    });
    return ok({ message: 'Deleted' });
  } catch (e) { return handleError(e); }
}
