export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, ok, unauthorized, forbidden, notFound, handleError, audit, err } from '@/lib/api-utils';
import { notifyAllActiveUsers, notifyUser } from '@/lib/notifications';

type P = { params: { id: string } };

export async function GET(_: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();

  try {
    const order = await prisma.shopOrder.findUnique({
      where: { id: params.id },
      include: {
        items: true,
        branch: { select: { id: true, name: true, nameAr: true } },
        reviewer: { select: { id: true, firstName: true, lastName: true } },
        customer: true,
      },
    });
    if (!order) return notFound('Shop order');
    return ok(order);
  } catch (error) {
    return handleError(error, 'GET /api/app-orders/:id');
  }
}

export async function PATCH(req: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();

  try {
    const body = await req.json();
    const action = body.action as 'approve' | 'reject' | 'reviewed' | 'cancel' | 'prepare' | 'in_transit' | 'deliver' | 'update_contact';
    const notes = typeof body.notes === 'string' ? body.notes : undefined;

    const order = await prisma.shopOrder.findUnique({ where: { id: params.id } });
    if (!order) return notFound('Shop order');

    if (action === 'update_contact') {
      if (order.status !== 'APPROVED') return err('لا يمكن تعديل بيانات العميل بعد بدء معالجة الطلب', 409);
      const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
      const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
      const customerAddress = typeof body.customerAddress === 'string' ? body.customerAddress.trim() : '';
      if (!customerName || customerName.length > 120) return err('اسم العميل مطلوب ويجب ألا يتجاوز 120 حرفًا');
      if (customerPhone.length > 40 || customerAddress.length > 500) return err('بيانات التواصل تتجاوز الحد المسموح');

      const updated = await prisma.shopOrder.update({
        where: { id: params.id },
        data: { customerName, customerPhone: customerPhone || null, customerAddress: customerAddress || null },
        include: { items: true, branch: true, reviewer: true },
      });
      await audit(dbUser.id, 'UPDATE_CONTACT', 'shop_order', updated.id, { customerName, customerPhone, customerAddress });
      return ok(updated);
    }

    const statusMap: Record<string, { status: any; reviewStatus: any; reviewerNotes: string | null }> = {
      approve: { status: 'APPROVED', reviewStatus: 'APPROVED', reviewerNotes: notes ?? 'IN_TRANSIT' },
      reject: { status: 'REJECTED', reviewStatus: 'REJECTED', reviewerNotes: notes ?? null },
      reviewed: { status: 'PAYMENT_REVIEWED', reviewStatus: 'APPROVED', reviewerNotes: notes ?? 'PREPARING' },
      prepare: { status: 'PAYMENT_REVIEWED', reviewStatus: 'APPROVED', reviewerNotes: notes ?? 'PREPARING' },
      in_transit: { status: 'APPROVED', reviewStatus: 'APPROVED', reviewerNotes: notes ?? 'IN_TRANSIT' },
      deliver: { status: 'APPROVED', reviewStatus: 'APPROVED', reviewerNotes: notes ?? 'DELIVERED' },
      cancel: { status: 'CANCELLED', reviewStatus: order.paymentReviewStatus, reviewerNotes: notes ?? null },
    };
    const next = statusMap[action];
    if (!next) return err('إجراء غير صالح');

    const updated = await prisma.shopOrder.update({
      where: { id: params.id },
      data: {
        status: next.status,
        paymentReviewStatus: next.reviewStatus,
        reviewerNotes: next.reviewerNotes,
        reviewedById: dbUser.id,
        reviewedAt: new Date(),
      },
      include: { items: true, branch: true, reviewer: true },
    });

    if (order.authUserId) {
      await notifyUser(order.authUserId, {
        type: next.status === 'APPROVED' ? 'INFO' : 'SYSTEM',
        title: 'Order status updated',
        titleAr: 'تم تحديث حالة الطلب',
        message: `Order ${updated.orderNumber} status changed to ${updated.status}`,
        messageAr: `تم تغيير حالة الطلب ${updated.orderNumber} إلى ${updated.status}`,
        data: { orderId: updated.id, status: updated.status, event: 'SHOP_ORDER_STATUS_CHANGED' },
      });
    }

    await notifyAllActiveUsers({
      type: 'SYSTEM',
      title: 'Shop order updated',
      titleAr: 'تم تحديث طلب التطبيق',
      message: `Order ${updated.orderNumber} changed to ${updated.status}`,
      messageAr: `تم تغيير حالة الطلب ${updated.orderNumber} إلى ${updated.status}`,
      data: { orderId: updated.id, status: updated.status, event: 'SHOP_ORDER_STATUS_CHANGED' },
    }, order.authUserId ? { excludeUserIds: [order.authUserId] } : undefined);

    await audit(dbUser.id, action.toUpperCase(), 'shop_order', updated.id, { status: updated.status, notes });
    return ok(updated);
  } catch (error) {
    return handleError(error, 'PATCH /api/app-orders/:id');
  }
}
