export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { NotificationCampaignKind } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { audit, created, forbidden, getAuthUser, ok, unauthorized, handleError, isMissingDatabaseTableError } from '@/lib/api-utils';
import { ensureNotificationCampaignTable } from '@/lib/notification-campaigns-db';
import { broadcastCampaignChange } from '@/lib/notification-campaigns';

const campaignSchema = z.object({
  kind: z.enum(['OFFER', 'PROMO_CODE', 'ANNOUNCEMENT']),
  title: z.string().trim().min(2),
  titleAr: z.string().trim().optional().or(z.literal('')).transform((value) => (value?.trim() ? value.trim() : undefined)),
  message: z.string().trim().min(2),
  messageAr: z.string().trim().optional().or(z.literal('')).transform((value) => (value?.trim() ? value.trim() : undefined)),
  code: z.string().trim().optional().or(z.literal('')).transform((value) => (value?.trim() ? value.trim().toUpperCase() : undefined)),
  discountPercent: z.coerce.number().min(0).max(100).optional(),
  targetUrl: z.string().trim().optional().or(z.literal('')).transform((value) => (value?.trim() ? value.trim() : undefined)).refine((value) => {
    if (!value) return true;
    if (value.startsWith('/') && !value.startsWith('//')) return true;
    try { return new URL(value).protocol === 'https:'; } catch { return false; }
  }, 'Target must be a relative app path or a secure HTTPS URL.'),
  startsAt: z.coerce.date().optional().nullable(),
  expiresAt: z.coerce.date().optional().nullable(),
  isActive: z.coerce.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();

  try {
    try {
      await ensureNotificationCampaignTable();
    } catch (setupError) {
      if (!isMissingDatabaseTableError(setupError, 'NotificationCampaign')) throw setupError;
    }

    const search = req.nextUrl.searchParams.get('search')?.trim() || '';
    const kind = req.nextUrl.searchParams.get('kind')?.trim();
    const status = req.nextUrl.searchParams.get('status')?.trim();

    const where: any = {};
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { titleAr: { contains: search, mode: 'insensitive' } },
        { message: { contains: search, mode: 'insensitive' } },
        { messageAr: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (kind) where.kind = kind as NotificationCampaignKind;
    if (status === 'active') where.isActive = true;
    if (status === 'inactive') where.isActive = false;

    const [campaigns, total, activeCount, promoCount, offerCount] = await Promise.all([
      prisma.notificationCampaign.findMany({
        where,
        include: {
          createdBy: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.notificationCampaign.count({ where }),
      prisma.notificationCampaign.count({ where: { isActive: true } }),
      prisma.notificationCampaign.count({ where: { kind: 'PROMO_CODE' } }),
      prisma.notificationCampaign.count({ where: { kind: 'OFFER' } }),
    ]);

    return ok({
      campaigns,
      stats: {
        total,
        active: activeCount,
        promos: promoCount,
        offers: offerCount,
      },
    });
  } catch (error) {
    return handleError(error, 'GET /api/dashboard/notifications');
  }
}

export async function POST(req: NextRequest) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();
  if (dbUser.role === 'CASHIER') return forbidden();

  try {
    await ensureNotificationCampaignTable();

    const body = campaignSchema.parse(await req.json());
    const campaign = await prisma.notificationCampaign.create({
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
        isActive: body.isActive ?? true,
        createdById: dbUser.id,
      },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
      },
    });

    const broadcastCount = await broadcastCampaignChange(campaign, 'CREATE');
    await audit(dbUser.id, 'CREATE', 'notification_campaign', campaign.id, {
      kind: campaign.kind,
      code: campaign.code,
      discountPercent: campaign.discountPercent,
      broadcastCount,
    });

    return created({ campaign, broadcastCount });
  } catch (error) {
    return handleError(error, 'POST /api/dashboard/notifications');
  }
}
