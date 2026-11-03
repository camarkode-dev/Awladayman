export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, ok, created, unauthorized, forbidden, handleError } from '@/lib/api-utils';
import { supplierSchema } from '@/lib/validations';
import { notifyAllActiveUsers } from '@/lib/notifications';

export async function GET() {
  const { dbUser } = await getAuthUser();
  if (!dbUser) return unauthorized();
  const data = await prisma.supplier.findMany({ orderBy: { name: 'asc' } });
  return ok(data);
}

export async function POST(req: NextRequest) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();
  try {
    const body = supplierSchema.parse(await req.json());
    const supplier = await prisma.supplier.create({ data: body });
    await notifyAllActiveUsers({
      type: 'INFO',
      title: 'Supplier added',
      titleAr: 'تمت إضافة مورد',
      message: `Supplier ${supplier.name} was added`,
      messageAr: `تمت إضافة المورد ${supplier.nameAr || supplier.name}`,
      data: { entity: 'supplier', entityId: supplier.id, action: 'CREATE' },
    });
    return created(supplier);
  } catch (e) { return handleError(e); }
}
