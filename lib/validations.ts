import { z } from 'zod';

const optionalTrimmedString = z.preprocess((value) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}, z.string().optional());

const nullableTrimmedString = z.preprocess((value) => {
  if (value === null) return null;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}, z.string().nullable().optional());

const imageString = z.preprocess((value) => {
  if (value === null) return null;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}, z.string().max(1_500_000).nullable().optional());

// ─── Auth ────────────────────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

// ─── Products ────────────────────────────────────────────────────────────────

export const productSchema = z.object({
  name: z.string().min(1),
  nameAr: optionalTrimmedString,
  sku: nullableTrimmedString,
  barcode: nullableTrimmedString,
  price: z.number().nonnegative(),
  costPrice: z.number().nonnegative().default(0),
  taxRate: z.number().min(0).max(100).default(0),
  categoryId: optionalTrimmedString,
  image: imageString,
  galleryImages: z.array(z.string().url().or(z.string().startsWith('data:'))).optional(),
  description: nullableTrimmedString,
  isActive: z.boolean().default(true),
  minStock: z.number().int().nonnegative().default(5),
  returnDays: z.number().int().nonnegative().default(7),
  initialStock: z.number().int().nonnegative().default(0),
  branchId: optionalTrimmedString,
});

export const productUpdateSchema = productSchema.partial();

// ─── Sales ───────────────────────────────────────────────────────────────────

export const saleItemSchema = z.object({
  productId: z.string(),
  name: z.string(),
  nameAr: nullableTrimmedString,
  barcode: nullableTrimmedString,
  quantity: z.number().int().positive(),
  unitPrice: z.number().nonnegative(),
  costPrice: z.number().nonnegative().default(0),
  discountAmount: z.number().nonnegative().default(0),
  discountPercent: z.number().min(0).max(100).default(0),
  taxRate: z.number().min(0).max(100).default(0),
});

export const salePaymentSchema = z.object({
  method: z.enum(['CASH', 'CARD', 'MOBILE', 'QR', 'SPLIT', 'CREDIT']),
  amount: z.number().positive(),
  referenceNumber: optionalTrimmedString,
  notes: optionalTrimmedString,
});

export const saleSchema = z.object({
  branchId: z.string(),
  customerId: optionalTrimmedString,
  items: z.array(saleItemSchema).min(1),
  discountAmount: z.number().nonnegative().default(0),
  discountPercent: z.number().min(0).max(100).default(0),
  paymentMethod: z.enum(['CASH', 'CARD', 'MOBILE', 'QR', 'SPLIT', 'CREDIT']).default('CASH'),
  paidAmount: z.number().nonnegative(),
  payments: z.array(salePaymentSchema).optional(),
  paymentNotes: optionalTrimmedString,
  notes: optionalTrimmedString,
  offlineId: z.string().optional(),
});

export const creditPaymentSchema = z.object({
  amount: z.number().positive(),
  method: z.enum(['CASH', 'CARD', 'MOBILE', 'QR']).default('CASH'),
  referenceNumber: optionalTrimmedString,
  notes: optionalTrimmedString,
});

export const offlineSyncSchema = z.object({
  sales: z.array(
    saleSchema.extend({
      offlineId: z.string(),
      createdAt: z.string().optional(),
    }),
  ),
});

// ─── Stock Transfer ──────────────────────────────────────────────────────────

export const stockTransferSchema = z.object({
  productId: z.string(),
  fromBranchId: z.string(),
  toBranchId: z.string(),
  quantity: z.number().int().positive(),
  notes: z.string().optional(),
});

// ─── Categories ──────────────────────────────────────────────────────────────

export const categorySchema = z.object({
  name: z.string().min(1),
  nameAr: z.string().optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
  image: z.string().url().optional().or(z.literal('')),
});

// ─── Customers ───────────────────────────────────────────────────────────────

export const customerSchema = z.object({
  name: z.string().min(1),
  nameAr: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
});

// ─── Branches ────────────────────────────────────────────────────────────────

export const branchSchema = z.object({
  name: z.string().min(1),
  nameAr: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  isMain: z.boolean().default(false),
});

// ─── Users ───────────────────────────────────────────────────────────────────

export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: z.enum(['OWNER', 'ADMIN', 'CASHIER']).default('CASHIER'),
  branchId: z.string().optional(),
  phone: z.string().optional(),
});

export const updateUserSchema = createUserSchema.partial().omit({ password: true, email: true }).extend({
  isActive: z.boolean().optional(),
});

// ─── Expenses ────────────────────────────────────────────────────────────────

export const expenseSchema = z.object({
  title: z.string().min(1),
  titleAr: z.string().optional(),
  amount: z.number().positive(),
  category: z.string(),
  paymentMethod: z.string().default('CASH'),
  notes: z.string().optional(),
  branchId: z.string().optional(),
  date: z.string().optional(),
});

// ─── Suppliers ───────────────────────────────────────────────────────────────

export const supplierSchema = z.object({
  name: z.string().min(1),
  nameAr: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
  notes: z.string().optional(),
});

export const tenantSettingsSchema = z.object({
  name: z.string().min(1),
  nameAr: z.string().optional(),
  phone: z.string().optional(),
  logo: z.string().max(1_500_000).optional().nullable(),
  currency: z.string().min(3).max(3).default('EGP'),
  taxRate: z.number().min(0).max(100).default(0),
  country: z.string().optional(),
  invoiceSettings: z
    .object({
      logoUrl: z.string().max(1_500_000).optional().nullable(),
      footerNote: z.string().optional().nullable(),
      footerNoteAr: z.string().optional().nullable(),
      address: z.string().optional().nullable(),
      addressAr: z.string().optional().nullable(),
      paymentName: z.string().optional().nullable(),
      paymentPhone: z.string().optional().nullable(),
      paymentEmail: z.string().optional().nullable(),
      qrOneLabel: z.string().optional().nullable(),
      qrOneValue: z.string().optional().nullable(),
      qrTwoLabel: z.string().optional().nullable(),
      qrTwoValue: z.string().optional().nullable(),
      taxNumber: z.string().optional().nullable(),
      showTaxNumber: z.boolean().optional(),
      showLogo: z.boolean().optional(),
    })
    .optional(),
});

export const shopCartItemSchema = z.object({
  productId: z.string(),
  quantity: z.number().int().positive(),
});

export const shopCheckoutSchema = z.object({
  clientRequestId: z.string().min(8).max(80).regex(/^[a-zA-Z0-9_-]+$/).optional(),
  customerName: z.string().min(2),
  customerEmail: z.string().email(),
  customerPhone: optionalTrimmedString,
  customerAddress: z.string().min(3),
  branchId: optionalTrimmedString,
  paymentMethod: z.enum(['CASH', 'INSTAPAY', 'VODAFONE_CASH']),
  installmentPercentage: z.number().min(0).max(100).default(0),
  promoCode: optionalTrimmedString,
  items: z.array(shopCartItemSchema).min(1),
  notes: optionalTrimmedString,
});
