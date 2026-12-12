import type { Metadata } from 'next';
import { publicMetadata } from '@/lib/seo';
import { ShopProfile } from '@/components/shop/shop-profile';

export const metadata: Metadata = publicMetadata({
  title: 'الملف الشخصي',
  description: 'إدارة حسابك ومتابعة طلباتك في متجر أولاد أيمن للأدوات المنزلية.',
  path: '/profile',
  noIndex: true,
});

export default function ProfilePage() {
  return <ShopProfile />;
}
