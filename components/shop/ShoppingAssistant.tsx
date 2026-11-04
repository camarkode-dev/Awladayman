'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bot, MessageCircle, Send, X, Plus, Minus, ShoppingCart, ExternalLink, Sparkles } from 'lucide-react';
import { ProductImage } from '@/components/shop/product-image';
import { useShopStore } from '@/stores/shop.store';
import { useSettingsStore } from '@/stores/settings.store';
import { formatCurrency } from '@/lib/utils';
import toast from 'react-hot-toast';

type ProductCard = { id: string; name: string; nameAr: string | null; price: number; compareAtPrice: number | null; discountPercent: number | null; taxRate: number; image: string | null; description: string | null; stock: number; category: { name: string; nameAr: string | null } | null };
type ChatMessage = { role: 'user' | 'assistant'; content: string; products?: ProductCard[]; action?: 'checkout'; query?: string; offset?: number; total?: number; hasMore?: boolean };
const MESSAGES_KEY = 'shop-assistant-messages-v1';
const SESSION_KEY = 'shop-assistant-session-v1';

function makeSessionId() { return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `chat_${Date.now()}_${Math.random().toString(36).slice(2)}`; }

export function ShoppingAssistant() {
  const router = useRouter();
  const language = useSettingsStore((state) => state.language);
  const currency = useSettingsStore((state) => state.currency);
  const addItem = useShopStore((state) => state.addItem);
  const cart = useShopStore((state) => state.cart);
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [welcome, setWelcome] = useState('');
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isArabic = language !== 'en';
  const copy = useMemo(() => isArabic ? {
    title: 'مساعد التسوق', subtitle: 'ابحث عن منتج أو اسألنا', placeholder: 'اكتب سؤالك هنا...', send: 'إرسال',
    browse: 'تصفح المنتجات', find: 'ابحث عن منتج', prices: '\u0645\u0639\u0631\u0641\u0629 \u0627\u0644\u0623\u0633\u0639\u0627\u0631', recommend: 'رشح لي منتجًا', offers: 'أحدث العروض', cart: 'سلة المشتريات', orders: 'متابعة طلبي', delivery: 'معلومات التوصيل', returns: 'الاستبدال والاسترجاع', support: 'خدمة العملاء',
    details: 'التفاصيل', add: 'أضف للسلة', buy: 'شراء الآن', out: 'غير متوفر حاليًا', stock: 'متوفر', newChat: 'محادثة جديدة',
  } : {
    title: 'Shopping assistant', subtitle: 'Find a product or ask us', placeholder: 'Type your question...', send: 'Send',
    browse: 'Browse products', find: 'Find a product', prices: 'Product prices', recommend: 'Recommend something', offers: 'Latest offers', cart: 'Shopping cart', orders: 'Track my order', delivery: 'Delivery information', returns: 'Returns', support: 'Customer service',
    details: 'Details', add: 'Add to cart', buy: 'Buy now', out: 'Currently unavailable', stock: 'In stock', newChat: 'New chat',
  }, [isArabic]);

  useEffect(() => {
    setMounted(true);
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) { id = makeSessionId(); localStorage.setItem(SESSION_KEY, id); }
    setSessionId(id);
    try { const previous = JSON.parse(localStorage.getItem(MESSAGES_KEY) || '[]'); if (Array.isArray(previous)) setMessages(previous.slice(-20)); } catch {}
    fetch('/api/shop/assistant', { cache: 'no-store' }).then((res) => res.json()).then((json) => {
      const data = json?.data;
      setEnabled(data?.enabled !== false);
      setWelcome(isArabic ? data?.welcomeMessageAr || '' : data?.welcomeMessage || '');
    }).catch(() => setEnabled(false));
  }, [isArabic]);

  useEffect(() => {
    if (!mounted) return;
    localStorage.setItem(MESSAGES_KEY, JSON.stringify(messages.slice(-20)));
  }, [messages, mounted]);

  const sendMessage = async (text = question) => {
    const clean = text.trim();
    if (!clean || sending) return;
    const moreRequest = /(?:اعرض|أعرض|وريني|أرني|show)\s*(?:لي\s*)?(?:المزيد|مزيد|more)|more products|show more/i.test(clean);
    const previousPage = moreRequest ? [...messages].reverse().find((message) => message.role === 'assistant' && message.hasMore && message.query) : null;
    if (previousPage) {
      setQuestion('');
      setMessages((current) => [...current, { role: 'user', content: clean }]);
      await loadMore(previousPage);
      return;
    }
    const previous = messages;
    setQuestion(''); setSending(true);
    const userMessage: ChatMessage = { role: 'user', content: clean };
    setMessages((current) => [...current, userMessage]);
    try {
      const res = await fetch('/api/shop/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: clean, locale: language, sessionId, history: previous.slice(-6).map((message) => ({ role: message.role === 'assistant' ? 'model' : 'user', content: message.content })) }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Unable to answer right now.');
      setMessages((current) => [...current, { role: 'assistant', content: json.data.answer, products: Array.isArray(json.data.products) ? json.data.products : [], query: clean, offset: json.data.nextOffset ?? 0, total: json.data.total ?? 0, hasMore: json.data.hasMore === true }]);
    } catch (error: any) {
      setMessages((current) => [...current, { role: 'assistant', content: error?.message || 'Unable to connect. Please try again.' }]);
    } finally { setSending(false); }
  };

  const loadMore = async (message: ChatMessage) => {
    if (loadingMore || !message.query) return;
    setLoadingMore(true);
    try {
      const res = await fetch('/api/shop/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'more', question: message.query, locale: language, sessionId, offset: message.offset || 0 }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Unable to load more products.');
      setMessages((current) => [...current, { role: 'assistant', content: json.data.answer, products: Array.isArray(json.data.products) ? json.data.products : [], query: message.query, offset: json.data.nextOffset ?? 0, total: json.data.total ?? 0, hasMore: json.data.hasMore === true }]);
    } catch (error: any) {
      toast.error(error?.message || (isArabic ? 'تعذر تحميل المزيد من المنتجات.' : 'Could not load more products.'));
    } finally { setLoadingMore(false); }
  };

  const addToCart = async (product: ProductCard, quantity = 1): Promise<boolean> => {
    if (product.stock < 1) return false;
    const existing = cart.find((item) => item.productId === product.id)?.quantity || 0;
    try {
      const res = await fetch('/api/shop/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'add-to-cart', productId: product.id, sessionId, quantity, currentQuantity: existing }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'This product is no longer available.');
      const fresh = json.data.product;
      const snapshot = { productId: product.id, name: fresh.name, nameAr: fresh.nameAr, image: fresh.image, price: fresh.price, compareAtPrice: fresh.compareAtPrice, taxRate: fresh.taxRate };
      if (existing) useShopStore.getState().updateItemInfo(product.id, snapshot);
      addItem(snapshot, quantity);
      return true;
    } catch (error: any) { toast.error(error?.message || 'Could not add this item.'); return false; }
  };

  const buyNow = async (product: ProductCard) => {
    if (!await addToCart(product)) return;
    setOpen(false);
    router.push('/?assistantCheckout=1');
  };

  const changeQuantity = async (product: ProductCard, delta: number) => {
    const existing = cart.find((item) => item.productId === product.id)?.quantity || 0;
    const next = existing + delta;
    if (next <= 0) { useShopStore.getState().removeItem(product.id); return; }
    if (delta > 0) { await addToCart(product, delta); return; }
    useShopStore.getState().updateQuantity(product.id, next);
  };

  const quickAction = (action: string) => {
    if (action === 'cart') {
      const count = cart.reduce((sum, item) => sum + item.quantity, 0);
      const total = cart.reduce((sum, item) => sum + item.price * item.quantity + (item.price * item.quantity * (item.taxRate || 0)) / 100, 0);
      const summary = isArabic ? `${copy.cart}: ${count} \u0642\u0637\u0639. \u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a \u0627\u0644\u062d\u0627\u0644\u064a \u0634\u0627\u0645\u0644 \u0627\u0644\u0636\u0631\u064a\u0628\u0629 \u0648\u0642\u0628\u0644 \u0627\u0644\u0643\u0648\u0628\u0648\u0646: ${formatCurrency(total, currency)}.` : `${copy.cart}: ${count} items. Current total including tax and before any promo code: ${formatCurrency(total, currency)}.`;
      setMessages((current) => [...current, { role: 'assistant', content: summary, action: count ? 'checkout' : undefined }]);
      return;
    }
    if (action === 'orders') { setOpen(false); router.push('/orders'); return; }
    if (action === 'support') { setOpen(false); router.push('/contact'); return; }
    const prompts: Record<string, string> = {
      browse: isArabic ? 'اعرض المنتجات المتاحة' : 'Browse available products',
      find: isArabic ? 'أريد البحث عن منتج' : 'I want to find a product',
      prices: isArabic ? '\u0627\u0639\u0631\u0636 \u0627\u0644\u0645\u0646\u062a\u062c\u0627\u062a \u0645\u0631\u062a\u0628\u0629 \u0645\u0646 \u0627\u0644\u0623\u0631\u062e\u0635 \u0625\u0644\u0649 \u0627\u0644\u0623\u0639\u0644\u0649 \u0633\u0639\u0631\u064b\u0627' : 'Show products sorted from lowest to highest price',
      recommend: isArabic ? 'رشح لي منتجًا مناسبًا' : 'Recommend a suitable product',
      offers: isArabic ? 'ما أحدث العروض والخصومات؟' : 'Show me the latest offers and discounts',
      delivery: isArabic ? 'ما معلومات التوصيل؟' : 'What are the delivery details?',
      returns: isArabic ? 'ما سياسة الاستبدال والاسترجاع؟' : 'What is the return and exchange policy?',
    };
    if (action === 'find') { setQuestion(''); inputRef.current?.focus(); }
    else sendMessage(prompts[action]);
  };

  const submit = (event: FormEvent) => { event.preventDefault(); void sendMessage(); };
  const quick = [
    ['browse', `🛍️ ${copy.browse}`], ['find', `🔎 ${copy.find}`], ['prices', copy.prices], ['recommend', `⭐ ${copy.recommend}`], ['offers', `🔥 ${copy.offers}`],
    ['cart', `🛒 ${copy.cart} (${cart.reduce((sum, item) => sum + item.quantity, 0)})`], ['orders', `📦 ${copy.orders}`], ['delivery', `🚚 ${copy.delivery}`], ['returns', `🔄 ${copy.returns}`], ['support', `👨‍💼 ${copy.support}`],
  ] as const;

  if (!mounted || !enabled) return null;
  return <>
    <button type="button" onClick={() => setOpen(true)} aria-label={copy.title} className="fixed bottom-5 end-5 z-[65] flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-xl ring-4 ring-white/70 transition hover:scale-105 dark:ring-gray-950/70 sm:bottom-7 sm:end-7">
      <MessageCircle size={25} /><span className="absolute -top-1 -end-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500"><Sparkles size={12} /></span>
    </button>
    {open && <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setOpen(false)}>
      <section role="dialog" aria-modal="true" aria-label={copy.title} dir={isArabic ? 'rtl' : 'ltr'} className="flex h-[min(90dvh,760px)] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-900 sm:h-[min(88dvh,760px)] sm:rounded-3xl" onClick={(event) => event.stopPropagation()}>
        <header className="flex items-center gap-3 border-b border-gray-100 bg-gradient-to-l from-brand-50 to-white px-4 py-3 dark:border-gray-800 dark:from-gray-800 dark:to-gray-900">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-white"><Bot size={23} /></div>
          <div className="min-w-0 flex-1"><h2 className="font-black text-gray-900 dark:text-white">{copy.title}</h2><p className="text-xs text-gray-500">{copy.subtitle}</p></div>
          <button type="button" onClick={() => { setMessages([]); const next = makeSessionId(); setSessionId(next); localStorage.setItem(SESSION_KEY, next); }} title={copy.newChat} className="rounded-xl p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"><Plus size={18}/></button>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-xl p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"><X size={19}/></button>
        </header>
        <div className="flex flex-wrap gap-2 border-b border-gray-100 px-3 py-3 dark:border-gray-800">
          {quick.map(([key, label]) => <button key={key} type="button" onClick={() => quickAction(key)} className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 transition hover:border-brand-300 hover:bg-brand-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">{label}</button>)}
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain bg-gray-50/80 p-3 dark:bg-gray-950/60 sm:p-4">
          {!messages.length && <div className="flex max-w-[90%] gap-2"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300"><Bot size={17}/></div><div className="rounded-2xl rounded-ss-sm bg-white px-4 py-3 text-sm leading-6 text-gray-700 shadow-sm dark:bg-gray-800 dark:text-gray-200">{welcome || (isArabic ? 'أهلًا بك! أساعدك في العثور على المنتج المناسب وأسعاره وتوفّره.' : 'Welcome! I can help find products, current prices, and availability.')}</div></div>}
          {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`flex gap-2 ${message.role === 'user' ? 'justify-end' : ''}`}>
            {message.role === 'assistant' && <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300"><Bot size={17}/></div>}
            <div className={`max-w-[88%] space-y-3 ${message.role === 'user' ? 'rounded-2xl rounded-se-sm bg-brand-600 px-4 py-3 text-sm text-white' : 'min-w-0'}`}>
              {message.content && <p className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === 'assistant' ? 'rounded-ss-sm bg-white text-gray-700 shadow-sm dark:bg-gray-800 dark:text-gray-200' : ''}`}>{message.content}</p>}
              {!!message.products?.length && <div className="space-y-3">{message.products.map((product) => <article key={product.id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
                <div className="flex gap-3 p-3"><ProductImage src={product.image} alt={product.nameAr || product.name} className="h-20 w-20 shrink-0 rounded-xl object-cover"/><div className="min-w-0 flex-1"><h3 className="line-clamp-2 text-sm font-bold text-gray-900 dark:text-white">{product.nameAr || product.name}</h3><p className="mt-1 line-clamp-2 text-xs text-gray-500">{product.description || product.category?.nameAr || product.category?.name || ''}</p><div className="mt-2 flex flex-wrap items-baseline gap-2"><strong className="text-sm text-brand-700 dark:text-brand-300">{formatCurrency(product.price, currency)}</strong>{product.compareAtPrice && product.compareAtPrice > product.price && <del className="text-xs text-gray-400">{formatCurrency(product.compareAtPrice, currency)}</del>}</div><p className={`mt-1 text-xs ${product.stock > 0 ? 'text-emerald-600' : 'text-red-500'}`}>{product.stock > 0 ? `${copy.stock} · ${product.stock}` : copy.out}</p></div></div>
                <div className="grid grid-cols-3 gap-2 border-t border-gray-100 p-2 dark:border-gray-700"><Link href={`/product/${product.id}`} onClick={() => setOpen(false)} className="flex items-center justify-center gap-1 rounded-xl bg-gray-50 px-2 py-2 text-xs font-bold text-gray-700 dark:bg-gray-900 dark:text-gray-200"><ExternalLink size={13}/>{copy.details}</Link>{(cart.find((item) => item.productId === product.id)?.quantity || 0) > 0 ? <div className="flex items-center justify-center gap-1 rounded-xl bg-brand-50 px-1 py-1 text-brand-700 dark:bg-brand-950 dark:text-brand-300"><button type="button" onClick={() => void changeQuantity(product, -1)} className="rounded-lg p-1" aria-label="Decrease quantity"><Minus size={14}/></button><span className="min-w-5 text-center text-xs font-bold">{cart.find((item) => item.productId === product.id)?.quantity}</span><button type="button" onClick={() => void changeQuantity(product, 1)} disabled={product.stock <= (cart.find((item) => item.productId === product.id)?.quantity || 0)} className="rounded-lg p-1 disabled:opacity-40" aria-label="Increase quantity"><Plus size={14}/></button></div> : <button type="button" onClick={() => void addToCart(product)} disabled={product.stock < 1} className="flex items-center justify-center gap-1 rounded-xl bg-brand-50 px-2 py-2 text-xs font-bold text-brand-700 disabled:opacity-50 dark:bg-brand-950 dark:text-brand-300"><Plus size={14}/>{copy.add}</button>}<button type="button" onClick={() => void buyNow(product)} disabled={product.stock < 1} className="flex items-center justify-center gap-1 rounded-xl bg-brand-600 px-2 py-2 text-xs font-bold text-white disabled:opacity-50"><ShoppingCart size={13}/>{copy.buy}</button></div>
              </article>)}</div>}
              {message.hasMore && <button type="button" onClick={() => void loadMore(message)} disabled={loadingMore || sending} className="w-full rounded-xl border border-brand-200 bg-white px-4 py-2.5 text-sm font-bold text-brand-700 hover:bg-brand-50 disabled:opacity-50 dark:border-brand-900 dark:bg-gray-900 dark:text-brand-300">{loadingMore ? (isArabic ? 'جارٍ تحميل المنتجات...' : 'Loading products...') : (isArabic ? 'عرض المزيد' : 'Show more')}</button>}
              {message.action === 'checkout' && <button type="button" onClick={() => { setOpen(false); router.push('/?assistantCheckout=1'); }} className="w-full rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold text-white">{copy.buy}</button>}
            </div>
          </div>)}
          {sending && <p className="ms-10 text-xs text-gray-500">{isArabic ? 'أبحث في المنتجات المتاحة...' : 'Checking the live catalog...'}</p>}
        </div>
        <form onSubmit={submit} className="flex items-end gap-2 border-t border-gray-100 bg-white p-3 dark:border-gray-800 dark:bg-gray-900 sm:p-4"><textarea ref={inputRef} value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendMessage(); } }} maxLength={800} rows={1} placeholder={copy.placeholder} className="max-h-28 min-h-11 flex-1 resize-y rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none focus:border-brand-400 dark:border-gray-700 dark:bg-gray-800 dark:text-white"/><button type="submit" disabled={sending || !question.trim()} aria-label={copy.send} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-white disabled:opacity-50"><Send size={17}/></button></form>
      </section>
    </div>}
  </>;
}
