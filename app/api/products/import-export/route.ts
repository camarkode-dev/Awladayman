export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { audit, err, getAuthUser, handleError, ok, unauthorized } from '@/lib/api-utils';
import { normalizeProductCode } from '@/lib/pdf-product-import';

const productImportRowSchema = z.object({
  rowId: z.string().min(1).max(100),
  name: z.string().max(300).optional(),
  nameAr: z.string().max(300).optional(),
  sku: z.string().max(100).optional(),
  barcode: z.string().max(100).optional(),
  price: z.number().finite().nonnegative().optional(),
  quantity: z.number().int().nonnegative().max(2147483647).optional(),
  categoryId: z.string().max(100).optional(),
  action: z.enum(['create', 'update', 'skip']).default('create'),
});

const importRequestSchema = z.object({
  mode: z.enum(['preview', 'commit']),
  batchId: z.string().uuid(),
  fileName: z.string().max(255).optional(),
  branchId: z.string().max(100).optional(),
  stockMode: z.enum(['add', 'replace']).default('add'),
  rows: z.array(productImportRowSchema).max(1000),
});

const exportLogSchema = z.object({
  mode: z.literal('export'),
  batchId: z.string().uuid(),
  productCount: z.number().int().nonnegative().max(10000),
  scope: z.enum(['all', 'count', 'page', 'range']),
  categoryId: z.string().max(100).optional(),
  columns: z.array(z.enum(['name', 'sku', 'barcode', 'category', 'price', 'stock'])).max(6),
});

type ImportRow = z.infer<typeof productImportRowSchema>;

function collectMatches(rows: ImportRow[], products: any[]) {
  return rows.map((row) => {
    const sku = normalizeProductCode(row.sku || '');
    const barcode = normalizeProductCode(row.barcode || '');
    const matches = products.filter((product) =>
      (sku && normalizeProductCode(product.sku || '') === sku)
      || (barcode && normalizeProductCode(product.barcode || '') === barcode),
    );
    const uniqueMatches = Array.from(new Map(matches.map((product) => [product.id, product])).values());
    return { rowId: row.rowId, matches: uniqueMatches };
  });
}

function getDuplicateFileRows(rows: ImportRow[]) {
  const seen = new Map<string, string>();
  const duplicates = new Map<string, string>();
  for (const row of rows) {
    if (row.action === 'skip') continue;
    for (const [kind, rawValue] of [['sku', row.sku], ['barcode', row.barcode]] as const) {
      const code = normalizeProductCode(rawValue || '');
      if (!code) continue;
      const key = `${kind}:${code}`;
      const firstRowId = seen.get(key);
      if (firstRowId) duplicates.set(row.rowId, firstRowId);
      else seen.set(key, row.rowId);
    }
  }
  return duplicates;
}

async function validateBranch(branchId: string | undefined, dbUser: any) {
  if (!branchId) return null;
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, isActive: true, ...(dbUser.tenantId ? { tenantId: dbUser.tenantId } : {}) },
    select: { id: true, tenantId: true },
  });
  return branch || null;
}

