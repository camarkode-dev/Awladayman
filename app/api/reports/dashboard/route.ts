export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { type ShopOrderStatus } from '@prisma/client';
import { getAuthUser, ok, unauthorized } from '@/lib/api-utils';

export async function GET(req: NextRequest) {
  const { dbUser } = await getAuthUser();
  if (!dbUser) return unauthorized();

  const branchId = req.nextUrl.searchParams.get('branchId') || dbUser.branchId || undefined;

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const yearStart = new Date(now.getFullYear(), 0, 1);

  const baseWhere = (from: Date) => ({
    status: 'COMPLETED' as const,
    createdAt: { gte: from },
    ...(branchId ? { branchId } : {}),
  });

  const shopWhere = (from: Date, status?: ShopOrderStatus) => ({
    createdAt: { gte: from },
    ...(branchId ? { branchId } : {}),
    ...(status ? { status } : {}),
  });

  const [
    todaySales,
    monthSales,
    yearSales,
    shopToday,
    shopMonth,
    shopYear,
    totalProducts,
    totalCustomers,
    lowStockCount,
    todayShopPending,
    todayShopReviewed,
    todayShopApproved,
    monthShopPending,
    monthShopReviewed,
    monthShopApproved,
    yearShopPending,
    yearShopReviewed,
    yearShopApproved,
  ] = await Promise.all([
      prisma.sale.aggregate({ _sum: { total: true, profit: true }, _count: true, where: baseWhere(todayStart) }),
      prisma.sale.aggregate({ _sum: { total: true, profit: true }, _count: true, where: baseWhere(monthStart) }),
      prisma.sale.aggregate({ _sum: { total: true, profit: true }, _count: true, where: baseWhere(yearStart) }),
      // also include shop orders aggregates for the same periods
      // NOTE: shop orders use `totalAmount` and `status` (APPROVED) to indicate completed orders
      prisma.shopOrder.aggregate({ _sum: { totalAmount: true }, _count: true, where: { status: 'APPROVED', createdAt: { gte: todayStart }, ...(branchId ? { branchId } : {}) } }),
      prisma.shopOrder.aggregate({ _sum: { totalAmount: true }, _count: true, where: { status: 'APPROVED', createdAt: { gte: monthStart }, ...(branchId ? { branchId } : {}) } }),
      prisma.shopOrder.aggregate({ _sum: { totalAmount: true }, _count: true, where: { status: 'APPROVED', createdAt: { gte: yearStart }, ...(branchId ? { branchId } : {}) } }),
      prisma.product.count({ where: { isActive: true } }),
      prisma.customer.count(),
      prisma.inventory.count({
        where: {
          ...(branchId ? { branchId } : {}),
          quantity: { lte: 5 },
          product: { isActive: true },
        },
      }),
      prisma.shopOrder.count({ where: shopWhere(todayStart, 'PENDING_PAYMENT_REVIEW') }),
      prisma.shopOrder.count({ where: shopWhere(todayStart, 'PAYMENT_REVIEWED') }),
      prisma.shopOrder.aggregate({ _sum: { totalAmount: true }, _count: true, where: shopWhere(todayStart, 'APPROVED') }),
      prisma.shopOrder.count({ where: shopWhere(monthStart, 'PENDING_PAYMENT_REVIEW') }),
      prisma.shopOrder.count({ where: shopWhere(monthStart, 'PAYMENT_REVIEWED') }),
      prisma.shopOrder.aggregate({ _sum: { totalAmount: true }, _count: true, where: shopWhere(monthStart, 'APPROVED') }),
      prisma.shopOrder.count({ where: shopWhere(yearStart, 'PENDING_PAYMENT_REVIEW') }),
      prisma.shopOrder.count({ where: shopWhere(yearStart, 'PAYMENT_REVIEWED') }),
      prisma.shopOrder.aggregate({ _sum: { totalAmount: true }, _count: true, where: shopWhere(yearStart, 'APPROVED') }),
    ]);

  // Daily chart for last 30 days (include shop orders)
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const recentSales = await prisma.sale.findMany({
    where: {
      status: 'COMPLETED',
      createdAt: { gte: thirtyDaysAgo },
      ...(branchId ? { branchId } : {}),
    },
    select: { createdAt: true, total: true, profit: true },
    orderBy: { createdAt: 'asc' },
  });
  const recentShopOrders = await prisma.shopOrder.findMany({
    where: {
      createdAt: { gte: thirtyDaysAgo },
      ...(branchId ? { branchId } : {}),
    },
    select: { createdAt: true, totalAmount: true, status: true, orderNumber: true, customerName: true },
    orderBy: { createdAt: 'asc' },
  });

  // Group by date
  const dailyMap = new Map<string, { date: string; revenue: number; profit: number; count: number }>();
  for (const sale of recentSales) {
    const key = sale.createdAt.toISOString().split('T')[0];
    const existing = dailyMap.get(key) || { date: key, revenue: 0, profit: 0, count: 0 };
    existing.revenue += sale.total;
    existing.profit += sale.profit;
    existing.count += 1;
    dailyMap.set(key, existing);
  }
  // include shop orders into daily chart (profit unknown => 0)
  for (const so of recentShopOrders) {
    const key = so.createdAt.toISOString().split('T')[0];
    const existing = dailyMap.get(key) || { date: key, revenue: 0, profit: 0, count: 0 };
    if (so.status === 'APPROVED') {
      existing.revenue += (so.totalAmount || 0);
    }
    existing.count += 1;
    dailyMap.set(key, existing);
  }
  const dailyChart = Array.from(dailyMap.values());

  // Recent sales
  const recentSalesList = await prisma.sale.findMany({
    where: { ...(branchId ? { branchId } : {}) },
    include: {
      user: { select: { firstName: true, lastName: true } },
      customer: { select: { name: true, nameAr: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });
  // also fetch recent shop orders and merge into recent list for dashboard
  const recentShopOrdersList = await prisma.shopOrder.findMany({
    where: { ...(branchId ? { branchId } : {}) },
    include: { customer: { select: { name: true, nameAr: true } } },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });
  // normalize shapes and merge
  const normalizedShopOrders = recentShopOrdersList.map((so) => ({
    id: so.id,
    createdAt: so.createdAt,
    total: so.totalAmount,
    profit: 0,
    type: 'shop_order',
    customer: { name: so.customer?.name, nameAr: so.customer?.nameAr },
    orderNumber: so.orderNumber,
  }));
  const normalizedSales = recentSalesList.map((s) => ({ ...s, type: 'sale' }));
  const combinedRecent = [...normalizedSales, ...normalizedShopOrders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 10);

  return ok({
    today: {
      revenue: (todaySales._sum.total || 0) + (shopToday?._sum?.totalAmount || 0),
      profit: (todaySales._sum.profit || 0),
      count: (todaySales._count || 0) + (shopToday?._count || 0),
    },
    month: {
      revenue: (monthSales._sum.total || 0) + (shopMonth?._sum?.totalAmount || 0),
      profit: (monthSales._sum.profit || 0),
      count: (monthSales._count || 0) + (shopMonth?._count || 0),
    },
    year: {
      revenue: (yearSales._sum.total || 0) + (shopYear?._sum?.totalAmount || 0),
      profit: (yearSales._sum.profit || 0),
      count: (yearSales._count || 0) + (shopYear?._count || 0),
    },
    totalProducts,
    totalCustomers,
    lowStockCount,
    shopOrders: {
      today: {
        pending: todayShopPending,
        reviewed: todayShopReviewed,
        approved: todayShopApproved?._count || 0,
        revenue: todayShopApproved?._sum?.totalAmount || 0,
      },
      month: {
        pending: monthShopPending,
        reviewed: monthShopReviewed,
        approved: monthShopApproved?._count || 0,
        revenue: monthShopApproved?._sum?.totalAmount || 0,
      },
      year: {
        pending: yearShopPending,
        reviewed: yearShopReviewed,
        approved: yearShopApproved?._count || 0,
        revenue: yearShopApproved?._sum?.totalAmount || 0,
      },
    },
    dailyChart,
    recentSales: combinedRecent,
  });
}
