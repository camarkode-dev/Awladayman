'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Bot, Check, Loader2, MessageSquareText, PackageSearch, Save, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSettingsStore } from '@/stores/settings.store';

type Faq = { id: string; question: string; answer: string; questionAr?: string | null; answerAr?: string | null; keywords: string[]; category: string; isActive: boolean };
type DashboardData = { settings: { enabled: boolean; externalAiEnabled: boolean; welcomeMessage: string; welcomeMessageAr: string }; faqs: Faq[]; conversations: Array<{ id: string; sessionId: string; messages: any; updatedAt: string }>; unanswered: Array<{ question: string; count: number }>; popularProducts: Array<{ id: string; name?: string; nameAr?: string | null; count: number }> };
const emptyFaq = { question: '', answer: '', questionAr: '', answerAr: '', category: 'general', keywords: '', isActive: true };

export default function ShoppingAssistantAdminPage() {
  const language = useSettingsStore((state) => state.language);
  const ar = language === 'ar';
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [faqForm, setFaqForm] = useState(emptyFaq);
  const [editingId, setEditingId] = useState<string | null>(null);
  const t = (en: string, arabic: string) => ar ? arabic : en;

  const load = async () => {
    setLoading(true);
    try { const res = await fetch('/api/dashboard/shopping-assistant', { cache: 'no-store' }); const json = await res.json(); if (!res.ok) throw new Error(json?.error || 'Unable to load assistant settings'); setData(json.data); }
    catch (error: any) { toast.error(error?.message || 'Unable to load settings'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault(); if (!data) return; setSaving(true);
    try { const res = await fetch('/api/dashboard/shopping-assistant', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'settings', ...data.settings }) }); const json = await res.json(); if (!res.ok) throw new Error(json?.error || 'Could not save settings'); setData({ ...data, settings: json.data.settings }); toast.success(t('Settings saved', 'تم حفظ الإعدادات')); }
    catch (error: any) { toast.error(error?.message || 'Could not save settings'); } finally { setSaving(false); }
  };

  const saveFaq = async (event: FormEvent) => {
    event.preventDefault();
    if (!(faqForm.question || faqForm.questionAr) || !(faqForm.answer || faqForm.answerAr)) { toast.error(t('Provide a question and an answer in at least one language.', 'أدخل سؤالًا وإجابة بلغة واحدة على الأقل.')); return; }
    setSaving(true);
    try { const res = await fetch('/api/dashboard/shopping-assistant', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'saveFaq', id: editingId, ...faqForm, keywords: faqForm.keywords.split(',').map((item) => item.trim()).filter(Boolean) }) }); const json = await res.json(); if (!res.ok) throw new Error(json?.error || 'Could not save answer'); setFaqForm(emptyFaq); setEditingId(null); await load(); toast.success(t('Approved answer saved', 'تم حفظ الإجابة المعتمدة')); }
    catch (error: any) { toast.error(error?.message || 'Could not save answer'); } finally { setSaving(false); }
  };

  const editFaq = (faq: Faq) => { setEditingId(faq.id); setFaqForm({ question: faq.question, answer: faq.answer, questionAr: faq.questionAr || '', answerAr: faq.answerAr || '', category: faq.category, keywords: faq.keywords.join(', '), isActive: faq.isActive }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const deleteFaq = async (id: string) => { if (!confirm(t('Delete this answer?', 'هل تريد حذف هذه الإجابة؟'))) return; try { const res = await fetch('/api/dashboard/shopping-assistant', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'deleteFaq', id }) }); if (!res.ok) throw new Error(); await load(); } catch { toast.error(t('Could not delete answer', 'تعذر حذف الإجابة')); } };
  const reviewQuestion = async (question: string) => { try { await fetch('/api/dashboard/shopping-assistant', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reviewQuestion', question }) }); await load(); } catch { toast.error(t('Could not mark as reviewed', 'تعذر تحديث السؤال')); } };
  const updateSetting = (key: keyof DashboardData['settings'], value: string | boolean) => setData((current) => current ? { ...current, settings: { ...current.settings, [key]: value } } : current);

  if (loading) return <div className="flex min-h-64 items-center justify-center"><Loader2 className="animate-spin text-brand-500"/></div>;
  if (!data) return <div className="rounded-2xl bg-white p-6 text-gray-600 dark:bg-gray-900">{t('Unable to load assistant data.', 'تعذر تحميل بيانات المساعد.')}</div>;
  return <div className="mx-auto max-w-7xl space-y-6 pb-12">
    <header className="flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-600 dark:bg-brand-950"><Bot size={25}/></span><div><h1 className="text-2xl font-black text-gray-900 dark:text-white">{t('Shopping Assistant', 'مساعد التسوق الذكي')}</h1><p className="mt-1 text-sm text-gray-500">{t('Manage store answers, conversations and product recommendations.', 'إدارة الردود والمحادثات وترشيحات المنتجات.')}</p></div></header>

    <form onSubmit={saveSettings} className="space-y-4 rounded-3xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-black text-gray-900 dark:text-white">{t('Assistant settings', 'إعدادات المساعد')}</h2><p className="mt-1 text-sm text-gray-500">{t('Product prices and availability are always read live from the catalog.', 'تُقرأ الأسعار والتوافر مباشرة من كتالوج المتجر.')}</p></div><button type="button" onClick={() => updateSetting('enabled', !data.settings.enabled)} className={`flex items-center gap-2 rounded-xl px-4 py-2 font-bold ${data.settings.enabled ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-gray-100 text-gray-600 dark:bg-gray-800'}`}>{data.settings.enabled ? <ToggleRight size={20}/> : <ToggleLeft size={20}/>} {data.settings.enabled ? t('Enabled', 'مفعّل') : t('Paused', 'متوقف')}</button></div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-100 p-4 dark:border-gray-800"><div><h3 className="font-bold text-gray-900 dark:text-white">{t('Optional external AI (Gemini)', 'الذكاء الاصطناعي الخارجي الاختياري (Gemini)')}</h3><p className="mt-1 text-sm text-gray-500">{t('The internal catalog and FAQ engine always works. Gemini is used only when enabled and configured; errors fall back automatically.', 'يعمل محرك المنتجات والأسئلة الداخلية دائمًا. يُستخدم Gemini فقط عند تفعيله وإعداد مفتاحه، وعند تعطله يعود النظام تلقائيًا للمحرك الداخلي.')}</p></div><button type="button" role="switch" aria-checked={data.settings.externalAiEnabled} onClick={() => updateSetting('externalAiEnabled', !data.settings.externalAiEnabled)} className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 font-bold ${data.settings.externalAiEnabled ? 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300' : 'bg-gray-100 text-gray-600 dark:bg-gray-800'}`}>{data.settings.externalAiEnabled ? <ToggleRight size={20}/> : <ToggleLeft size={20}/>} {data.settings.externalAiEnabled ? t('Enabled', 'مفعّل') : t('Internal engine only', 'المحرك الداخلي فقط')}</button></div>
      <div className="grid gap-4 md:grid-cols-2"><label className="text-sm font-semibold text-gray-700 dark:text-gray-300">{t('Welcome message (English)', 'رسالة الترحيب (إنجليزي)')}<textarea rows={3} maxLength={500} value={data.settings.welcomeMessage} onChange={(e) => updateSetting('welcomeMessage', e.target.value)} className="input mt-2"/></label><label className="text-sm font-semibold text-gray-700 dark:text-gray-300">{t('Welcome message (Arabic)', 'رسالة الترحيب (عربي)')}<textarea rows={3} maxLength={500} value={data.settings.welcomeMessageAr} onChange={(e) => updateSetting('welcomeMessageAr', e.target.value)} className="input mt-2" dir="rtl"/></label></div>
      <button disabled={saving} className="btn-brand inline-flex items-center gap-2 px-5 py-2.5"><Save size={16}/>{t('Save settings', 'حفظ الإعدادات')}</button>
    </form>

    <form onSubmit={saveFaq} className="space-y-4 rounded-3xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-center gap-2"><MessageSquareText className="text-brand-500" size={20}/><h2 className="font-black text-gray-900 dark:text-white">{editingId ? t('Edit approved answer', 'تعديل إجابة معتمدة') : t('Add an approved answer', 'إضافة إجابة معتمدة')}</h2></div>
      <div className="grid gap-3 md:grid-cols-2"><input maxLength={300} className="input" placeholder={t('Question (English)', 'السؤال (إنجليزي)')} value={faqForm.question} onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}/><input maxLength={300} className="input" placeholder={t('Question (Arabic)', 'السؤال (عربي)')} value={faqForm.questionAr} onChange={(e) => setFaqForm({ ...faqForm, questionAr: e.target.value })} dir="rtl"/><textarea maxLength={3000} rows={3} className="input" placeholder={t('Approved answer (English)', 'الإجابة المعتمدة (إنجليزي)')} value={faqForm.answer} onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}/><textarea maxLength={3000} rows={3} className="input" placeholder={t('Approved answer (Arabic)', 'الإجابة المعتمدة (عربي)')} value={faqForm.answerAr} onChange={(e) => setFaqForm({ ...faqForm, answerAr: e.target.value })} dir="rtl"/></div>
      <div className="grid gap-3 md:grid-cols-[1fr_2fr]"><input className="input" placeholder={t('Category', 'التصنيف')} value={faqForm.category} onChange={(e) => setFaqForm({ ...faqForm, category: e.target.value })}/><input className="input" placeholder={t('Keywords separated by commas', 'كلمات مفتاحية تفصل بينها فواصل')} value={faqForm.keywords} onChange={(e) => setFaqForm({ ...faqForm, keywords: e.target.value })}/></div>
      <div className="flex flex-wrap gap-2"><button disabled={saving} className="btn-brand inline-flex items-center gap-2 px-5 py-2.5"><Save size={16}/>{editingId ? t('Update answer', 'تحديث الإجابة') : t('Add answer', 'إضافة الإجابة')}</button>{editingId && <button type="button" onClick={() => { setEditingId(null); setFaqForm(emptyFaq); }} className="rounded-xl border border-gray-200 px-4 py-2 text-sm dark:border-gray-700">{t('Cancel', 'إلغاء')}</button>}</div>
    </form>

    <section className="grid gap-5 lg:grid-cols-2">
      <div className="rounded-3xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"><h2 className="mb-4 font-black text-gray-900 dark:text-white">{t('Approved answers', 'الإجابات المعتمدة')} ({data.faqs.length})</h2><div className="max-h-[500px] space-y-3 overflow-y-auto">{data.faqs.map((faq) => <article key={faq.id} className="rounded-2xl border border-gray-100 p-4 dark:border-gray-800"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="font-bold text-gray-800 dark:text-gray-100">{faq.questionAr || faq.question}</p><p className="mt-1 line-clamp-3 text-sm text-gray-500">{faq.answerAr || faq.answer}</p></div><div className="flex shrink-0 gap-1"><button type="button" onClick={() => editFaq(faq)} className="rounded-lg p-2 text-brand-600 hover:bg-brand-50">{t('Edit', 'تعديل')}</button><button type="button" onClick={() => void deleteFaq(faq.id)} aria-label="Delete" className="rounded-lg p-2 text-red-500 hover:bg-red-50"><Trash2 size={16}/></button></div></div><p className="mt-2 text-xs text-gray-400">{faq.category} · {faq.isActive ? t('Active', 'مفعلة') : t('Paused', 'متوقفة')}</p></article>)}{!data.faqs.length && <p className="text-sm text-gray-500">{t('No answers yet.', 'لا توجد إجابات بعد.')}</p>}</div></div>
      <div className="space-y-5">
        <section className="rounded-3xl border border-amber-200 bg-amber-50/60 p-5 dark:border-amber-900 dark:bg-amber-950/20"><h2 className="mb-3 font-black text-gray-900 dark:text-white">{t('Unanswered questions', 'الأسئلة التي لم تُجب')}</h2><div className="space-y-2">{data.unanswered.map((item) => <div key={item.question} className="flex items-start gap-3 rounded-xl bg-white p-3 dark:bg-gray-900"><p className="min-w-0 flex-1 text-sm text-gray-700 dark:text-gray-200">{item.question}<span className="ms-2 text-xs text-gray-400">×{item.count}</span></p><button type="button" onClick={() => void reviewQuestion(item.question)} className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50" title={t('Mark reviewed', 'تمت المراجعة')}><Check size={17}/></button></div>)}{!data.unanswered.length && <p className="text-sm text-gray-500">{t('No unanswered questions.', 'لا توجد أسئلة غير مجابة.')}</p>}</div></section>
        <section className="rounded-3xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"><h2 className="mb-3 flex items-center gap-2 font-black text-gray-900 dark:text-white"><PackageSearch size={18}/>{t('Most recommended products', 'أكثر المنتجات ترشيحًا')}</h2><div className="space-y-2">{data.popularProducts.map((item) => <div key={item.id} className="flex justify-between gap-3 rounded-xl bg-gray-50 px-3 py-2 text-sm dark:bg-gray-800"><span>{item.nameAr || item.name || item.id}</span><strong>{item.count}</strong></div>)}{!data.popularProducts.length && <p className="text-sm text-gray-500">{t('No recommendation data yet.', 'لا توجد بيانات ترشيح بعد.')}</p>}</div></section>
      </div>
    </section>

    <section className="rounded-3xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"><h2 className="mb-4 font-black text-gray-900 dark:text-white">{t('Recent conversation reviews', 'مراجعة أحدث المحادثات')}</h2><div className="grid gap-3 md:grid-cols-2">{data.conversations.map((conversation) => <article key={conversation.id} className="max-h-64 overflow-y-auto rounded-2xl border border-gray-100 p-4 dark:border-gray-800"><p className="mb-2 text-xs text-gray-400">{new Date(conversation.updatedAt).toLocaleString()}</p>{(Array.isArray(conversation.messages) ? conversation.messages : []).map((item: any, index: number) => <p key={index} className={`mb-2 whitespace-pre-wrap rounded-xl p-2 text-sm ${item.role === 'user' ? 'bg-brand-50 text-gray-800 dark:bg-brand-950 dark:text-gray-100' : 'bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-300'}`}><strong>{item.role === 'user' ? t('Customer', 'العميل') : t('Assistant', 'المساعد')}: </strong>{item.content}</p>)}</article>)}{!data.conversations.length && <p className="text-sm text-gray-500">{t('No conversations yet.', 'لا توجد محادثات بعد.')}</p>}</div></section>
  </div>;
}
