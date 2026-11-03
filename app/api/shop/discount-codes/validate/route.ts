export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { NotificationCampaignKind } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { handleError, ok, err } from '@/lib/api-utils';
import { validateShopDiscountCode } from '@/lib/shop-discount-codes';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const code = String(body?.code || '').trim();

    if (!code) {
      return err('يرجى إدخال كود الخصم', 400);
    }

    const normalized = code.toUpperCase();
    const campaign = await prisma.notificationCampaign.findFirst({
      where: {
        kind: NotificationCampaignKind.PROMO_CODE,
        code: { equals: normalized, mode: 'insensitive' },
      },
    });

    const result = campaign
      ? {
          status:
            campaign.isActive && (!campaign.startsAt || campaign.startsAt <= new Date()) && (!campaign.expiresAt || campaign.expiresAt >= new Date())
              ? 'VALID'
              : 'EXPIRED',
          code: campaign.code || normalized,
          label: campaign.titleAr || campaign.title,
          description: campaign.messageAr || campaign.message,
          discountPercent: campaign.discountPercent || undefined,
          expiresAt: campaign.expiresAt?.toISOString(),
          message:
            campaign.isActive && (!campaign.startsAt || campaign.startsAt <= new Date()) && (!campaign.expiresAt || campaign.expiresAt >= new Date())
              ? 'كود الخصم فعال'
              : 'كود الخصم منتهي الصلاحية',
        }
      : validateShopDiscountCode(code);
    return ok({ result });
  } catch (error) {
    return handleError(error, 'POST /api/shop/discount-codes/validate');
  }
}
