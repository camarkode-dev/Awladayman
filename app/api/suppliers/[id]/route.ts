export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, ok, unauthorized, forbidden, handleError } from '@/lib/api-utils';
import { supplierSchema } from '@/lib/validations';
import { notifyAllActiveUsers } from '@/lib/notifications';

type Params = { params: { id: string } };

export async function PUT(req: NextRequest, { params }: Params) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();

  try {
    const body = supplierSchema.partial().parse(await req.json());
    const supplier = await prisma.supplier.update({ where: { id: params.id }, data: body });
    await notifyAllActiveUsers({
      type: 'SYSTEM',
      title: 'Supplier updated',
      titleAr: 'تم تعديل مورد',
      message: `Supplier ${supplier.name} was updated`,
      messageAr: `تم تعديل المورد ${supplier.nameAr || supplier.name}`,
      data: { entity: 'supplier', entityId: supplier.id, action: 'UPDATE' },
    });
    return ok(supplier);
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_: NextRequest, { params }: Params) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();

  try {
    await prisma.supplier.delete({ where: { id: params.id } });
    await notifyAllActiveUsers({
      type: 'SYSTEM',
      title: 'Supplier deleted',
      titleAr: 'تم حذف مورد',
      message: 'Supplier was deleted',
      messageAr: 'تم حذف مورد من النظام',
      data: { entity: 'supplier', entityId: params.id, action: 'DELETE' },
    });
    return ok({ message: 'Deleted' });
  } catch (error) {
    return handleError(error);
  }
}
