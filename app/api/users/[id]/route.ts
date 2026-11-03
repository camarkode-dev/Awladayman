export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAuthUser, ok, unauthorized, forbidden, notFound, handleError, audit } from '@/lib/api-utils';
import { updateUserSchema } from '@/lib/validations';
import { notifyAllActiveUsers } from '@/lib/notifications';

type P = { params: { id: string } };

export async function GET(_: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();

  const user = await prisma.user.findUnique({
    where: { id: params.id },
    include: { branch: true, _count: { select: { sales: true } } },
  });
  if (!user) return notFound('User');
  return ok(user);
}

export async function PATCH(req: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();

  try {
    const body = updateUserSchema.parse(await req.json());
    const user = await prisma.user.update({
      where: { id: params.id },
      data: body,
      include: { branch: true },
    });
    await audit(dbUser.id, 'UPDATE', 'user', params.id, body);
    await notifyAllActiveUsers({
      type: 'SYSTEM',
      title: 'User updated',
      titleAr: 'تم تعديل مستخدم',
      message: `User ${user.firstName} ${user.lastName} was updated`,
      messageAr: `تم تعديل المستخدم ${user.firstName} ${user.lastName}`,
      data: { entity: 'user', entityId: user.id, action: 'UPDATE' },
    });
    return ok(user);
  } catch (e) { return handleError(e); }
}

export async function DELETE(_: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();
  if (params.id === dbUser.id) return forbidden('لا يمكنك حذف حسابك الخاص');

  try {
    // Remove from Supabase auth so user can no longer login
    const adminClient = createAdminClient();
    if (adminClient) {
      await adminClient.auth.admin.deleteUser(params.id).catch(() => {});
    }

    // Soft-delete in DB to preserve sales history
    const user = await prisma.user.update({
      where: { id: params.id },
      data: { isActive: false },
    });
    await audit(dbUser.id, 'DELETE', 'user', params.id);
    await notifyAllActiveUsers({
      type: 'SYSTEM',
      title: 'User deleted',
      titleAr: 'تم حذف مستخدم',
      message: 'User was deleted',
      messageAr: 'تم حذف مستخدم من النظام',
      data: { entity: 'user', entityId: params.id, action: 'DELETE' },
    });
    return ok(user);
  } catch (e) { return handleError(e); }
}
