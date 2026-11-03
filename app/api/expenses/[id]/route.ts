export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, ok, unauthorized, forbidden, notFound } from '@/lib/api-utils';
import { notifyAllActiveUsers } from '@/lib/notifications';

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();

  const expense = await prisma.expense.findUnique({ where: { id: params.id } });
  if (!expense || expense.branchId !== dbUser.branchId) return notFound('Expense');

  await prisma.expense.delete({ where: { id: params.id } });
  await notifyAllActiveUsers({
    type: 'SYSTEM',
    title: 'Expense deleted',
    titleAr: 'تم حذف مصروف',
    message: 'Expense was deleted',
    messageAr: 'تم حذف مصروف من النظام',
    data: { entity: 'expense', entityId: params.id, action: 'DELETE' },
  });
  return ok({ message: 'Deleted' });
}
