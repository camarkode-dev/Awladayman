import type { Metadata } from 'next';

export const DEFAULT_SITE_URL = 'https://awlad-ayman.vercel.app';

export function getSiteUrl() {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/?$/, '') ||
    DEFAULT_SITE_URL;

  try {
    return new URL(configured).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function absoluteUrl(path = '/') {
  return new URL(path, `${getSiteUrl()}/`).toString();
}

export function publicMetadata(options: {
  title: string;
  description: string;
  path?: string;
  image?: string;
  noIndex?: boolean;
  type?: 'website' | 'article';
}): Metadata {
  const canonical = absoluteUrl(options.path || '/');
  const image = options.image ? absoluteUrl(options.image) : absoluteUrl('/icon-512.png');

  return {
    title: options.title,
    description: options.description,
    alternates: { canonical },
    ...(options.noIndex
      ? { robots: { index: false, follow: false, nocache: true } }
      : { robots: { index: true, follow: true } }),
    openGraph: {
      type: options.type || 'website',
      locale: 'ar_EG',
      url: canonical,
      siteName: 'أولاد أيمن للأدوات المنزلية',
      title: options.title,
      description: options.description,
      images: [{ url: image, width: 512, height: 512, alt: options.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: options.title,
      description: options.description,
      images: [image],
    },
  };
}
