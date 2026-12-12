import type { Metadata, Viewport } from 'next';
import { Cairo, Tajawal } from 'next/font/google';
import { ThemeProvider } from 'next-themes';
import { Toaster } from 'react-hot-toast';
import { ServiceWorkerRegistrar } from '@/components/common/ServiceWorkerRegistrar';
import { InstallPrompt } from '@/components/common/InstallPrompt';
import { ShoppingAssistant } from '@/components/shop/ShoppingAssistant';
import { ShopMobileNavigation } from '@/components/shop/ShopMobileNavigation';
import { absoluteUrl, getSiteUrl } from '@/lib/seo';
import './globals.css';

const cairo = Cairo({ subsets: ['arabic', 'latin'], variable: '--font-cairo', weight: ['300', '400', '500', '600', '700', '800', '900'], display: 'swap' });
const tajawal = Tajawal({ subsets: ['arabic', 'latin'], variable: '--font-tajawal', weight: ['300', '400', '500', '700', '800', '900'], display: 'swap' });
export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: { default: 'أولاد أيمن للأدوات المنزلية', template: '%s | أولاد أيمن للأدوات المنزلية' },
  description: 'متجر أدوات منزلية ومستلزمات للمطبخ والبيت.',
  applicationName: 'أولاد أيمن',
  keywords: ['أدوات منزلية', 'مستلزمات المطبخ', 'مستلزمات المنزل', 'أدوات تنظيف', 'أدوات تنظيم'],
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'ar_EG',
    url: '/',
    siteName: 'أولاد أيمن للأدوات المنزلية',
    title: 'أولاد أيمن',
    description: 'متجر أدوات منزلية ومستلزمات للمطبخ والبيت.',
    images: [{ url: '/icon-512.png', width: 512, height: 512, alt: 'شعار أولاد أيمن للأدوات المنزلية' }],
  },
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
      { url: '/icon-512.png', type: 'image/png', sizes: '512x512' },
    ],
    apple: [{ url: '/apple-icon.png', type: 'image/png', sizes: '180x180' }],
    shortcut: ['/favicon.ico'],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'أولاد أيمن',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#1d2026' },
    { media: '(prefers-color-scheme: dark)', color: '#1d2026' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'OnlineStore',
    name: 'أولاد أيمن للأدوات المنزلية',
    url: absoluteUrl('/'),
    logo: absoluteUrl('/icon-512.png'),
    image: absoluteUrl('/icon-512.png'),
    sameAs: [],
  };
  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'أولاد أيمن للأدوات المنزلية',
    url: absoluteUrl('/'),
    inLanguage: 'ar-EG',
  };

  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${cairo.variable} ${tajawal.variable}`}
    >
      <head>
        <meta name="google-site-verification" content="gnptN2kUVtY4NnzDos-bDV9ZrZeYhi7oO4rmum7QRLo" />
        <link rel="describedby" href="/llms.txt" />
        <link rel="ard" href="/.well-known/ard.json" type="application/json" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="أولاد أيمن" />
        <meta name="application-name" content="أولاد أيمن" />
        <meta name="msapplication-TileColor" content="#1d2026" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-icon.png" />
      </head>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([organizationSchema, websiteSchema]).replace(/</g, '\\u003c') }} />
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          <ServiceWorkerRegistrar />
          <InstallPrompt />
          <ShopMobileNavigation>{children}</ShopMobileNavigation>
          <ShoppingAssistant />
          <Toaster
            position="top-center"
            toastOptions={{
              duration: 3000,
              style: { fontFamily: 'Cairo, sans-serif', direction: 'rtl' },
              success: { iconTheme: { primary: '#f97316', secondary: '#fff' } },
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
