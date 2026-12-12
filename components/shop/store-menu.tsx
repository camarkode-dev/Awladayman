'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth.store';
import {
  Bell,
  ClipboardList,
  FileText,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useScrollLock } from '@/components/common/use-scroll-lock';
import { StoreSocialLinks } from '@/components/common/StoreSocialLinks';

type StoreMenuProps = {
  open: boolean;
  onClose: () => void;
  canAccessDashboard: boolean;
  onLogin: () => void;
};

const links = [
  { href: '/welcome', label: 'عن المتجر', icon: Home },
  { href: '/', label: 'المتجر', icon: Home },
  { href: '/orders', label: 'طلباتي', icon: ClipboardList },
  { href: '/notifications', label: 'الإشعارات', icon: Bell },
  { href: '/privacy', label: 'سياسة الخصوصية', icon: ShieldCheck },
  { href: '/terms', label: 'الشروط والأحكام', icon: FileText },
  { href: '/returns', label: 'الاستبدال والاسترجاع', icon: RefreshCw },
  { href: '/contact', label: 'تواصل معنا', icon: Phone },
];

export function StoreMenu({ open, onClose, canAccessDashboard, onLogin }: StoreMenuProps) {
  const router = useRouter();
  const { user, logout } = useAuthStore();

  useScrollLock({ enabled: open });

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('تم تسجيل الخروج');
      onClose();
      router.push('/');
    } catch {
      toast.error('تعذر تسجيل الخروج');
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm touch-pan-y" onClick={onClose}>
      <aside
        className="ms-auto flex h-full w-full max-w-sm flex-col border-s border-gray-200 bg-white shadow-2xl overscroll-contain touch-pan-y dark:border-gray-800 dark:bg-gray-900"
        dir="rtl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 p-5 dark:border-gray-800">
          <div>
            <h2 className="text-lg font-black text-gray-900 dark:text-white">قائمة المتجر</h2>
            <p className="text-xs text-gray-500">أولاد أيمن للأدوات المنزلية</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800">
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-2 overflow-y-auto p-4 overscroll-contain">
          {canAccessDashboard && (
            <button
              type="button"
              onClick={() => {
                onClose();
                window.location.assign('/dashboard');
              }}
              className="btn-brand mb-3 flex w-full items-center justify-center gap-2 py-3"
            >
              <LayoutDashboard size={17} />
              لوحة التحكم
            </button>
          )}

          {user ? (
            <Link
              href="/profile"
              onClick={onClose}
              className="mb-3 flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 p-4 transition-colors hover:bg-brand-50 dark:border-brand-900 dark:bg-brand-950/50 dark:hover:bg-brand-950"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-600 text-white"><UserRound size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-brand-700 dark:text-brand-300">الملف الشخصي</span>
                <span className="mt-0.5 block truncate text-sm font-black text-gray-900 dark:text-white">{[user.firstName, user.lastName].filter(Boolean).join(' ') || user.email}</span>
              </span>
            </Link>
          ) : null}

          {links.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className="flex items-center gap-3 rounded-2xl border border-gray-100 px-4 py-3 text-sm font-bold text-gray-700 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-600 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-brand-950"
              >
                <Icon size={17} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-gray-100 p-4 dark:border-gray-800">
          <div className="mb-4 flex justify-center">
            <StoreSocialLinks compact />
          </div>
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-black text-red-600 hover:bg-red-100 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
            >
              <LogOut size={17} />
              تسجيل الخروج
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogin();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-black text-brand-600 hover:bg-brand-100 dark:border-brand-900 dark:bg-brand-950 dark:text-brand-300"
            >
              <LogIn size={17} />
              تسجيل الدخول
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
