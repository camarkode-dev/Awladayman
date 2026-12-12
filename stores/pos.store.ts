import { create } from 'zustand';
import { db } from '@/lib/db';
import { salesApi } from '@/lib/api';

export interface CartItem {
  productId: string;
  name: string;
  nameAr?: string;
  barcode?: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  stock: number;
}

interface POSState {
  cart: CartItem[];
  customerId: string | null;
  customerName: string | null;
  invoiceDiscount: number;
  invoiceDiscountType: 'amount' | 'percent';
  paymentMethod: string;
  splitPayments: { method: string; amount: number }[];
  notes: string;
  isProcessing: boolean;
  lastSale: any | null;

  addItem: (product: any) => boolean;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, qty: number) => void;
  setItemDiscount: (productId: string, discount: number, type: 'amount' | 'percent') => void;
  setInvoiceDiscount: (amount: number, type: 'amount' | 'percent') => void;
  setCustomer: (id: string | null, name: string | null) => void;
  setPaymentMethod: (method: string) => void;
  addSplitPayment: (method: string, amount: number) => void;
  setSplitPayments: (payments: { method: string; amount: number }[]) => void;
  removeSplitPayment: (index: number) => void;
  setNotes: (notes: string) => void;
  clearCart: () => void;

  subtotal: () => number;
  totalTax: () => number;
  totalDiscount: () => number;
  total: () => number;

  checkout: (paidAmount: number, tenantId: string, branchId: string, userId: string) => Promise<any>;
}


