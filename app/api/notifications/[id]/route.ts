export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, ok, unauthorized, notFound, handleError } from '@/lib/api-utils';

type P = { params: { id: string } };

export async function PATCH(_: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser();
  if (!dbUser) return unauthorized();

  try {
    const result = await prisma.notification.updateMany({
      where: {
        id: params.id,
        OR: [{ userId: dbUser.id }, { userId: null }],
      },
      data: { isRead: true },
    });

    if (result.count === 0) return notFound('Notification');
    return ok({ message: 'Updated' });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser();
  if (!dbUser) return unauthorized();

  try {
    const result = await prisma.notification.deleteMany({
      where: {
        id: params.id,
        OR: [{ userId: dbUser.id }, { userId: null }],
      },
    });

    if (result.count === 0) return notFound('Notification');
    return ok({ message: 'Deleted' });
  } catch (e) {
    return handleError(e);
  }
}

