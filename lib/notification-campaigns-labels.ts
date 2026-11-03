import type { NotificationCampaignKind } from '@prisma/client';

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
