import { NotificationCampaign, NotificationCampaignKind } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { NotificationPayload, notifyAllActiveUsers } from './notifications';

export type CampaignBroadcastAction = 'CREATE' | 'UPDATE' | 'DELETE';

export type CampaignBroadcastContext = {
  action: CampaignBroadcastAction;
  actorName?: string | null;
};

export function buildCampaignNotificationData(
  campaign: Pick<
    NotificationCampaign,
    'id' | 'kind' | 'code' | 'discountPercent' | 'targetUrl' | 'startsAt' | 'expiresAt' | 'isActive'
  >,
  action: CampaignBroadcastAction,
) {
  return {
    entity: 'notification_campaign',
    entityId: campaign.id,
    action,
    kind: campaign.kind,
    code: campaign.code || null,
    discountPercent: campaign.discountPercent ?? null,
    targetUrl: campaign.targetUrl || null,
    startsAt: campaign.startsAt?.toISOString() ?? null,
    expiresAt: campaign.expiresAt?.toISOString() ?? null,
    isActive: campaign.isActive,
  } satisfies Prisma.InputJsonValue;
}

export function buildCampaignNotificationPayload(
  campaign: Pick<
    NotificationCampaign,
    'id' | 'kind' | 'title' | 'titleAr' | 'message' | 'messageAr' | 'code' | 'discountPercent' | 'targetUrl' | 'startsAt' | 'expiresAt' | 'isActive'
  >,
  action: CampaignBroadcastAction,
): NotificationPayload {
  const arabicTitle = campaign.titleAr || campaign.title;
  const baseMessageAr =
    campaign.messageAr ||
    campaign.message ||
    (campaign.kind === 'PROMO_CODE' ? 'تم نشر كود خصم جديد في المتجر.' : 'تم نشر عرض جديد في المتجر.');

  const actionLabelAr: Record<CampaignBroadcastAction, string> = {
    CREATE: 'تمت الإضافة',
    UPDATE: 'تم التحديث',
    DELETE: 'تم الحذف',
  };

  const codePart = campaign.code ? ` • ${campaign.code}` : '';
  const percentPart = campaign.discountPercent != null ? ` • ${campaign.discountPercent}%` : '';
  const expiryPart = campaign.expiresAt ? ` • ${campaign.expiresAt.toLocaleDateString('ar-EG')}` : '';

  return {
    type: 'INFO',
    title: `${actionLabelAr[action]}: ${campaign.title}`,
    titleAr: `${actionLabelAr[action]}: ${arabicTitle}`,
    message: `${campaign.message}${codePart}${percentPart}${expiryPart}`,
    messageAr: `${baseMessageAr}${codePart}${percentPart}${expiryPart}`,
    data: buildCampaignNotificationData(campaign, action),
  };
}

export async function broadcastCampaignChange(
  campaign: Pick<
    NotificationCampaign,
    'id' | 'kind' | 'title' | 'titleAr' | 'message' | 'messageAr' | 'code' | 'discountPercent' | 'targetUrl' | 'startsAt' | 'expiresAt' | 'isActive'
  >,
  action: CampaignBroadcastAction,
  options?: { excludeUserIds?: string[] },
) {
  return notifyAllActiveUsers(buildCampaignNotificationPayload(campaign, action), options);
}

export function campaignKindLabel(kind: NotificationCampaignKind) {
  switch (kind) {
    case 'PROMO_CODE':
      return 'كود خصم';
    case 'OFFER':
      return 'عرض';
    default:
      return 'إعلان';
  }
}

