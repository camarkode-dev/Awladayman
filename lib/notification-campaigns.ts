import { NotificationCampaign, NotificationCampaignKind, Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { NotificationPayload, notifyAllActiveUsers } from './notifications';

export type CampaignBroadcastAction = 'CREATE' | 'UPDATE' | 'DELETE';

export function buildCampaignNotificationData(
  campaign: Pick<NotificationCampaign, 'id' | 'kind' | 'code' | 'discountPercent' | 'targetUrl' | 'startsAt' | 'expiresAt' | 'isActive'>,
  action: CampaignBroadcastAction,
) {
  return {
    entity: 'notification_campaign', entityId: campaign.id, action, kind: campaign.kind,
    code: campaign.code || null, discountPercent: campaign.discountPercent ?? null,
    targetUrl: campaign.targetUrl || null, startsAt: campaign.startsAt?.toISOString() ?? null,
    expiresAt: campaign.expiresAt?.toISOString() ?? null, isActive: campaign.isActive,
  } satisfies Prisma.InputJsonValue;
}

export function buildCampaignNotificationPayload(
  campaign: Pick<NotificationCampaign, 'id' | 'kind' | 'title' | 'titleAr' | 'message' | 'messageAr' | 'code' | 'discountPercent' | 'targetUrl' | 'startsAt' | 'expiresAt' | 'isActive'>,
  action: CampaignBroadcastAction,
): NotificationPayload {
  const fallbackAr = campaign.kind === 'PROMO_CODE' ? 'تم نشر كود خصم جديد في المتجر.' : campaign.kind === 'OFFER' ? 'أُضيف عرض جديد إلى المتجر.' : 'لديك إعلان جديد من المتجر.';
  const details = [campaign.code, campaign.discountPercent != null ? `${campaign.discountPercent}%` : null]
    .filter(Boolean).join(' · ');
  const detailsSuffix = details ? ` · ${details}` : '';
  const englishExpiry = campaign.expiresAt ? ` · Expires ${campaign.expiresAt.toLocaleDateString('en-US')}` : '';
  const arabicExpiry = campaign.expiresAt ? ` · ينتهي ${campaign.expiresAt.toLocaleDateString('ar-EG')}` : '';
  const data = buildCampaignNotificationData(campaign, action);

  return {
    type: 'INFO',
    title: campaign.title,
    titleAr: campaign.titleAr || campaign.title,
    message: `${campaign.message}${detailsSuffix}${englishExpiry}`,
    messageAr: `${campaign.messageAr || fallbackAr}${detailsSuffix}${arabicExpiry}`,
    data,
  };
}

export async function broadcastCampaignChange(
  campaign: Pick<NotificationCampaign, 'id' | 'kind' | 'title' | 'titleAr' | 'message' | 'messageAr' | 'code' | 'discountPercent' | 'targetUrl' | 'startsAt' | 'expiresAt' | 'isActive'>,
  action: CampaignBroadcastAction,
  options?: { excludeUserIds?: string[] },
) {
  const where = { data: { path: ['entityId'], equals: campaign.id } };

  // A deleted or paused campaign must disappear from customer inboxes; do not
  // create a confusing notification announcing that an announcement was deleted.
  if (action === 'DELETE' || (action === 'UPDATE' && !campaign.isActive)) {
    return (await prisma.notification.deleteMany({ where })).count;
  }

  if (!campaign.isActive) return 0;

  const payload = buildCampaignNotificationPayload(campaign, action);
  if (action === 'CREATE') return notifyAllActiveUsers(payload, options);

  const updated = await prisma.notification.updateMany({
    where,
    data: { type: payload.type, title: payload.title, titleAr: payload.titleAr, message: payload.message, messageAr: payload.messageAr, data: payload.data },
  });
  return updated.count || notifyAllActiveUsers(payload, options);
}

export function campaignKindLabel(kind: NotificationCampaignKind) {
  switch (kind) {
    case 'PROMO_CODE': return 'كود خصم';
    case 'OFFER': return 'عرض';
    default: return 'إعلان';
  }
}
