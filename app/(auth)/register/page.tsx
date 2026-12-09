'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Logo } from '@/components/common/Logo';
import toast from 'react-hot-toast';
import { ArrowRight, CheckCircle, Eye, EyeOff, Home, Loader2, Mail, Phone, ShieldCheck, Store, User, UserPlus } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { GoogleMark } from '@/components/common/GoogleMark';

const PENDING_GOOGLE_SETUP = 'cashier_google_setup';

function PublicRegister() {
  const router = useRouter();
  const registerCustomer = useAuthStore((state) => state.registerCustomer);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState('');
  const continueWithGoogle = async () => {
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent('/')}` },
      });
      if (error) throw error;
    } catch (error: any) {
      setBusy(false);
      toast.error(error?.message || 'تعذر تسجيل الدخول باستخدام Google.');
    }
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await registerCustomer(form);
      if (result.confirmationRequired) {
        setConfirmationEmail(form.email.trim());
        toast.success('أرسلنا رابط تأكيد الحساب إلى بريدك الإلكتروني.');
      } else {
        toast.success('تم إنشاء الحساب وتسجيل الدخول.');
        router.replace('/');
      }
    } catch (error: any) {
      toast.error(error?.message || 'تعذر إنشاء الحساب.');
    } finally {
      setBusy(false);
    }
  };

  if (confirmationEmail) return (
    <div className="text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950"><CheckCircle size={28}/></div>
      <h1 className="text-xl font-black">أكد بريدك الإلكتروني</h1>
      <p className="mt-2 text-sm leading-7 text-gray-500">أرسلنا رابط تأكيد إلى <span dir="ltr" className="font-bold text-gray-700 dark:text-gray-200">{confirmationEmail}</span>. افتح الرابط من هذا الجهاز وسيتم تأكيد الحساب وإعادتك إلى المتجر مسجّلًا، من دون الحاجة إلى تسجيل الدخول مرة أخرى.</p>
      <Link href="/" className="btn-brand mt-5 flex w-full items-center justify-center py-3">العودة إلى المتجر</Link>
      <button type="button" onClick={() => setConfirmationEmail('')} className="mt-3 text-sm font-semibold text-gray-500 hover:text-brand-600">استخدام بريد إلكتروني آخر</button>
    </div>
  );

  return (
    <section>
      <h1 className="mb-2 text-center text-2xl font-black">إنشاء حساب جديد</h1>
      <p className="mb-6 text-center text-sm text-gray-500">أنشئ حسابًا لمتابعة طلباتك من المتجر.</p>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <input className="input" placeholder="الاسم الأول" value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} required />
          <input className="input" placeholder="اسم العائلة" value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} required />
        </div>
        <input className="input" type="email" placeholder="البريد الإلكتروني" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required dir="ltr" />
        <input className="input" type="password" placeholder="كلمة المرور (8 أحرف على الأقل)" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} minLength={8} required dir="ltr" />
        <button disabled={busy} className="btn-brand w-full py-3">
          {busy ? 'جارٍ إنشاء الحساب…' : 'إنشاء حساب'}
        </button>
        <button type="button" onClick={continueWithGoogle} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-gray-200 px-4 py-3 text-sm font-semibold dark:border-gray-700">
          <GoogleMark size={18} />
          المتابعة باستخدام Google
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-gray-500">
        لديك حساب بالفعل؟{' '}
        <Link href="/login" className="font-semibold text-brand-500">تسجيل الدخول</Link>
      </p>
    </section>
  );
}
function ContactAdminView() {
  return (
    <div className="text-center">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-950">
        <ShieldCheck size={32} className="text-brand-500" />
      </div>
      <h1 className="mb-2 text-2xl font-black text-gray-900 dark:text-white">التسجيل يحتاج موافقة المدير</h1>
      <p className="mb-8 text-sm leading-7 text-gray-500 dark:text-gray-400">
        النظام مُعد بالفعل. يمكن للمدير إنشاء حسابك أو ربط بريد Google الخاص بك ومنحك الصلاحية المناسبة.
      </p>
      <div className="mb-8 space-y-3 text-start">
        {[
          { icon: Phone, text: 'تواصل مع مدير النظام أو المسؤول المختص.' },
          { icon: UserPlus, text: 'سيتم إنشاء حسابك وتحديد صلاحياتك داخل لوحة التحكم.' },
          { icon: Mail, text: 'بعد إضافة الحساب يمكنك الدخول بالبريد أو Google.' },
        ].map(({ icon: Icon, text }) => (
          <div key={text} className="flex items-start gap-3 rounded-2xl bg-gray-50 px-4 py-3 dark:bg-gray-800">
            <div className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-brand-100 dark:bg-brand-900">
              <Icon size={14} className="text-brand-500" />
            </div>
            <p className="text-sm leading-6 text-gray-600 dark:text-gray-300">{text}</p>
          </div>
        ))}
      </div>
      <Link href="/login" className="btn-brand flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold">
        <ArrowRight size={18} className="rotate-180" />
        العودة إلى تسجيل الدخول
      </Link>
    </div>
  );
}

function SetupForm() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [done, setDone] = useState<{ message: string; confirmEmail?: boolean } | null>(null);
  const [form, setForm] = useState({
    storeName: '',
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
  });

  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const nextStep = () => {
    if (!form.storeName.trim()) {
      toast.error('اسم المتجر مطلوب');
      return;
    }
    setStep(2);
  };

  const finalizeGoogleSetup = async () => {
    const raw = localStorage.getItem(PENDING_GOOGLE_SETUP);
    if (!raw) return;

    setGoogleLoading(true);
    try {
      const pending = JSON.parse(raw);
      const res = await fetch('/api/setup/oauth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pending),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'تعذر إتمام التسجيل عبر Google');
      localStorage.removeItem(PENDING_GOOGLE_SETUP);
      toast.success('تم إعداد النظام عبر Google');
      router.replace('/dashboard');
    } catch (error: any) {
      toast.error(error?.message || 'تعذر إتمام التسجيل عبر Google');
    } finally {
      setGoogleLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (new URLSearchParams(window.location.search).get('oauth') === 'google') {
      finalizeGoogleSetup();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const startGoogleSetup = async () => {
    if (!form.storeName.trim()) {
      toast.error('اكتب اسم المتجر أولا');
      return;
    }
    try {
      setGoogleLoading(true);
      localStorage.setItem(PENDING_GOOGLE_SETUP, JSON.stringify({ storeName: form.storeName.trim(), phone: form.phone.trim() || undefined }));
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent('/register?oauth=google')}`,
        },
      });
      if (error) throw error;
    } catch (error: any) {
      localStorage.removeItem(PENDING_GOOGLE_SETUP);
      setGoogleLoading(false);
      toast.error(error?.message || 'تعذر التسجيل عبر Google');
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.firstName || !form.lastName) {
      toast.error('الاسم الكامل مطلوب');
      return;
    }
    if (!form.email) {
      toast.error('البريد الإلكتروني مطلوب');
      return;
    }
    if (form.password.length < 8) {
      toast.error('كلمة المرور 8 أحرف على الأقل');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'فشل الإعداد');
      setDone({ message: json.data.message, confirmEmail: json.data.emailConfirmationRequired });
    } catch (error: any) {
      toast.error(error?.message || 'حدث خطأ');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-green-50 dark:bg-green-950">
          <CheckCircle size={32} className="text-green-500" />
        </div>
        <h2 className="mb-2 text-xl font-black text-gray-900 dark:text-white">تم إعداد النظام</h2>
        <p className="mb-6 text-sm leading-7 text-gray-500">{done.message}</p>
        <button onClick={() => router.replace('/login')} className="btn-brand flex w-full items-center justify-center gap-2 py-3">
          <ArrowRight size={18} className="rotate-180" />
          تسجيل الدخول
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-950">
        <Store size={32} className="text-brand-500" />
      </div>
      <h1 className="mb-1 text-center text-2xl font-black text-gray-900 dark:text-white">إعداد النظام</h1>
      <p className="mb-6 text-center text-sm text-gray-500">
        {step === 1 ? 'ابدأ باسم المتجر ثم اختر طريقة إنشاء حساب المالك' : 'أكمل بيانات حساب المالك'}
      </p>

      <div className="mb-6 flex items-center justify-center gap-3">
        {[
          { n: 1, label: 'المتجر', icon: Store },
          { n: 2, label: 'المالك', icon: User },
        ].map(({ n, label, icon: Icon }, index) => (
          <div key={n} className="flex items-center gap-2">
            <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all ${step >= n ? 'bg-brand-500 text-white' : 'bg-gray-100 text-gray-400 dark:bg-gray-800'}`}>
              <Icon size={14} />
            </div>
            <span className={`text-xs font-medium ${step === n ? 'text-brand-500' : 'text-gray-400'}`}>{label}</span>
            {index === 0 && <div className="h-px w-8 bg-gray-200 dark:bg-gray-700" />}
          </div>
        ))}
      </div>

      <form onSubmit={step === 1 ? (event) => { event.preventDefault(); nextStep(); } : submit} className="space-y-4">
        {step === 1 && (
          <>
            <div>
              <label className="label">اسم المتجر *</label>
              <input className="input" placeholder="أولاد أيمن للأدوات المنزلية" value={form.storeName} onChange={(event) => set('storeName', event.target.value)} autoFocus required maxLength={120} />
            </div>
            <div>
              <label className="label">رقم الهاتف</label>
              <input className="input" type="tel" placeholder="+201001234567" value={form.phone} onChange={(event) => set('phone', event.target.value)} autoComplete="tel" dir="ltr" />
            </div>
            <button
              type="button"
              onClick={startGoogleSetup}
              disabled={googleLoading || loading}
              className="flex w-full items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-black text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              <GoogleMark size={21} />
              {googleLoading ? 'جارٍ التحويل إلى Google...' : 'إنشاء المالك عبر Google'}
            </button>
            <div className="flex items-center gap-3 text-xs text-gray-400">
              <span className="h-px flex-1 bg-gray-200 dark:bg-gray-800" />
              أو أكمل بالبريد
              <span className="h-px flex-1 bg-gray-200 dark:bg-gray-800" />
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">الاسم الأول *</label>
                <input className="input" placeholder="أيمن" value={form.firstName} onChange={(event) => set('firstName', event.target.value)} autoComplete="given-name" required maxLength={80} />
              </div>
              <div>
                <label className="label">الاسم الأخير *</label>
                <input className="input" placeholder="محمد" value={form.lastName} onChange={(event) => set('lastName', event.target.value)} autoComplete="family-name" required maxLength={80} />
              </div>
            </div>
            <div>
              <label className="label">البريد الإلكتروني *</label>
              <input className="input" type="email" placeholder="admin@store.com" value={form.email} onChange={(event) => set('email', event.target.value)} autoComplete="email" autoCapitalize="none" required dir="ltr" />
            </div>
            <div>
              <label className="label">كلمة المرور *</label>
              <div className="relative">
                <input className="input pe-12" type={showPassword ? 'text' : 'password'} placeholder="8 أحرف على الأقل" value={form.password} onChange={(event) => set('password', event.target.value)} autoComplete="new-password" minLength={8} required dir="ltr" />
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} aria-pressed={showPassword} className="absolute inset-y-0 end-3 flex items-center text-gray-400 hover:text-gray-600">
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
          </>
        )}

        <div className="flex gap-3 pt-1">
          {step === 2 && (
            <button type="button" onClick={() => setStep(1)} className="flex-1 rounded-xl border border-gray-200 py-3 font-semibold text-gray-700 transition-all hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800">
              السابق
            </button>
          )}
          <button type="submit" disabled={loading || googleLoading} className="btn-brand flex flex-1 items-center justify-center gap-2 py-3 disabled:opacity-60">
            {loading ? <Loader2 size={18} className="animate-spin" /> : step === 1 ? <><span>التالي</span><ArrowRight size={18} /></> : <span>إنشاء النظام</span>}
          </button>
        </div>
      </form>

      <div className="mt-5 text-center text-sm text-gray-500">
        لديك حساب؟ <Link href="/login" className="font-semibold text-brand-500 hover:text-brand-600">تسجيل الدخول</Link>
      </div>
    </>
  );
}

export default function RegisterPage() {
  const [status, setStatus] = useState<'loading' | 'setup' | 'contact'>('loading');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authError = params.get('error');
    if (authError === 'google') toast.error('تعذر إكمال الدخول عبر Google. حاول مرة أخرى.');
    if (authError === 'confirmation') toast.error('تعذر تأكيد البريد. افتح أحدث رابط تأكيد وصلك أو أنشئ الحساب مجددًا.');
    if (authError) {
      params.delete('error');
      const query = params.toString();
      window.history.replaceState({}, '', window.location.pathname + (query ? `?${query}` : ''));
    }
    fetch('/api/setup/status')
      .then((res) => res.json())
      .then((data) => setStatus(data?.data?.needsSetup ? 'setup' : 'contact'))
      .catch(() => setStatus('contact'));
  }, []);

  return (
    <main className="min-h-dvh overflow-y-auto bg-gray-50 p-4 text-gray-900 dark:bg-gray-950 dark:text-white" dir="rtl">
      <div className="mx-auto flex min-h-[calc(100dvh-2rem)] max-w-5xl items-start justify-center py-3 lg:items-center">
        <div className="w-full max-w-md rounded-[24px] border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-800 dark:bg-gray-900 sm:p-8">
          <div className="mb-6 flex items-center justify-between gap-3">
            <Logo size="md" variant="horizontal" />
            <Link href="/" className="rounded-xl border border-gray-200 p-2 text-gray-500 dark:border-gray-800">
              <Home size={18} />
            </Link>
          </div>

          {status === 'loading' && (
            <div className="flex justify-center py-12">
              <Loader2 size={32} className="animate-spin text-brand-500" />
            </div>
          )}
          {status === 'setup' && <SetupForm />}
          {status === 'contact' && <PublicRegister />}
        </div>
      </div>
    </main>
  );
}
