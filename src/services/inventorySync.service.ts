import { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../config/db';

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface EnsureItemParams {
  productId?: string | null;
  itemId?: string | null;
  productCode?: string | null;
  productName?: string | null;
  unit?: string | null;
  sellingPrice?: number | null;
}

export interface EnsureRawMaterialItemParams {
  rawMaterialId?: string | null;
  materialCode?: string | null;
  name?: string | null;
  unit?: string | null;
  standardCost?: number | null;
  category?: string | null;
}

export class InventorySyncService {
  private static async findOrCreateCategory(
    db: DbClient,
    companyId: string,
    code: string,
    name: string,
    description: string
  ) {
    let category = await db.itemCategory.findFirst({
      where: { companyId, code }
    });
    if (!category) {
      category = await db.itemCategory.findFirst({
        where: { companyId }
      });
    }
    if (!category) {
      category = await db.itemCategory.create({
        data: { companyId, code, name, description }
      });
    }
    return category;
  }

  /**
   * Resolves or creates the corresponding Inventory Item for a RawMaterial.
   */
  static async ensureItemForRawMaterial(
    db: DbClient,
    companyId: string,
    params: EnsureRawMaterialItemParams
  ) {
    let rmCode = params.materialCode?.trim() || null;
    let rmName = params.name?.trim() || null;
    let unit = params.unit?.trim().toUpperCase() || 'KG';
    let standardCost = Number(params.standardCost || 0);

    if (params.rawMaterialId) {
      const rm = await db.rawMaterial.findFirst({
        where: { id: params.rawMaterialId, companyId }
      });
      if (rm) {
        rmCode = rmCode || rm.materialCode;
        rmName = rmName || rm.name;
        unit = params.unit?.trim().toUpperCase() || rm.unit || 'KG';
        standardCost =
          params.standardCost !== undefined && params.standardCost !== null
            ? Number(params.standardCost)
            : Number(rm.standardCost || 0);
      }
    }

    if (!rmCode && !rmName) return null;

    const companyItems = await db.item.findMany({ where: { companyId } });
    const normalizedCode = rmCode?.toUpperCase().trim();
    const normalizedName = rmName?.toLowerCase().trim();

    const matched = companyItems.find((it) => {
      if (normalizedCode && it.itemCode.toUpperCase().trim() === normalizedCode) return true;
      if (normalizedName && it.name.toLowerCase().trim() === normalizedName) return true;
      return false;
    });

    if (matched) return matched;

    const category = await this.findOrCreateCategory(
      db,
      companyId,
      'RM',
      params.category?.trim() || 'Raw Materials',
      'Auto-created category for raw material items'
    );

    const fallbackCode = (rmCode || `RM-${Date.now().toString().slice(-6)}`).toUpperCase().trim();
    return db.item.create({
      data: {
        companyId,
        itemCode: fallbackCode,
        name: rmName || fallbackCode,
        itemType: 'RAW_MATERIAL',
        categoryId: category.id,
        unit,
        sellingPrice: 0,
        purchasePrice: standardCost,
        standardCost,
        minStockLevel: 0,
        reorderPoint: 0,
        trackBatch: true,
        isActive: true
      }
    });
  }
  /**
   * Resolves or creates the corresponding Inventory Item for a Product or SalesOrderItem.
   * Keeps Product (Sales/CRM) and Item (Inventory/Purchase/Dispatch) unified without duplicates.
   */
  static async ensureItemForProduct(
    db: DbClient,
    companyId: string,
    params: EnsureItemParams
  ) {
    if (params.itemId) {
      const byId = await db.item.findFirst({
        where: { id: params.itemId, companyId }
      });
      if (byId) return byId;
    }

    let prodCode = params.productCode?.trim() || null;
    let prodName = params.productName?.trim() || null;
    let unit = params.unit?.trim().toUpperCase() || 'KG';
    let sellingPrice = Number(params.sellingPrice || 0);
    let description: string | null = null;
    let productType = 'FG';
    let barcode: string | null = null;
    let hsnCode: string | null = null;
    let gstRate = 18;
    let trackBatch = true;
    let trackExpiry = false;

    if (params.productId) {
      const product = await db.product.findFirst({
        where: { id: params.productId, companyId }
      });
      if (product) {
        prodCode = prodCode || product.productCode;
        prodName = prodName || product.productName;
        unit = params.unit?.trim().toUpperCase() || product.baseUnit || 'KG';
        sellingPrice = params.sellingPrice !== undefined && params.sellingPrice !== null
          ? Number(params.sellingPrice)
          : Number(product.sellingPrice || 0);
        description = product.description || null;
        productType = (product.productType || 'FG').toUpperCase();
        barcode = product.barcode || null;
        hsnCode = product.hsnCode || null;
        gstRate = Number(product.gstRate ?? 18);
        trackBatch = product.trackBatch ?? true;
        trackExpiry = product.trackExpiry ?? false;
      }
    }

    if (!prodCode && !prodName) {
      return null;
    }

    const mappedItemType =
      productType === 'RM'
        ? 'RAW_MATERIAL'
        : productType === 'PM'
        ? 'PACKAGING_MATERIAL'
        : 'FINISHED_GOODS';

    // Match against existing company items case-insensitively
    const companyItems = await db.item.findMany({
      where: { companyId }
    });

    const normalizedCode = prodCode?.toUpperCase().trim();
    const normalizedName = prodName?.toLowerCase().trim();

    const matched = companyItems.find((it) => {
      if (normalizedCode && it.itemCode.toUpperCase().trim() === normalizedCode) return true;
      if (normalizedName && it.name.toLowerCase().trim() === normalizedName) return true;
      return false;
    });

    if (matched) {
      if (
        params.productId &&
        (matched.itemType !== mappedItemType || matched.trackBatch !== trackBatch || matched.trackExpiry !== trackExpiry)
      ) {
        return db.item.update({
          where: { id: matched.id },
          data: {
            itemType: mappedItemType,
            trackBatch,
            trackExpiry,
            barcode: barcode ?? matched.barcode,
            hsnCode: hsnCode ?? matched.hsnCode,
            gstRate
          }
        });
      }
      return matched;
    }

    const catMeta =
      productType === 'RM'
        ? { code: 'RM', name: 'Raw Materials', desc: 'Auto-created category for raw material items' }
        : productType === 'PM'
        ? { code: 'PM', name: 'Packaging Materials', desc: 'Auto-created category for packaging material items' }
        : { code: 'FG', name: 'Finished Goods', desc: 'Auto-created default category for finished products' };

    const category = await this.findOrCreateCategory(
      db,
      companyId,
      catMeta.code,
      catMeta.name,
      catMeta.desc
    );

    const fallbackCode = (prodCode || `SKU-${Date.now().toString().slice(-6)}`).toUpperCase().trim();
    const finalName = prodName || fallbackCode;

    return db.item.create({
      data: {
        companyId,
        itemCode: fallbackCode,
        name: finalName,
        description,
        itemType: mappedItemType,
        categoryId: category.id,
        unit,
        hsnCode,
        gstRate,
        barcode,
        sellingPrice,
        purchasePrice: 0,
        standardCost: 0,
        minStockLevel: 0,
        reorderPoint: 0,
        trackBatch,
        trackExpiry,
        isActive: true
      }
    });
  }

  /**
   * Computes currentStock, allocatedStock, and availableStock per itemId from non-depleted batches.
   */
  static async getStockSummaryMap(db: DbClient, companyId: string, itemIds?: string[]) {
    const where: any = { companyId, isDepleted: false };
    if (itemIds && itemIds.length > 0) {
      where.itemId = { in: itemIds };
    }

    const batches = await db.stockBatch.findMany({
      where,
      include: {
        warehouse: { select: { id: true, name: true, code: true } },
        variant: { select: { id: true, packLabel: true, sku: true, packUnit: true, packWeight: true } }
      },
      orderBy: { createdAt: 'asc' }
    });

    const map = new Map<
      string,
      {
        totalStock: number;
        allocatedStock: number;
        availableStock: number;
        batches: typeof batches;
      }
    >();

    for (const b of batches) {
      const entry = map.get(b.itemId) || {
        totalStock: 0,
        allocatedStock: 0,
        availableStock: 0,
        batches: []
      };
      const qty = Number(b.quantity || 0);
      const alloc = Number(b.allocatedQuantity || 0);
      entry.totalStock += qty;
      entry.allocatedStock += alloc;
      entry.availableStock = Math.max(0, entry.totalStock - entry.allocatedStock);
      entry.batches.push(b);
      map.set(b.itemId, entry);
    }

    return map;
  }

  /**
   * Backfills Inventory Items for all existing Products and links existing SalesOrderItems.
   */
  static async syncAllProductsAndOrderItems(companyId: string) {
    const products = await prisma.product.findMany({ where: { companyId } });
    const productToItemMap = new Map<string, string>();

    for (const p of products) {
      const item = await this.ensureItemForProduct(prisma, companyId, {
        productId: p.id,
        productCode: p.productCode,
        productName: p.productName,
        unit: p.baseUnit,
        sellingPrice: Number(p.sellingPrice || 0)
      });
      if (item) {
        productToItemMap.set(p.id, item.id);
      }
    }

    const unlinkedOrderItems = await prisma.salesOrderItem.findMany({
      where: {
        salesOrder: { companyId },
        itemId: null,
        productId: { not: null }
      }
    });

    for (const soi of unlinkedOrderItems) {
      if (!soi.productId) continue;
      let resolvedItemId = productToItemMap.get(soi.productId);
      if (!resolvedItemId) {
        const item = await this.ensureItemForProduct(prisma, companyId, {
          productId: soi.productId,
          productCode: soi.productCodeSnapshot,
          productName: soi.productNameSnapshot,
          unit: soi.unit,
          sellingPrice: Number(soi.unitRate || 0)
        });
        resolvedItemId = item?.id;
      }
      if (resolvedItemId) {
        await prisma.salesOrderItem.update({
          where: { id: soi.id },
          data: { itemId: resolvedItemId }
        });
      }
    }

    return { syncedProducts: products.length, linkedOrderItems: unlinkedOrderItems.length };
  }
}
