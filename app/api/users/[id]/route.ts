export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAuthUser, ok, unauthorized, forbidden, notFound, handleError, audit, serviceUnavailable } from '@/lib/api-utils';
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
    const adminClient = createAdminClient();
    if (!adminClient) return serviceUnavailable('إعدادات Supabase Admin غير متوفرة');

    const target = await prisma.user.findUnique({
      where: { id: params.id },
      select: { id: true, role: true },
    });
    if (!target) return notFound('User');
    if (target.role === 'OWNER') return forbidden('لا يمكن حذف حساب المالك');

    // Remove access first; a 404 means a previous attempt already removed the Auth user.
    const { error: authError } = await adminClient.auth.admin.deleteUser(params.id);
    if (authError && authError.status !== 404) throw authError;

    await prisma.$transaction(async (tx) => {
      await tx.user.delete({ where: { id: params.id } });
      await tx.auditLog.create({
        data: {
          userId: dbUser.id,
          action: 'DELETE',
          entity: 'user',
          entityId: params.id,
          metadata: { role: target.role },
        },
      });
    });

    // The deletion is complete even if a non-critical notification cannot be delivered.
    await notifyAllActiveUsers({
      type: 'SYSTEM',
      title: 'User deleted',
      titleAr: 'تم حذف مستخدم',
      message: 'A user was permanently deleted',
      messageAr: 'تم حذف حساب موظف نهائيًا من النظام',
      data: { entity: 'user', entityId: params.id, action: 'DELETE' },
    }).catch((error) => console.error('[users.delete] notification failed', error));

    return ok({ id: params.id, deleted: true });
  } catch (e) { return handleError(e); }
}
