import { MyOrders } from '@/components/shop/my-orders';
import type { Metadata } from 'next';
import { publicMetadata } from '@/lib/seo';

export const metadata: Metadata = publicMetadata({
  title: 'طلباتي',
  description: 'صفحة خاصة لمتابعة طلبات العميل.',
  path: '/orders',
  noIndex: true,
});

export default function OrdersPage() {
  return <MyOrders />;
}
