export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, ok, unauthorized, forbidden, notFound, handleError, audit } from '@/lib/api-utils';
import { productUpdateSchema } from '@/lib/validations';
import { notifyAllActiveUsers } from '@/lib/notifications';

type Params = { params: { id: string } };

export async function GET(_req: NextRequest, { params }: Params) {
  const { dbUser } = await getAuthUser();
  if (!dbUser) return unauthorized();

  const product = await prisma.product.findUnique({
    where: { id: params.id },
    include: {
      category: true,
      inventory: { include: { branch: { select: { id: true, name: true, nameAr: true } } } },
    },
  });

  if (!product) return notFound('Product');
  return ok(product);
}

export async function PUT(req: NextRequest, { params }: Params) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();

  try {
    const body = productUpdateSchema.parse(await req.json());
    const { initialStock, branchId, minStock, ...data } = body as any;

    const currentProduct = await prisma.product.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        name: true,
        nameAr: true,
        price: true,
        compareAtPrice: true,
        discountPercent: true,
        categoryId: true,
      },
    });
    if (!currentProduct) return notFound('Product');

    const product = await prisma.$transaction(async (tx) => {
      const updatedProduct = await tx.product.update({
        where: { id: params.id },
        data: {
          ...data,
          ...(minStock !== undefined ? { minStock } : {}),
        },
        include: { category: true },
      });

      const targetBranchId = branchId || dbUser.branchId;
      if (targetBranchId && (initialStock !== undefined || minStock !== undefined)) {
        await tx.inventory.upsert({
          where: { productId_branchId: { productId: params.id, branchId: targetBranchId } },
          create: {
            productId: params.id,
            branchId: targetBranchId,
            quantity: initialStock ?? 0,
            minStock: minStock ?? updatedProduct.minStock,
          },
          update: {
            ...(initialStock !== undefined ? { quantity: initialStock } : {}),
            ...(minStock !== undefined ? { minStock } : {}),
          },
        });
      }

      return updatedProduct;
    });

    await audit(dbUser.id, 'UPDATE', 'product', product.id, data);

    const changeParts: string[] = [];
    if (typeof data.price === 'number' && data.price !== currentProduct.price) {
      changeParts.push(`price ${currentProduct.price} -> ${data.price}`);
    }
    if (typeof data.compareAtPrice === 'number' && data.compareAtPrice !== currentProduct.compareAtPrice) {
      changeParts.push(`compare at price ${currentProduct.compareAtPrice ?? '-'} -> ${data.compareAtPrice}`);
    }
    if (typeof data.discountPercent === 'number' && data.discountPercent !== currentProduct.discountPercent) {
      changeParts.push(`discount ${currentProduct.discountPercent ?? 0}% -> ${data.discountPercent}%`);
    }
    if (data.categoryId && data.categoryId !== currentProduct.categoryId) {
      changeParts.push('category changed');
    }

    await notifyAllActiveUsers({
      type: 'SYSTEM',
      title: 'Product updated',
      titleAr: 'تم تعديل منتج',
      message: `Product ${product.name} was updated`,
      messageAr: `تم تعديل المنتج ${product.nameAr || product.name}${changeParts.length ? `: ${changeParts.join(', ')}` : ''}`,
      data: {
        entity: 'product',
        entityId: product.id,
        action: 'UPDATE',
        changes: changeParts,
      },
    });

    return ok(product);
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  return PUT(req, { params });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { dbUser } = await getAuthUser('OWNER');
  if (!dbUser) return unauthorized();
  if (dbUser.role !== 'OWNER') return forbidden();

  try {
    const [saleItemCount, transferItemCount] = await Promise.all([
      prisma.saleItem.count({ where: { productId: params.id } }),
      prisma.stockTransferItem.count({ where: { productId: params.id } }),
    ]);

    if (saleItemCount > 0 || transferItemCount > 0) {
      const existingProduct = await prisma.product.findUnique({
        where: { id: params.id },
        select: { barcode: true, sku: true },
      });

      await prisma.product.update({
        where: { id: params.id },
        data: { isActive: false, barcode: null, sku: null },
      });
      await audit(dbUser.id, 'DELETE', 'product', params.id, {
        archived: true,
        releasedBarcode: existingProduct?.barcode,
        releasedSku: existingProduct?.sku,
      });
      await notifyAllActiveUsers({
        type: 'SYSTEM',
        title: 'Product deleted',
        titleAr: 'تم حذف منتج',
        message: 'A product was deleted',
        messageAr: 'تم حذف منتج من النظام',
        data: {
          entity: 'product',
          entityId: params.id,
          action: 'DELETE',
          archived: true,
        },
      });
      return ok({ message: 'Product archived because it has sales history.' });
    }

    await prisma.product.delete({ where: { id: params.id } });
    await audit(dbUser.id, 'DELETE', 'product', params.id, { archived: false });
    await notifyAllActiveUsers({
      type: 'SYSTEM',
      title: 'Product deleted',
      titleAr: 'تم حذف منتج',
      message: 'A product was deleted',
      messageAr: 'تم حذف منتج من النظام',
      data: {
        entity: 'product',
        entityId: params.id,
        action: 'DELETE',
        archived: false,
      },
    });
    return ok({ message: 'Product permanently deleted.' });
  } catch (e) {
    return handleError(e);
  }
}
