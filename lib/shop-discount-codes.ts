export type DiscountCodeStatus = 'VALID' | 'EXPIRED' | 'INVALID';

export type ShopDiscountCode = {
  code: string;
  label: string;
  description?: string;
  discountPercent: number;
  expiresAt: string;
  active?: boolean;
};

export type ShopDiscountCodeResult = {
  status: DiscountCodeStatus;
  code: string;
  label?: string;
  description?: string;
  discountPercent?: number;
  expiresAt?: string;
  message: string;
};

export const DEFAULT_PROMO_CODE = 'AYMAN10';

export const SHOP_DISCOUNT_CODES: ShopDiscountCode[] = [
  {
    code: 'AYMAN10',
    label: 'خصم 10%',
    description: 'خصم فعال على الطلبات المؤهلة',
    discountPercent: 10,
    expiresAt: '2027-12-31T23:59:59.999Z',
    active: true,
  },
  {
    code: 'OLD5',
    label: 'خصم منتهي',
    description: 'مثال على كود منتهي الصلاحية',
    discountPercent: 5,
    expiresAt: '2025-01-01T00:00:00.000Z',
    active: true,
  },
];

function normalizeCode(code: string) {
  return code.trim().toUpperCase();
}

export function findDiscountCode(code: string) {
  const normalized = normalizeCode(code);
  return SHOP_DISCOUNT_CODES.find((item) => item.code.toUpperCase() === normalized) || null;
}

export function validateShopDiscountCode(code: string, now = new Date()): ShopDiscountCodeResult {
  const normalized = normalizeCode(code);
  const record = findDiscountCode(normalized);

  if (!record) {
    return {
      status: 'INVALID',
      code: normalized,
      message: 'كود الخصم غير صحيح',
    };
  }

  if (record.active === false || new Date(record.expiresAt).getTime() < now.getTime()) {
    return {
      status: 'EXPIRED',
      code: record.code,
      label: record.label,
      description: record.description,
      discountPercent: record.discountPercent,
      expiresAt: record.expiresAt,
      message: 'كود الخصم منتهي الصلاحية',
    };
  }

  return {
    status: 'VALID',
    code: record.code,
    label: record.label,
    description: record.description,
    discountPercent: record.discountPercent,
    expiresAt: record.expiresAt,
    message: 'كود الخصم فعال',
  };
}

export function calculateDiscountAmount(baseAmount: number, code: string) {
  const record = validateShopDiscountCode(code);
  if (record.status !== 'VALID' || !record.discountPercent) return 0;
  return Math.max(0, (baseAmount * record.discountPercent) / 100);
}
