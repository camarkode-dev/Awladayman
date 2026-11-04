export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { audit, forbidden, getAuthUser, handleError, notFound, ok, unauthorized } from '@/lib/api-utils';
import { ensureNotificationCampaignTable } from '@/lib/notification-campaigns-db';
import { broadcastCampaignChange } from '@/lib/notification-campaigns';

type P = { params: { id: string } };

const campaignSchema = z.object({
  kind: z.enum(['OFFER', 'PROMO_CODE', 'ANNOUNCEMENT']),
  title: z.string().trim().min(2),
  titleAr: z.string().trim().optional().or(z.literal('')).transform((value) => (value?.trim() ? value.trim() : undefined)),
  message: z.string().trim().min(2),
  messageAr: z.string().trim().optional().or(z.literal('')).transform((value) => (value?.trim() ? value.trim() : undefined)),
  code: z.string().trim().optional().or(z.literal('')).transform((value) => (value?.trim() ? value.trim().toUpperCase() : undefined)),
  discountPercent: z.coerce.number().min(0).max(100).optional().nullable(),
  targetUrl: z.string().trim().optional().or(z.literal('')).transform((value) => (value?.trim() ? value.trim() : undefined)).refine((value) => {
    if (!value) return true;
    if (value.startsWith('/') && !value.startsWith('//')) return true;
    try { return new URL(value).protocol === 'https:'; } catch { return false; }
  }, 'Target must be a relative app path or a secure HTTPS URL.'),
  startsAt: z.coerce.date().optional().nullable(),
  expiresAt: z.coerce.date().optional().nullable(),
  isActive: z.coerce.boolean().optional(),
});

export async function PATCH(req: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();

  try {
    await ensureNotificationCampaignTable();

    const body = campaignSchema.parse(await req.json());
    const previous = await prisma.notificationCampaign.findUnique({ where: { id: params.id } });
    if (!previous) return notFound('Notification campaign');

    const campaign = await prisma.notificationCampaign.update({
      where: { id: params.id },
      data: {
        kind: body.kind,
        title: body.title,
        titleAr: body.titleAr,
        message: body.message,
        messageAr: body.messageAr,
        code: body.code,
        discountPercent: body.discountPercent ?? null,
        targetUrl: body.targetUrl,
        startsAt: body.startsAt ?? null,
        expiresAt: body.expiresAt ?? null,
        isActive: body.isActive ?? previous.isActive,
      },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
      },
    });

    const broadcastCount = await broadcastCampaignChange(campaign, 'UPDATE');
    await audit(dbUser.id, 'UPDATE', 'notification_campaign', campaign.id, {
      kind: campaign.kind,
      code: campaign.code,
      discountPercent: campaign.discountPercent,
      broadcastCount,
    });

    return ok({ campaign, broadcastCount });
  } catch (error) {
    return handleError(error, 'PATCH /api/dashboard/notifications/:id');
  }
}

export async function DELETE(_: NextRequest, { params }: P) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();

  try {
    await ensureNotificationCampaignTable();

    const previous = await prisma.notificationCampaign.findUnique({ where: { id: params.id } });
    if (!previous) return notFound('Notification campaign');

    await prisma.notificationCampaign.delete({ where: { id: params.id } });

    const broadcastCount = await broadcastCampaignChange(previous, 'DELETE');
    await audit(dbUser.id, 'DELETE', 'notification_campaign', previous.id, {
      kind: previous.kind,
      code: previous.code,
      discountPercent: previous.discountPercent,
      broadcastCount,
    });

    return ok({ deleted: true, broadcastCount });
  } catch (error) {
    return handleError(error, 'DELETE /api/dashboard/notifications/:id');
  }
}
