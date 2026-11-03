import { Facebook, Instagram, Music2, Send } from 'lucide-react';

const socialLinks = [
  { name: 'Facebook', href: 'https://www.facebook.com/profile.php?id=100083240235304', icon: Facebook, color: 'hover:bg-[#1877F2]/10 hover:text-[#1877F2]' },
  { name: 'Telegram', href: 'https://t.me/s/AyladAymanCenter', icon: Send, color: 'hover:bg-[#229ED9]/10 hover:text-[#229ED9]' },
  { name: 'Instagram', href: 'https://www.instagram.com/awlad_ayman', icon: Instagram, color: 'hover:bg-[#E4405F]/10 hover:text-[#E4405F]' },
  { name: 'TikTok', href: 'https://www.tiktok.com/@aoulad_ayman', icon: Music2, color: 'hover:bg-gray-900/10 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-white' },
];

type StoreSocialLinksProps = { compact?: boolean };

export function StoreSocialLinks({ compact = false }: StoreSocialLinksProps) {
  return (
    <nav aria-label="حساباتنا على مواقع التواصل" className="flex items-center gap-2">
      {socialLinks.map(({ name, href, icon: Icon, color }) => (
        <a
          key={name}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={name}
          title={name}
          className={`inline-flex ${compact ? 'h-9 w-9' : 'h-11 w-11'} items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 transition-colors dark:border-gray-700 dark:bg-gray-900 ${color}`}
        >
          <Icon size={compact ? 17 : 19} strokeWidth={2} aria-hidden="true" />
        </a>
      ))}
    </nav>
  );
}
