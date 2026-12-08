import { ShopStorefront } from '@/components/shop/storefront';
import type { Metadata } from 'next';
import { publicMetadata } from '@/lib/seo';

export const metadata: Metadata = publicMetadata({
  title: 'أدوات منزلية ومستلزمات المطبخ | أولاد أيمن',
  description: 'تسوق أدوات مطبخ وأدوات تنظيف وتنظيم المنزل ومنتجات يومية بسلة سهلة وطلب إلكتروني من متجر أولاد أيمن.',
  path: '/',
});

export default function HomePage() {
  return <ShopStorefront />;
}