export const usePOSStore = create<POSState>((set, get) => ({
  cart: [],
  customerId: null,
  customerName: null,
  invoiceDiscount: 0,
  invoiceDiscountType: 'amount',
  paymentMethod: 'CASH',
  splitPayments: [],
  notes: '',
  isProcessing: false,
  lastSale: null,

  addItem: (product) => {
    let added = false;
    set((state) => {
      const stockValue = product.stock ?? product.inventory?.[0]?.quantity ?? 0;
      const stock = Number.isFinite(Number(stockValue)) ? Math.max(0, Math.floor(Number(stockValue))) : 0;
      const existing = state.cart.find((i) => i.productId === product.id);
      if (stock <= 0 || (existing && existing.quantity >= stock)) return state;
      if (existing) {
        added = true;
        return {
          cart: state.cart.map((i) => {
            if (i.productId !== product.id) return i;
            const quantity = i.quantity + 1;
            const discountAmount = i.discountPercent > 0
              ? (i.unitPrice * quantity * i.discountPercent) / 100
              : i.discountAmount;
            const afterDiscount = i.unitPrice * quantity - discountAmount;
            const taxAmount = (afterDiscount * i.taxRate) / 100;
            return { ...i, stock, quantity, discountAmount, taxAmount, total: afterDiscount + taxAmount };
          }),
        };
      }
      const price = Number(product.price);
      if (!product.id || !Number.isFinite(price) || price < 0) return state;
      const taxRate = product.taxRate || 0;
      const taxAmount = (price * taxRate) / 100;
      const newItem: CartItem = {
        productId: product.id,
        name: product.name,
        nameAr: product.nameAr,
        barcode: product.barcode,
        quantity: 1,
        unitPrice: price,
        discountPercent: 0,
        discountAmount: 0,
        taxRate,
        taxAmount,
        total: price + taxAmount,
        stock,
      };
      added = true;
      return { cart: [...state.cart, newItem] };
    });
    return added;
  },

  removeItem: (productId) => set((state) => ({ cart: state.cart.filter((i) => i.productId !== productId) })),

  updateQuantity: (productId, qty) => {
    if (!Number.isFinite(qty)) return;
    if (qty < 1) { get().removeItem(productId); return; }
    set((state) => ({
      cart: state.cart.map((i) => {
        if (i.productId !== productId) return i;
        const safeQty = Math.min(Math.floor(qty), i.stock);
        const base = i.unitPrice * safeQty;
        const disc = i.discountPercent > 0 ? (base * i.discountPercent) / 100 : i.discountAmount;
        const afterDisc = base - disc;
        const taxAmt = (afterDisc * i.taxRate) / 100;
        return { ...i, quantity: safeQty, discountAmount: disc, taxAmount: taxAmt, total: afterDisc + taxAmt };
      }),
    }));
  },

  setItemDiscount: (productId, discount, type) => {
    set((state) => ({
      cart: state.cart.map((i) => {
        if (i.productId !== productId) return i;
        const base = i.unitPrice * i.quantity;
        const safeDiscount = Number.isFinite(discount) ? Math.max(0, discount) : 0;
        const discAmt = type === 'percent'
          ? (base * Math.min(safeDiscount, 100)) / 100
          : Math.min(safeDiscount, base);
        const afterDisc = base - discAmt;
        const taxAmt = (afterDisc * i.taxRate) / 100;
        return {
          ...i,
          discountPercent: type === 'percent' ? Math.min(safeDiscount, 100) : 0,
          discountAmount: discAmt,
          taxAmount: taxAmt,
          total: afterDisc + taxAmt,
        };
      }),
    }));
  },

  setInvoiceDiscount: (amount, type) => {
    const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
    set({ invoiceDiscount: type === 'percent' ? Math.min(safeAmount, 100) : safeAmount, invoiceDiscountType: type });
  },
  setCustomer: (id, name) => set({ customerId: id, customerName: name }),
  setPaymentMethod: (method) => set({ paymentMethod: method, splitPayments: [] }),
  addSplitPayment: (method, amount) => set((s) => ({ splitPayments: [...s.splitPayments, { method, amount }] })),
  setSplitPayments: (payments) => set({ splitPayments: payments }),
  removeSplitPayment: (idx) => set((s) => ({ splitPayments: s.splitPayments.filter((_, i) => i !== idx) })),
  setNotes: (notes) => set({ notes }),
  clearCart: () => set({ cart: [], customerId: null, customerName: null, invoiceDiscount: 0, invoiceDiscountType: 'amount', paymentMethod: 'CASH', splitPayments: [], notes: '' }),

  subtotal: () => {
    const { cart } = get();
    return cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  },
  totalTax: () => get().cart.reduce((sum, i) => sum + i.taxAmount, 0),
  totalDiscount: () => {
    const { cart, invoiceDiscount, invoiceDiscountType, subtotal } = get();
    const itemDiscs = cart.reduce((sum, i) => sum + i.discountAmount, 0);
    const sub = subtotal();
    const requestedInvoiceDisc = invoiceDiscountType === 'percent' ? (sub * invoiceDiscount) / 100 : invoiceDiscount;
    const invoiceDisc = Math.min(requestedInvoiceDisc, Math.max(0, sub - itemDiscs));
    return itemDiscs + invoiceDisc;
  },
  total: () => {
    const { cart, subtotal, totalTax, invoiceDiscount, invoiceDiscountType } = get();
    const sub = subtotal();
    const itemDiscount = cart.reduce((sum, item) => sum + item.discountAmount, 0);
    const remainingSubtotal = Math.max(0, sub - itemDiscount);
    const requestedInvoiceDiscount = invoiceDiscountType === 'percent' ? (sub * invoiceDiscount) / 100 : invoiceDiscount;
    const invoiceDisc = Math.min(requestedInvoiceDiscount, remainingSubtotal);
    return Math.max(0, sub - itemDiscount - invoiceDisc + totalTax());
  },

  checkout: async (paidAmount, tenantId, branchId, userId) => {
    if (get().isProcessing) throw new Error('جاري إتمام عملية البيع بالفعل');
    const { cart, customerId, invoiceDiscount, invoiceDiscountType, paymentMethod, splitPayments, notes, total, clearCart } = get();
    if (!cart.length) throw new Error('السلة فارغة');
    if (paymentMethod === 'CREDIT' && !customerId) throw new Error('يجب اختيار العميل قبل حفظ فاتورة آجل');

    set({ isProcessing: true });
    const offlineId = crypto.randomUUID();
    const invoiceTotal = total();
    const cartSubtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const itemDiscountTotal = cart.reduce((sum, item) => sum + item.discountAmount, 0);
    const remainingSubtotal = Math.max(0, cartSubtotal - itemDiscountTotal);
    const requestedInvoiceDiscount = invoiceDiscountType === 'percent'
      ? (cartSubtotal * invoiceDiscount) / 100
      : invoiceDiscount;
    const effectiveInvoiceDiscount = Math.min(requestedInvoiceDiscount, remainingSubtotal);
    const change = Math.max(0, paidAmount - invoiceTotal);

    const salePayments = splitPayments.length > 0
      ? splitPayments.map((payment) => ({
          method: payment.method,
          amount: payment.amount,
        }))
      : undefined;

    const salePayload = {
      branchId,
      customerId: customerId || undefined,
      items: cart.map((i) => ({
        productId: i.productId,
        name: i.name,
        nameAr: i.nameAr,
        barcode: i.barcode,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        discountAmount: i.discountAmount,
        discountPercent: i.discountPercent,
        taxRate: i.taxRate,
      })),
      discountAmount: invoiceDiscountType === 'amount' ? effectiveInvoiceDiscount : undefined,
      discountPercent: invoiceDiscountType === 'percent' && cartSubtotal > 0
        ? (effectiveInvoiceDiscount / cartSubtotal) * 100
        : undefined,
      paidAmount,
      paymentMethod: splitPayments.length > 0 ? 'SPLIT' : paymentMethod,
      payments: salePayments,
      notes: notes || undefined,
      offlineId,
    };

    try {
      let sale: any;

      if (navigator.onLine) {
        sale = await salesApi.create(salePayload);
        sale = sale.data || sale;
      } else {
        // Save offline
        const offlineSale = {
          id: offlineId,
          offlineId,
          tenantId,
          branchId,
          userId,
          customerId: customerId || undefined,
          invoiceNumber: `OFFLINE-${Date.now()}`,
          items: cart.map((i) => ({ ...i })),
          subtotal: cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0),
          discountAmount: effectiveInvoiceDiscount,
          taxAmount: cart.reduce((s, i) => s + i.taxAmount, 0),
          total: invoiceTotal,
          paidAmount,
          changeAmount: change,
          paymentMethod,
          payments: splitPayments.length > 0 ? splitPayments : undefined,
          notes: notes || undefined,
          status: 'pending_sync' as const,
          createdAt: new Date().toISOString(),
        };
        await db.sales.add(offlineSale);
        sale = { ...offlineSale, offline: true };
      }

      set({ lastSale: sale, isProcessing: false });
      clearCart();
      return sale;
    } catch (err) {
      set({ isProcessing: false });
      throw err;
    }
  },
}));
