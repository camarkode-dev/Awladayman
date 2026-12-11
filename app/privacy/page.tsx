import { Eye, FileCheck2, LockKeyhole, Smartphone, UserRound } from 'lucide-react';
import { StoreInfoPage } from '@/components/common/StoreInfoPage';
import type { Metadata } from 'next';
import { publicMetadata } from '@/lib/seo';

export const metadata: Metadata = publicMetadata({
  title: 'Privacy Policy | سياسة الخصوصية',
  description: 'اطلع على سياسة الخصوصية الخاصة ببيانات العملاء وطريقة استخدامها في متجر أولاد أيمن للأدوات المنزلية.',
  path: '/privacy',
});

const sections = [
  {
    icon: UserRound,
    title: 'البيانات التي نستخدمها',
    body: 'قد نطلب الاسم والبريد الإلكتروني ورقم الهاتف وعنوان التوصيل، إلى جانب تفاصيل المنتجات والطلبات. وإذا اخترت التحويل الإلكتروني، قد ترفع صورة إيصال لمراجعة الدفع.',
  },
  {
    icon: Eye,
    title: 'كيف نستخدم بياناتك',
    body: 'نستخدم البيانات لاستلام الطلب وتجهيزه والتواصل بشأن الدفع والتوصيل وخدمة ما بعد البيع، ولحماية المتجر والعملاء من الطلبات غير الصحيحة أو إساءة الاستخدام.',
  },
  {
    icon: LockKeyhole,
    title: 'المشاركة والحماية',
    body: 'لا نبيع بياناتك الشخصية. قد نشارك الحد الضروري منها مع الجهات التي تساعد على تنفيذ الطلب، مثل خدمات الدفع أو التوصيل. ونتخذ إجراءات مناسبة لحماية البيانات التي نتعامل معها.',
  },
  {
    icon: Smartphone,
    title: 'التخزين على جهازك',
    body: 'قد يستخدم المتجر مساحة تخزين المتصفح الضرورية للاحتفاظ بسلة التسوق وبعض تفضيلات الاستخدام، كما تُستخدم ملفات الجلسة لإبقاء تسجيل الدخول فعالًا عند استخدام الحساب.',
  },
  {
    icon: FileCheck2,
    title: 'الاستفسار عن بياناتك',
    body: 'للاستفسار عن بيانات مرتبطة بطلبك أو طلب تصحيحها، تواصل معنا واذكر رقم الطلب إن توفر. قد نحتفظ ببعض معلومات المعاملات للمتابعة والسجلات التشغيلية.',
  },
];

export default function PrivacyPage() {
  return (
    <StoreInfoPage
      eyebrow="خصوصيتك تهمنا"
      title="Privacy Policy | سياسة الخصوصية"
      description="تشرح هذه الصفحة البيانات التي قد يقدمها العميل وكيف يستخدمها متجر أولاد أيمن لإتمام الطلبات وخدمة العملاء."
      icon={LockKeyhole}
    >
      {sections.map(({ icon: Icon, title, body }) => (
        <section key={title} className="flex gap-4 rounded-2xl border border-gray-100 p-4 dark:border-gray-800 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300"><Icon size={19} /></span>
          <div>
            <h2 className="font-black">{title}</h2>
            <p className="mt-2 text-sm leading-7 text-gray-600 dark:text-gray-300">{body}</p>
          </div>
        </section>
      ))}
    </StoreInfoPage>
  );
}
