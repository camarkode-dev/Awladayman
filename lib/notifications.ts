import { Prisma, NotificationType } from '@prisma/client';
import { prisma } from './prisma';

export type NotificationPayload = {
  type: NotificationType;
  title: string;
  titleAr?: string;
  message: string;
  messageAr?: string;
  data?: Prisma.InputJsonValue;
};

async function createNotificationRows(userIds: string[] | null, payload: NotificationPayload) {
  const rows = (userIds && userIds.length > 0 ? userIds : []).map((userId) => {
    const row: Prisma.NotificationCreateManyInput = {
      userId,
      type: payload.type,
      title: payload.title,
      message: payload.message,
    };

    if (payload.titleAr !== undefined) row.titleAr = payload.titleAr;
    if (payload.messageAr !== undefined) row.messageAr = payload.messageAr;
    if (payload.data !== undefined) row.data = payload.data;

    return row;
  });

  if (rows.length === 0) return 0;

  const result = await prisma.notification.createMany({ data: rows });
  return result.count;
}

export async function notifyUser(userId: string, payload: NotificationPayload) {
  return createNotificationRows([userId], payload);
}

export async function notifyAllActiveUsers(
  payload: NotificationPayload,
  options?: { excludeUserIds?: string[] },
) {
  const excludeUserIds = new Set(options?.excludeUserIds || []);
  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      ...(excludeUserIds.size > 0 ? { id: { notIn: Array.from(excludeUserIds) } } : {}),
    },
    select: { id: true },
  });

  return createNotificationRows(
    users.map((user) => user.id),
    payload,
  );
}