export async function POST(req: NextRequest) {
  const { dbUser } = await getAuthUser('ADMIN');
  if (!dbUser) return unauthorized();

  try {
    const rawBody = await req.json();

    if (rawBody?.mode === 'export') {
      const body = exportLogSchema.parse(rawBody);
      await audit(dbUser.id, 'EXPORT', 'product_pdf_export', body.batchId, {
        productCount: body.productCount,
        scope: body.scope,
        categoryId: body.categoryId || null,
        columns: body.columns,
      });
      return ok({ logged: true });
    }

    const body = importRequestSchema.parse(rawBody);
    const branchId = body.branchId || dbUser.branchId || undefined;
    const branch = await validateBranch(branchId, dbUser);
    if (branchId && !branch) {
      return err('الفرع المحدد غير متاح لهذا الحساب', 400);
    }

    const repeatedRows = getDuplicateFileRows(body.rows);
    const skuValues = Array.from(new Set(body.rows.map((row) => normalizeProductCode(row.sku || '')).filter(Boolean)));
    const barcodeValues = Array.from(new Set(body.rows.map((row) => normalizeProductCode(row.barcode || '')).filter(Boolean)));
    const whereCodes: any[] = [];
    if (skuValues.length) whereCodes.push({ sku: { in: skuValues, mode: 'insensitive' } });
    if (barcodeValues.length) whereCodes.push({ barcode: { in: barcodeValues, mode: 'insensitive' } });

    if (body.mode === 'preview') {
      const products = whereCodes.length
        ? await prisma.product.findMany({
            where: { OR: whereCodes },
            select: {
              id: true,
              name: true,
              nameAr: true,
              sku: true,
              barcode: true,
              price: true,
              categoryId: true,
              category: { select: { name: true, nameAr: true } },
              inventory: { where: branchId ? { branchId } : undefined, select: { quantity: true } },
            },
          })
        : [];
      const matches = collectMatches(body.rows, products).map(({ rowId, matches: candidates }) => ({
        rowId,
        conflict: candidates.length > 1,
        product: candidates.length === 1 ? candidates[0] : null,
      }));
      return ok({
        batchId: body.batchId,
        matches,
        repeatedRows: Array.from(repeatedRows, ([rowId, firstRowId]) => ({ rowId, firstRowId })),
      });
    }

    if (body.rows.length > 500) return err('الحد الأقصى للاستيراد في الدفعة الواحدة 500 منتج', 400);
    if (body.rows.some((row) => row.quantity !== undefined) && !branchId) {
      return err('حدد الفرع قبل استيراد الكميات إلى المخزون', 400);
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${body.batchId}))`;
      const previousBatch = await tx.auditLog.findFirst({
        where: { entity: 'product_import_batch', action: 'IMPORT', entityId: body.batchId },
        select: { metadata: true },
      });
      if (previousBatch) {
        const metadata = previousBatch.metadata as any;
        return {
          batchId: body.batchId,
          alreadyProcessed: true,
          summary: metadata?.summary || { created: 0, updated: 0, skipped: 0, failed: 0 },
          items: [],
        };
      }

      const products = whereCodes.length
        ? await tx.product.findMany({ where: { OR: whereCodes } })
        : [];
      const matches = collectMatches(body.rows, products);
      const branchRows = await tx.branch.findMany({
        where: dbUser.tenantId ? { tenantId: dbUser.tenantId, isActive: true } : { isActive: true },
        select: { id: true },
      });
      const results: Array<{ rowId: string; status: 'created' | 'updated' | 'skipped' | 'failed'; productId?: string; message: string }> = [];
      const invalidRepeated = new Set(repeatedRows.keys());
      const matchByRow = new Map(matches.map((match) => [match.rowId, match.matches]));
      const batchSummary = { created: 0, updated: 0, skipped: 0, failed: 0 };

      for (const row of body.rows) {
        if (row.action === 'skip') {
          batchSummary.skipped += 1;
          results.push({ rowId: row.rowId, status: 'skipped', message: 'تم تخطي المنتج حسب اختيارك' });
          continue;
        }
        if (invalidRepeated.has(row.rowId)) {
          batchSummary.failed += 1;
          results.push({ rowId: row.rowId, status: 'failed', message: 'الكود مكرر داخل الملف؛ عدّله أو تخطّ هذا الصف' });
          continue;
        }

        const candidates = matchByRow.get(row.rowId) || [];
        if (candidates.length > 1) {
          batchSummary.failed += 1;
          results.push({ rowId: row.rowId, status: 'failed', message: 'رمز SKU والباركود يشيران إلى منتجين مختلفين؛ راجع البيانات' });
          continue;
        }
        const existing = candidates[0];
        if (row.action === 'update' && !existing) {
          batchSummary.failed += 1;
          results.push({ rowId: row.rowId, status: 'failed', message: 'لم يُعثر على منتج مطابق لتحديثه' });
          continue;
        }
        if (row.action === 'create' && existing) {
          batchSummary.failed += 1;
          results.push({ rowId: row.rowId, status: 'failed', message: 'المنتج موجود بالفعل؛ اختر تحديثه أو تخطيه' });
          continue;
        }

        const name = row.name?.trim() || row.nameAr?.trim() || '';
        if (row.action === 'create' && (!name || row.price === undefined)) {
          batchSummary.failed += 1;
          results.push({ rowId: row.rowId, status: 'failed', message: 'يلزم اسم المنتج وسعر البيع لإضافته' });
          continue;
        }
        if (row.action === 'update' && row.price === undefined && !name && !row.sku?.trim() && !row.barcode?.trim() && !row.categoryId && row.quantity === undefined) {
          batchSummary.failed += 1;
          results.push({ rowId: row.rowId, status: 'failed', message: 'لا توجد بيانات جديدة لتحديث المنتج' });
          continue;
        }
        if (row.quantity !== undefined && !branchId) {
          batchSummary.failed += 1;
          results.push({ rowId: row.rowId, status: 'failed', message: 'حدد الفرع لتحديث الكمية' });
          continue;
        }
        if (row.categoryId) {
          const category = await tx.category.findUnique({ where: { id: row.categoryId }, select: { id: true } });
          if (!category) {
            batchSummary.failed += 1;
            results.push({ rowId: row.rowId, status: 'failed', message: 'التصنيف المختار لم يعد موجودًا' });
            continue;
          }
        }

        const sku = row.sku?.trim() ? normalizeProductCode(row.sku) : undefined;
        const barcode = row.barcode?.trim() ? normalizeProductCode(row.barcode) : undefined;
        const occupiedCode = products.find((product) => product.id !== existing?.id && (
          (sku && normalizeProductCode(product.sku || '') === normalizeProductCode(sku))
          || (barcode && normalizeProductCode(product.barcode || '') === normalizeProductCode(barcode))
        ));
        if (occupiedCode) {
          batchSummary.failed += 1;
          results.push({ rowId: row.rowId, status: 'failed', message: 'SKU أو الباركود مستخدم لمنتج آخر' });
          continue;
        }

        if (row.action === 'update' && existing) {
          const updated = await tx.product.update({
            where: { id: existing.id },
            data: {
              ...(name ? { name } : {}),
              ...(row.nameAr?.trim() ? { nameAr: row.nameAr.trim() } : {}),
              ...(row.price !== undefined ? { price: row.price } : {}),
              ...(sku ? { sku } : {}),
              ...(barcode ? { barcode } : {}),
              ...(row.categoryId ? { categoryId: row.categoryId } : {}),
            },
          });
          if (row.quantity !== undefined && branchId) {
            await tx.inventory.upsert({
              where: { productId_branchId: { productId: existing.id, branchId } },
              create: { productId: existing.id, branchId, quantity: row.quantity, minStock: existing.minStock },
              update: { quantity: body.stockMode === 'add' ? { increment: row.quantity } : row.quantity },
            });
          }
          const mapIndex = products.findIndex((product) => product.id === existing.id);
          if (mapIndex >= 0) products[mapIndex] = { ...products[mapIndex], ...updated };
          batchSummary.updated += 1;
          results.push({ rowId: row.rowId, status: 'updated', productId: existing.id, message: 'تم تحديث المنتج والمخزون حسب اختيارك' });
          continue;
        }

        const createdProduct = await tx.product.create({
          data: {
            name,
            nameAr: row.nameAr?.trim() || null,
            sku: sku || null,
            barcode: barcode || null,
            price: row.price!,
            categoryId: row.categoryId || null,
          },
        });
        if (branchRows.length) {
          await tx.inventory.createMany({
            data: branchRows.map((targetBranch) => ({
              productId: createdProduct.id,
              branchId: targetBranch.id,
              quantity: targetBranch.id === branchId ? row.quantity ?? 0 : 0,
              minStock: createdProduct.minStock,
            })),
            skipDuplicates: true,
          });
        }
        products.push(createdProduct);
        batchSummary.created += 1;
        results.push({ rowId: row.rowId, status: 'created', productId: createdProduct.id, message: 'تمت إضافة المنتج' });
      }

      await tx.auditLog.create({
        data: {
          userId: dbUser.id,
          action: 'IMPORT',
          entity: 'product_import_batch',
          entityId: body.batchId,
          metadata: {
            fileName: body.fileName || null,
            branchId: branchId || null,
            stockMode: body.stockMode,
            summary: batchSummary,
          },
        },
      });

      return { batchId: body.batchId, alreadyProcessed: false, summary: batchSummary, items: results };
    }, { maxWait: 10000, timeout: 60000 });

    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
