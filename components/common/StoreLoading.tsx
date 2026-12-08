import { Logo } from '@/components/common/Logo';

export function StoreLoading() {
  return <div role="status" aria-live="polite" aria-label="جارٍ تحميل المتجر" className="store-loading fixed inset-0 z-[120] flex min-h-dvh items-center justify-center overflow-hidden bg-[#171717] text-white">
    <div className="store-loading-glow pointer-events-none absolute inset-0" />
    <div className="relative flex flex-col items-center px-6 text-center">
      <div className="store-loading-mark flex h-36 w-36 items-center justify-center rounded-[2rem] border border-white/10 bg-white/[0.06] p-4 shadow-2xl sm:h-44 sm:w-44"><Logo size="xl" variant="icon" /></div>
      <p className="mt-6 text-xl font-black tracking-wide sm:text-2xl">أولاد أيمن</p><p className="mt-1 text-sm font-semibold text-orange-200/80">للأدوات المنزلية</p>
      <div className="mt-8 h-1 w-36 overflow-hidden rounded-full bg-white/15" aria-hidden="true"><span className="store-loading-bar block h-full w-1/2 rounded-full bg-orange-500" /></div>
    </div>
  </div>;
}
