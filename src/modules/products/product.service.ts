import { prisma } from '../../config/db';
import { generateDocumentNumber } from '../../services/documentSequence.service';
import { InventorySyncService } from '../../services/inventorySync.service';
import { normalizeQuantityUnit } from '../../utils/unitConversion';

const ALLOWED_PRODUCT_TYPES = ['RM', 'PM', 'FG'] as const;
type ProductType = (typeof ALLOWED_PRODUCT_TYPES)[number];

const DEFAULT_UNITS = [
  { name: 'Kilogram', code: 'KG', symbol: 'kg' },
  { name: 'Gram', code: 'GM', symbol: 'g' },
  { name: 'Litre', code: 'LITRE', symbol: 'L' },
  { name: 'Millilitre', code: 'ML', symbol: 'ml' },
  { name: 'Piece', code: 'PCS', symbol: 'pcs' },
  { name: 'Box', code: 'BOX', symbol: 'box' },
  { name: 'Bag', code: 'BAG', symbol: 'bag' },
  { name: 'Pack', code: 'PACK', symbol: 'pack' }
];

export class ProductService {
  // ==========================================
  // 0. INTERNAL MASTER & LEGACY SYNC HELPERS
  // ==========================================

  private static validateProductType(rawType?: string): ProductType {
    const normalized = (rawType || 'FG').trim().toUpperCase();
    if (!ALLOWED_PRODUCT_TYPES.includes(normalized as ProductType)) {
      const err: any = new Error(
        `Invalid Product Type "${rawType}". Only RM (Raw Material), PM (Packaging Material), and FG (Finished Goods) are supported.`
      );
      err.statusCode = 400;
      throw err;
    }
    return normalized as ProductType;
  }

  private static resolveEffectivePriceFromHistory(
    fallbackPrice: number,
    histories?: Array<{ sellingPrice: any; effectiveFrom: Date; createdAt: Date }>
  ): { currentPrice: number; effectiveFrom: Date | null } {
    if (!histories || histories.length === 0) {
      return { currentPrice: Number(fallbackPrice || 0), effectiveFrom: null };
    }
    const now = new Date();
    const applicable = histories
      .filter((h) => new Date(h.effectiveFrom) <= now)
      .sort((a, b) => {
        const diff = new Date(b.effectiveFrom).getTime() - new Date(a.effectiveFrom).getTime();
        if (diff !== 0) return diff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    if (applicable.length > 0) {
      return {
        currentPrice: Number(applicable[0].sellingPrice),
        effectiveFrom: applicable[0].effectiveFrom
      };
    }

    return { currentPrice: Number(fallbackPrice || 0), effectiveFrom: null };
  }

  private static async ensureLegacyDataSynced(companyId: string) {
    // 1. Seed default units if none exist
    const unitCount = await prisma.unitMaster.count({ where: { companyId } });
    if (unitCount === 0) {
      for (const u of DEFAULT_UNITS) {
        await prisma.unitMaster.upsert({
          where: { companyId_code: { companyId, code: u.code } },
          update: {},
          create: { companyId, name: u.name, code: u.code, symbol: u.symbol, isActive: true }
        });
      }
    }

    // 2. Mirror active legacy RawMaterial rows into unified RM Product rows if not already synced
    const rawMaterials = await prisma.rawMaterial.findMany({
      where: { companyId, status: 'ACTIVE' }
    });
    if (rawMaterials.length > 0) {
      const existingProducts = await prisma.product.findMany({
        where: { companyId },
        select: { id: true, productCode: true, productName: true, productType: true }
      });

      for (const rm of rawMaterials) {
        const exists = existingProducts.some(
          (p) =>
            p.productCode.toUpperCase() === rm.materialCode.toUpperCase() ||
            (p.productType === 'RM' && p.productName.toLowerCase() === rm.name.toLowerCase())
        );
        if (!exists) {
          await prisma.product.create({
            data: {
              companyId,
              productCode: rm.materialCode,
              productName: rm.name,
              productType: 'RM',
              category: rm.category || 'Raw Materials',
              baseUnit: rm.unit || 'KG',
              purchaseUnit: rm.unit || 'KG',
              unitConversion: 1,
              productionUse: true,
              salesAllowed: false,
              productionAllowed: false,
              trackBatch: true,
              trackExpiry: false,
              status: 'ACTIVE'
            }
          });
        }
      }
    }

    // 3. Ensure distinct product categories and brands exist in CategoryMaster / BrandMaster
    const products = await prisma.product.findMany({
      where: { companyId },
      select: { category: true, brand: true }
    });

    const catNames = Array.from(new Set(products.map((p) => p.category?.trim()).filter(Boolean))) as string[];
    for (const name of catNames) {
      await prisma.productCategory.upsert({
        where: { companyId_name: { companyId, name } },
        update: {},
        create: {
          companyId,
          name,
          code: name.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() || 'CAT',
          isActive: true
        }
      });
    }

    const brandNames = Array.from(new Set(products.map((p) => p.brand?.trim()).filter(Boolean))) as string[];
    for (const name of brandNames) {
      await prisma.brandMaster.upsert({
        where: { companyId_name: { companyId, name } },
        update: {},
        create: {
          companyId,
          name,
          code: name.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() || 'BRD',
          isActive: true
        }
      });
    }
  }

  private static normalizeRecipeOutput(recipe: any) {
    if (!recipe) return null;
    return {
      id: recipe.id,
      productId: recipe.productId,
      baseQuantity: Number(recipe.baseQuantity || 1),
      baseUnit: recipe.baseUnit || 'KG',
      status: recipe.status || 'ACTIVE',
      remarks: recipe.remarks || null,
      updatedAt: recipe.updatedAt,
      items: (recipe.items || []).map((ri: any) => {
        const matProd = ri.materialProduct;
        const legacyRm = ri.rawMaterial;
        const materialType = (ri.materialType || matProd?.productType || 'RM').toUpperCase();
        return {
          id: ri.id,
          recipeId: ri.recipeId,
          materialProductId: ri.materialProductId || null,
          rawMaterialId: ri.rawMaterialId || null,
          materialType,
          materialCode: matProd?.productCode || legacyRm?.materialCode || 'MAT',
          materialName: matProd?.productName || legacyRm?.name || 'Material',
          quantity: Number(ri.quantity || 0),
          unit: ri.unit || matProd?.baseUnit || legacyRm?.unit || 'KG',
          remarks: ri.remarks || null
        };
      })
    };
  }

  // ==========================================
  // 1. CATEGORY, UNIT & BRAND MASTERS
  // ==========================================

  static async getCategories(companyId: string) {
    await this.ensureLegacyDataSynced(companyId);
    return prisma.productCategory.findMany({
      where: { companyId },
      orderBy: { name: 'asc' }
    });
  }

  static async createCategory(companyId: string, data: { name: string; code?: string; description?: string }) {
    if (!data.name?.trim()) throw new Error('Category Name is required');
    const name = data.name.trim();
    const existing = await prisma.productCategory.findUnique({
      where: { companyId_name: { companyId, name } }
    });
    if (existing) throw new Error(`Category "${name}" already exists`);

    return prisma.productCategory.create({
      data: {
        companyId,
        name,
        code: data.code?.trim().toUpperCase() || name.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase(),
        description: data.description?.trim() || null,
        isActive: true
      }
    });
  }

  static async updateCategory(id: string, companyId: string, data: { name?: string; code?: string; description?: string; isActive?: boolean }) {
    const existing = await prisma.productCategory.findFirst({ where: { id, companyId } });
    if (!existing) throw new Error('Category not found');

    return prisma.productCategory.update({
      where: { id },
      data: {
        name: data.name?.trim() || existing.name,
        code: data.code !== undefined ? data.code.trim().toUpperCase() || null : existing.code,
        description: data.description !== undefined ? data.description.trim() || null : existing.description,
        isActive: data.isActive !== undefined ? data.isActive : existing.isActive
      }
    });
  }

  static async toggleCategoryStatus(id: string, companyId: string) {
    const existing = await prisma.productCategory.findFirst({ where: { id, companyId } });
    if (!existing) throw new Error('Category not found');
    return prisma.productCategory.update({
      where: { id },
      data: { isActive: !existing.isActive }
    });
  }

  static async getUnits(companyId: string) {
    await this.ensureLegacyDataSynced(companyId);
    return prisma.unitMaster.findMany({
      where: { companyId },
      orderBy: { code: 'asc' }
    });
  }

  static async createUnit(companyId: string, data: { name: string; code: string; symbol?: string }) {
    if (!data.name?.trim() || !data.code?.trim()) throw new Error('Unit Name and Code are required');
    const code = data.code.trim().toUpperCase();
    const existing = await prisma.unitMaster.findUnique({
      where: { companyId_code: { companyId, code } }
    });
    if (existing) throw new Error(`Unit code "${code}" already exists`);

    return prisma.unitMaster.create({
      data: {
        companyId,
        name: data.name.trim(),
        code,
        symbol: data.symbol?.trim() || code.toLowerCase(),
        isActive: true
      }
    });
  }

  static async updateUnit(id: string, companyId: string, data: { name?: string; code?: string; symbol?: string; isActive?: boolean }) {
    const existing = await prisma.unitMaster.findFirst({ where: { id, companyId } });
    if (!existing) throw new Error('Unit not found');
    return prisma.unitMaster.update({
      where: { id },
      data: {
        name: data.name?.trim() || existing.name,
        code: data.code?.trim().toUpperCase() || existing.code,
        symbol: data.symbol !== undefined ? data.symbol.trim() || null : existing.symbol,
        isActive: data.isActive !== undefined ? data.isActive : existing.isActive
      }
    });
  }

  static async toggleUnitStatus(id: string, companyId: string) {
    const existing = await prisma.unitMaster.findFirst({ where: { id, companyId } });
    if (!existing) throw new Error('Unit not found');
    return prisma.unitMaster.update({
      where: { id },
      data: { isActive: !existing.isActive }
    });
  }

  static async getBrands(companyId: string) {
    await this.ensureLegacyDataSynced(companyId);
    return prisma.brandMaster.findMany({
      where: { companyId },
      orderBy: { name: 'asc' }
    });
  }

  static async createBrand(companyId: string, data: { name: string; code?: string; description?: string }) {
    if (!data.name?.trim()) throw new Error('Brand Name is required');
    const name = data.name.trim();
    const existing = await prisma.brandMaster.findUnique({
      where: { companyId_name: { companyId, name } }
    });
    if (existing) throw new Error(`Brand "${name}" already exists`);

    return prisma.brandMaster.create({
      data: {
        companyId,
        name,
        code: data.code?.trim().toUpperCase() || name.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase(),
        description: data.description?.trim() || null,
        isActive: true
      }
    });
  }

  static async updateBrand(id: string, companyId: string, data: { name?: string; code?: string; description?: string; isActive?: boolean }) {
    const existing = await prisma.brandMaster.findFirst({ where: { id, companyId } });
    if (!existing) throw new Error('Brand not found');
    return prisma.brandMaster.update({
      where: { id },
      data: {
        name: data.name?.trim() || existing.name,
        code: data.code !== undefined ? data.code.trim().toUpperCase() || null : existing.code,
        description: data.description !== undefined ? data.description.trim() || null : existing.description,
        isActive: data.isActive !== undefined ? data.isActive : existing.isActive
      }
    });
  }

  static async toggleBrandStatus(id: string, companyId: string) {
    const existing = await prisma.brandMaster.findFirst({ where: { id, companyId } });
    if (!existing) throw new Error('Brand not found');
    return prisma.brandMaster.update({
      where: { id },
      data: { isActive: !existing.isActive }
    });
  }

  // ==========================================
  // 2. PRODUCT MASTER (UNIFIED RM / PM / FG)
  // ==========================================

  static async getProducts(
    companyId: string,
    query: {
      page?: number | string;
      limit?: number | string;
      search?: string;
      productType?: string;
      category?: string;
      brand?: string;
      status?: string;
      salesAllowed?: string;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    }
  ) {
    await this.ensureLegacyDataSynced(companyId);

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(200, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = { companyId };

    if (query.productType && query.productType !== 'ALL') {
      where.productType = this.validateProductType(query.productType);
    }
    if (query.status && query.status !== 'ALL') {
      where.status = query.status;
    }
    if (query.category && query.category !== 'ALL') {
      where.category = query.category;
    }
    if (query.brand && query.brand !== 'ALL') {
      where.brand = query.brand;
    }
    if (query.salesAllowed === 'true') {
      where.productType = 'FG';
      where.salesAllowed = true;
    }
    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { productName: { contains: s } },
        { productCode: { contains: s } },
        { brand: { contains: s } },
        { category: { contains: s } },
        { barcode: { contains: s } },
        { hsnCode: { contains: s } }
      ];
    }

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';

    const [
      total,
      products,
      totalAll,
      totalRM,
      totalPM,
      totalFG,
      totalActive,
      totalInactive,
      totalCategories,
      distinctBrands
    ] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          variants: {
            orderBy: { packWeight: 'asc' },
            include: {
              sellingPriceHistories: {
                orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
                take: 10
              }
            }
          },
          recipes: {
            take: 1,
            orderBy: { updatedAt: 'desc' },
            include: {
              items: {
                include: {
                  materialProduct: {
                    select: { id: true, productCode: true, productName: true, productType: true, baseUnit: true }
                  },
                  rawMaterial: {
                    select: { id: true, materialCode: true, name: true, unit: true }
                  }
                }
              }
            }
          },
          _count: {
            select: {
              recipes: true,
              variants: true,
              leadProducts: true,
              salesOrderItems: true
            }
          }
        }
      }),
      prisma.product.count({ where: { companyId } }),
      prisma.product.count({ where: { companyId, productType: 'RM' } }),
      prisma.product.count({ where: { companyId, productType: 'PM' } }),
      prisma.product.count({ where: { companyId, productType: 'FG' } }),
      prisma.product.count({ where: { companyId, status: 'ACTIVE' } }),
      prisma.product.count({ where: { companyId, status: 'INACTIVE' } }),
      prisma.product.findMany({
        where: { companyId },
        select: { category: true },
        distinct: ['category']
      }),
      prisma.product.findMany({
        where: { companyId, brand: { not: null } },
        select: { brand: true },
        distinct: ['brand']
      })
    ]);

    const [inventoryItems, stockMap] = await Promise.all([
      prisma.item.findMany({
        where: { companyId },
        select: { id: true, itemCode: true, name: true, unit: true }
      }),
      InventorySyncService.getStockSummaryMap(prisma, companyId)
    ]);

    const enriched = products.map((p) => {
      const matchedItem = inventoryItems.find(
        (it) =>
          it.itemCode.toUpperCase().trim() === p.productCode.toUpperCase().trim() ||
          it.name.toLowerCase().trim() === p.productName.toLowerCase().trim()
      );
      const stockStats = matchedItem ? stockMap.get(matchedItem.id) : undefined;
      const activeRecipe = p.recipes[0] ? this.normalizeRecipeOutput(p.recipes[0]) : null;
      const hasRecipe = Boolean(activeRecipe && activeRecipe.items.length > 0);

      const enrichedVariants = (p.variants || []).map((v) => {
        const eff = this.resolveEffectivePriceFromHistory(Number(v.sellingPrice), v.sellingPriceHistories);
        return {
          id: v.id,
          companyId: v.companyId,
          productId: v.productId,
          packLabel: v.packLabel,
          sku: v.sku,
          packWeight: Number(v.packWeight),
          packUnit: v.packUnit,
          sellingPrice: eff.currentPrice,
          effectiveFrom: eff.effectiveFrom,
          isActive: v.isActive,
          createdAt: v.createdAt,
          updatedAt: v.updatedAt
        };
      });

      const activeVariants = enrichedVariants.filter((v) => v.isActive);

      return {
        id: p.id,
        companyId: p.companyId,
        productCode: p.productCode,
        productName: p.productName,
        productType: (p.productType || 'FG') as ProductType,
        brand: p.brand,
        category: p.category,
        description: p.description,
        baseUnit: p.baseUnit,
        purchaseUnit: p.purchaseUnit,
        unitConversion: Number(p.unitConversion || 1),
        packagingType: p.packagingType,
        dimensions: p.dimensions,
        hsnCode: p.hsnCode,
        gstRate: Number(p.gstRate ?? 18),
        barcode: p.barcode,
        imageUrl: p.imageUrl,
        sellingPrice: p.productType === 'FG' ? Number(p.sellingPrice || 0) : 0,
        productionUse: p.productionUse,
        salesAllowed: p.salesAllowed,
        productionAllowed: p.productionAllowed,
        shelfLifeDays: p.shelfLifeDays,
        trackBatch: p.trackBatch,
        trackExpiry: p.trackExpiry,
        status: p.status,
        itemId: matchedItem?.id || null,
        currentStock: stockStats?.totalStock || 0,
        allocatedStock: stockStats?.allocatedStock || 0,
        availableStock: stockStats?.availableStock || 0,
        hasRecipe,
        recipeStatus: hasRecipe ? 'Available' : 'Not Added',
        activeRecipe,
        variants: enrichedVariants,
        activeVariantsCount: activeVariants.length,
        _count: p._count,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt
      };
    });

    return {
      products: enriched,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      },
      metrics: {
        totalProducts: totalAll,
        totalRM,
        totalPM,
        totalFG,
        totalActive,
        totalInactive,
        categories: totalCategories.map((c) => c.category),
        brands: distinctBrands.map((b) => b.brand).filter(Boolean) as string[]
      }
    };
  }

  static async getProductById(id: string, companyId?: string) {
    const where: any = { id };
    if (companyId) where.companyId = companyId;

    const product = await prisma.product.findFirst({
      where,
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        variants: {
          orderBy: { packWeight: 'asc' },
          include: {
            sellingPriceHistories: {
              orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }]
            }
          }
        },
        recipes: {
          take: 1,
          orderBy: { updatedAt: 'desc' },
          include: {
            items: {
              include: {
                materialProduct: {
                  select: { id: true, productCode: true, productName: true, productType: true, baseUnit: true }
                },
                rawMaterial: {
                  select: { id: true, materialCode: true, name: true, unit: true }
                }
              }
            }
          }
        },
        _count: {
          select: {
            recipes: true,
            variants: true,
            leadProducts: true,
            salesOrderItems: true
          }
        }
      }
    });

    if (!product) throw new Error('Product not found');

    const activeRecipe = product.recipes[0] ? this.normalizeRecipeOutput(product.recipes[0]) : null;
    const enrichedVariants = (product.variants || []).map((v) => {
      const eff = this.resolveEffectivePriceFromHistory(Number(v.sellingPrice), v.sellingPriceHistories);
      return {
        id: v.id,
        companyId: v.companyId,
        productId: v.productId,
        packLabel: v.packLabel,
        sku: v.sku,
        packWeight: Number(v.packWeight),
        packUnit: v.packUnit,
        sellingPrice: eff.currentPrice,
        effectiveFrom: eff.effectiveFrom,
        isActive: v.isActive,
        priceHistoryCount: v.sellingPriceHistories.length,
        createdAt: v.createdAt,
        updatedAt: v.updatedAt
      };
    });

    // Lookup related stock batches via linked Inventory Item
    const matchedItem = await prisma.item.findFirst({
      where: {
        companyId: product.companyId,
        OR: [{ itemCode: product.productCode }, { name: product.productName }]
      },
      include: {
        batches: {
          where: { isDepleted: false, quantity: { gt: 0 } },
          include: {
            warehouse: { select: { id: true, name: true, code: true } },
            variant: { select: { id: true, packLabel: true, sku: true, packUnit: true } }
          },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    return {
      id: product.id,
      companyId: product.companyId,
      productCode: product.productCode,
      productName: product.productName,
      productType: (product.productType || 'FG') as ProductType,
      brand: product.brand,
      category: product.category,
      description: product.description,
      baseUnit: product.baseUnit,
      purchaseUnit: product.purchaseUnit,
      unitConversion: Number(product.unitConversion || 1),
      packagingType: product.packagingType,
      dimensions: product.dimensions,
      hsnCode: product.hsnCode,
      gstRate: Number(product.gstRate ?? 18),
      barcode: product.barcode,
      imageUrl: product.imageUrl,
      sellingPrice: product.productType === 'FG' ? Number(product.sellingPrice || 0) : 0,
      productionUse: product.productionUse,
      salesAllowed: product.salesAllowed,
      productionAllowed: product.productionAllowed,
      shelfLifeDays: product.shelfLifeDays,
      trackBatch: product.trackBatch,
      trackExpiry: product.trackExpiry,
      status: product.status,
      hasRecipe: Boolean(activeRecipe && activeRecipe.items.length > 0),
      recipeStatus: activeRecipe && activeRecipe.items.length > 0 ? 'Available' : 'Not Added',
      activeRecipe,
      recipes: activeRecipe ? [activeRecipe] : [],
      variants: enrichedVariants,
      batches: (matchedItem?.batches || []).map((b) => ({
        id: b.id,
        batchNumber: b.batchNumber,
        variantId: b.variantId,
        sku: b.variant?.sku || null,
        packLabel: b.variant?.packLabel || null,
        warehouseName: b.warehouse?.name || 'Warehouse',
        quantity: Number(b.quantity),
        allocatedQuantity: Number(b.allocatedQuantity),
        availableQuantity: Math.max(0, Number(b.quantity) - Number(b.allocatedQuantity)),
        manufacturingDate: b.manufacturingDate,
        expiryDate: b.expiryDate
      })),
      _count: product._count,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt
    };
  }

  static async createProduct(
    companyId: string,
    userId: string,
    data: {
      productName: string;
      productType?: string;
      brand?: string;
      category?: string;
      description?: string;
      baseUnit?: string;
      purchaseUnit?: string;
      unitConversion?: number | string;
      packagingType?: string;
      dimensions?: string;
      hsnCode?: string;
      gstRate?: number | string;
      barcode?: string;
      imageUrl?: string;
      sellingPrice?: number | string;
      productionUse?: boolean;
      salesAllowed?: boolean;
      productionAllowed?: boolean;
      shelfLifeDays?: number | string;
      trackBatch?: boolean;
      trackExpiry?: boolean;
      status?: string;
      productCode?: string;
    }
  ) {
    if (!data.productName?.trim()) {
      throw new Error('Product Name is required');
    }

    const productType = this.validateProductType(data.productType);

    const existing = await prisma.product.findFirst({
      where: { companyId, productName: data.productName.trim() }
    });
    if (existing) {
      throw new Error(`A product with the name "${data.productName.trim()}" already exists`);
    }

    const seqPrefix = productType === 'RM' ? 'RM' : productType === 'PM' ? 'PM' : 'FG';
    const seqType = productType === 'RM' ? 'ITEM_RAW' : productType === 'PM' ? 'ITEM_PACK' : 'PRODUCT';
    const productCode =
      data.productCode?.trim().toUpperCase() ||
      (await generateDocumentNumber(companyId, seqType, seqPrefix));

    const categoryName = data.category?.trim() || (productType === 'RM' ? 'Raw Materials' : productType === 'PM' ? 'Packaging Materials' : 'General');
    const brandName = data.brand?.trim() || null;

    return prisma.$transaction(async (tx) => {
      await tx.productCategory.upsert({
        where: { companyId_name: { companyId, name: categoryName } },
        update: {},
        create: {
          companyId,
          name: categoryName,
          code: categoryName.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() || 'CAT',
          isActive: true
        }
      });

      if (brandName) {
        await tx.brandMaster.upsert({
          where: { companyId_name: { companyId, name: brandName } },
          update: {},
          create: {
            companyId,
            name: brandName,
            code: brandName.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() || 'BRD',
            isActive: true
          }
        });
      }

      const created = await tx.product.create({
        data: {
          companyId,
          productCode,
          productName: data.productName.trim(),
          productType,
          brand: brandName,
          category: categoryName,
          description: data.description?.trim() || null,
          baseUnit: data.baseUnit?.trim().toUpperCase() || 'KG',
          purchaseUnit: productType === 'RM' ? (data.purchaseUnit?.trim().toUpperCase() || data.baseUnit?.trim().toUpperCase() || 'KG') : null,
          unitConversion: productType === 'RM' ? Math.max(0.0001, Number(data.unitConversion || 1)) : 1,
          packagingType: productType === 'PM' ? (data.packagingType?.trim() || 'POUCH') : null,
          dimensions: productType === 'PM' ? (data.dimensions?.trim() || null) : null,
          hsnCode: data.hsnCode?.trim() || null,
          gstRate: data.gstRate !== undefined && data.gstRate !== '' ? Number(data.gstRate) : 18,
          barcode: data.barcode?.trim() || null,
          imageUrl: data.imageUrl?.trim() || null,
          sellingPrice: productType === 'FG' && data.sellingPrice !== undefined && data.sellingPrice !== '' ? Number(data.sellingPrice) : 0,
          productionUse: productType === 'FG' ? false : data.productionUse !== undefined ? Boolean(data.productionUse) : true,
          salesAllowed: productType === 'FG' ? (data.salesAllowed !== undefined ? Boolean(data.salesAllowed) : true) : false,
          productionAllowed: productType === 'FG' ? (data.productionAllowed !== undefined ? Boolean(data.productionAllowed) : true) : false,
          shelfLifeDays: productType === 'FG' && data.shelfLifeDays ? Number(data.shelfLifeDays) : null,
          trackBatch: data.trackBatch !== undefined ? Boolean(data.trackBatch) : true,
          trackExpiry: productType === 'PM' ? false : data.trackExpiry !== undefined ? Boolean(data.trackExpiry) : false,
          status: data.status || 'ACTIVE',
          createdById: userId
        }
      });

      await InventorySyncService.ensureItemForProduct(tx, companyId, {
        productId: created.id,
        productCode: created.productCode,
        productName: created.productName,
        unit: created.baseUnit,
        sellingPrice: Number(created.sellingPrice || 0)
      });

      // Keep legacy RawMaterial table synchronized if RM product created
      if (productType === 'RM') {
        await tx.rawMaterial.upsert({
          where: { companyId_name: { companyId, name: created.productName } },
          update: { unit: created.baseUnit, category: categoryName, status: created.status },
          create: {
            companyId,
            materialCode: created.productCode,
            name: created.productName,
            category: categoryName,
            unit: created.baseUnit,
            standardCost: 0,
            status: created.status
          }
        });
      }

      return created;
    });
  }

  static async updateProduct(id: string, companyId: string, data: any) {
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing || existing.companyId !== companyId) {
      throw new Error('Product not found');
    }

    const nextType = data.productType ? this.validateProductType(data.productType) : (existing.productType as ProductType);

    if (data.productName && data.productName.trim() !== existing.productName) {
      const duplicate = await prisma.product.findFirst({
        where: { companyId, id: { not: id }, productName: data.productName.trim() }
      });
      if (duplicate) {
        throw new Error(`A product with the name "${data.productName.trim()}" already exists`);
      }
    }

    const categoryName = data.category?.trim() || existing.category;
    const brandName = data.brand !== undefined ? (data.brand?.trim() || null) : existing.brand;

    return prisma.$transaction(async (tx) => {
      await tx.productCategory.upsert({
        where: { companyId_name: { companyId, name: categoryName } },
        update: {},
        create: {
          companyId,
          name: categoryName,
          code: categoryName.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() || 'CAT',
          isActive: true
        }
      });

      if (brandName) {
        await tx.brandMaster.upsert({
          where: { companyId_name: { companyId, name: brandName } },
          update: {},
          create: {
            companyId,
            name: brandName,
            code: brandName.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() || 'BRD',
            isActive: true
          }
        });
      }

      const updated = await tx.product.update({
        where: { id },
        data: {
          productName: data.productName?.trim() || existing.productName,
          productType: nextType,
          brand: brandName,
          category: categoryName,
          description: data.description !== undefined ? data.description : existing.description,
          baseUnit: data.baseUnit ? data.baseUnit.trim().toUpperCase() : existing.baseUnit,
          purchaseUnit: nextType === 'RM' ? (data.purchaseUnit !== undefined ? data.purchaseUnit?.trim().toUpperCase() || existing.baseUnit : existing.purchaseUnit) : null,
          unitConversion: nextType === 'RM' ? (data.unitConversion !== undefined ? Math.max(0.0001, Number(data.unitConversion)) : existing.unitConversion) : 1,
          packagingType: nextType === 'PM' ? (data.packagingType !== undefined ? data.packagingType : existing.packagingType) : null,
          dimensions: nextType === 'PM' ? (data.dimensions !== undefined ? data.dimensions : existing.dimensions) : null,
          hsnCode: data.hsnCode !== undefined ? data.hsnCode?.trim() || null : existing.hsnCode,
          gstRate: data.gstRate !== undefined ? Number(data.gstRate) : existing.gstRate,
          barcode: data.barcode !== undefined ? data.barcode?.trim() || null : existing.barcode,
          imageUrl: data.imageUrl !== undefined ? data.imageUrl?.trim() || null : existing.imageUrl,
          sellingPrice: nextType === 'FG' ? (data.sellingPrice !== undefined ? Number(data.sellingPrice) : existing.sellingPrice) : 0,
          productionUse: data.productionUse !== undefined ? Boolean(data.productionUse) : existing.productionUse,
          salesAllowed: nextType === 'FG' ? (data.salesAllowed !== undefined ? Boolean(data.salesAllowed) : existing.salesAllowed) : false,
          productionAllowed: nextType === 'FG' ? (data.productionAllowed !== undefined ? Boolean(data.productionAllowed) : existing.productionAllowed) : false,
          shelfLifeDays: nextType === 'FG' ? (data.shelfLifeDays !== undefined ? (data.shelfLifeDays ? Number(data.shelfLifeDays) : null) : existing.shelfLifeDays) : null,
          trackBatch: data.trackBatch !== undefined ? Boolean(data.trackBatch) : existing.trackBatch,
          trackExpiry: nextType === 'PM' ? false : data.trackExpiry !== undefined ? Boolean(data.trackExpiry) : existing.trackExpiry,
          status: data.status || existing.status
        }
      });

      await InventorySyncService.ensureItemForProduct(tx, companyId, {
        productId: updated.id,
        productCode: updated.productCode,
        productName: updated.productName,
        unit: updated.baseUnit,
        sellingPrice: Number(updated.sellingPrice || 0)
      });

      return updated;
    });
  }

  static async updateProductStatus(id: string, companyId: string, status: string) {
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing || existing.companyId !== companyId) {
      throw new Error('Product not found');
    }
    return prisma.product.update({ where: { id }, data: { status } });
  }

  static async deleteProduct(id: string, companyId: string) {
    const existing = await prisma.product.findUnique({
      where: { id },
      include: { _count: { select: { salesOrderItems: true, leadProducts: true } } }
    });
    if (!existing || existing.companyId !== companyId) {
      throw new Error('Product not found');
    }
    if (existing._count.salesOrderItems > 0) {
      throw new Error('Cannot delete this product because it is linked to existing Sales Orders.');
    }

    await prisma.leadProduct.deleteMany({ where: { productId: id } });
    await prisma.productRecipeItem.deleteMany({ where: { recipe: { productId: id } } });
    await prisma.productRecipe.deleteMany({ where: { productId: id } });

    return prisma.product.delete({ where: { id } });
  }

  // ==========================================
  // 3. PACK SIZE / SKU MANAGEMENT (FG ONLY)
  // ==========================================

  static async getAllSkus(companyId: string, query: { productId?: string; search?: string; status?: string }) {
    const where: any = {
      companyId,
      product: { productType: 'FG' }
    };
    if (query.productId && query.productId !== 'ALL') {
      where.productId = query.productId;
    }
    if (query.status === 'ACTIVE') where.isActive = true;
    else if (query.status === 'INACTIVE') where.isActive = false;

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { packLabel: { contains: s } },
        { sku: { contains: s } },
        { product: { productName: { contains: s } } },
        { product: { productCode: { contains: s } } }
      ];
    }

    const variants = await prisma.productVariant.findMany({
      where,
      include: {
        product: {
          select: { id: true, productCode: true, productName: true, brand: true, category: true, baseUnit: true }
        },
        sellingPriceHistories: {
          orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
          take: 5
        }
      },
      orderBy: [{ product: { productName: 'asc' } }, { packWeight: 'asc' }]
    });

    return variants.map((v) => {
      const eff = this.resolveEffectivePriceFromHistory(Number(v.sellingPrice), v.sellingPriceHistories);
      return {
        id: v.id,
        companyId: v.companyId,
        productId: v.productId,
        productName: v.product.productName,
        productCode: v.product.productCode,
        brand: v.product.brand,
        category: v.product.category,
        baseUnit: v.product.baseUnit,
        packLabel: v.packLabel,
        sku: v.sku,
        packWeight: Number(v.packWeight),
        packUnit: v.packUnit,
        sellingPrice: eff.currentPrice,
        effectiveFrom: eff.effectiveFrom,
        isActive: v.isActive,
        createdAt: v.createdAt,
        updatedAt: v.updatedAt
      };
    });
  }

  private static resolvePackInput(
    productBaseUnit: string,
    data: {
      packLabel: string;
      sku?: string;
      packWeight?: number | string;
      weightValue?: number | string;
      weightUnit?: string;
      packUnit?: string;
      sellingPrice?: number | string;
    }
  ) {
    if (!data.packLabel?.trim()) {
      const err: any = new Error('Pack Size label is required (e.g. 200 GM, 500 GM, 1 KG)');
      err.statusCode = 400;
      throw err;
    }
    if (!data.sku?.trim()) {
      const err: any = new Error('Unique SKU Code is required (e.g. TUR-200)');
      err.statusCode = 400;
      throw err;
    }

    const packWeight =
      data.packWeight !== undefined && Number(data.packWeight) > 0
        ? Number(data.packWeight)
        : normalizeQuantityUnit(data.weightValue || 0, data.weightUnit || productBaseUnit, productBaseUnit);

    if (!packWeight || packWeight <= 0) {
      const err: any = new Error('Pack weight must be greater than 0');
      err.statusCode = 400;
      throw err;
    }

    if (data.sellingPrice === undefined || data.sellingPrice === '' || Number(data.sellingPrice) < 0) {
      const err: any = new Error('Selling Price is required and cannot be negative');
      err.statusCode = 400;
      throw err;
    }

    return {
      packLabel: data.packLabel.trim(),
      sku: data.sku.trim().toUpperCase(),
      packWeight: Math.round(packWeight * 10000) / 10000,
      packUnit: (data.packUnit || 'PACK').trim().toUpperCase(),
      packagingCost: 0,
      sellingPrice: Math.max(0, Number(data.sellingPrice)),
      isCustomPrice: true
    };
  }

  static async createProductVariant(productId: string, companyId: string, data: any, userId?: string) {
    const product = await prisma.product.findFirst({ where: { id: productId, companyId } });
    if (!product) throw new Error('Product not found');
    if (product.productType !== 'FG') {
      throw new Error('Pack sizes & SKUs can only be configured for Finished Goods (FG) products');
    }

    const payload = this.resolvePackInput(product.baseUnit, data);

    const dupSku = await prisma.productVariant.findFirst({
      where: { companyId, sku: payload.sku }
    });
    if (dupSku) {
      throw new Error(`SKU code "${payload.sku}" already exists. Every pack size must have a unique SKU code.`);
    }

    return prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.create({
        data: {
          companyId,
          productId,
          ...payload,
          isActive: data.isActive !== undefined ? Boolean(data.isActive) : true
        }
      });

      await tx.sellingPriceHistory.create({
        data: {
          companyId,
          productId,
          variantId: variant.id,
          sellingPrice: payload.sellingPrice,
          effectiveFrom: data.effectiveFrom ? new Date(data.effectiveFrom) : new Date(),
          notes: 'Initial SKU selling price',
          createdById: userId || null
        }
      });

      return variant;
    });
  }

  static async updateProductVariant(productId: string, variantId: string, companyId: string, data: any) {
    const [product, existing] = await Promise.all([
      prisma.product.findFirst({ where: { id: productId, companyId } }),
      prisma.productVariant.findFirst({ where: { id: variantId, productId, companyId } })
    ]);
    if (!product || !existing) throw new Error('Pack SKU not found');

    const payload = this.resolvePackInput(product.baseUnit, {
      packLabel: data.packLabel ?? existing.packLabel,
      sku: data.sku ?? existing.sku,
      packWeight: data.packWeight ?? existing.packWeight,
      weightValue: data.weightValue,
      weightUnit: data.weightUnit,
      packUnit: data.packUnit ?? existing.packUnit,
      sellingPrice: data.sellingPrice !== undefined ? data.sellingPrice : existing.sellingPrice
    });

    const dupSku = await prisma.productVariant.findFirst({
      where: { companyId, sku: payload.sku, id: { not: variantId } }
    });
    if (dupSku) {
      throw new Error(`SKU code "${payload.sku}" is already used by another pack size.`);
    }

    return prisma.productVariant.update({
      where: { id: variantId },
      data: {
        ...payload,
        isActive: data.isActive !== undefined ? Boolean(data.isActive) : existing.isActive
      }
    });
  }

  static async toggleVariantStatus(productId: string, variantId: string, companyId: string) {
    const existing = await prisma.productVariant.findFirst({
      where: { id: variantId, productId, companyId }
    });
    if (!existing) throw new Error('Pack SKU not found');
    return prisma.productVariant.update({
      where: { id: variantId },
      data: { isActive: !existing.isActive }
    });
  }

  static async deleteProductVariant(productId: string, variantId: string, companyId: string) {
    const existing = await prisma.productVariant.findFirst({
      where: { id: variantId, productId, companyId },
      include: { _count: { select: { salesOrderItems: true } } }
    });
    if (!existing) throw new Error('Pack SKU not found');

    if (existing._count.salesOrderItems > 0) {
      return prisma.productVariant.update({
        where: { id: variantId },
        data: { isActive: false }
      });
    }
    return prisma.productVariant.delete({ where: { id: variantId } });
  }

  // ==========================================
  // 4. SELLING PRICE MANAGEMENT (FG SKUs ONLY)
  // ==========================================

  static async getSellingPrices(companyId: string, query: { productId?: string; search?: string }) {
    const where: any = {
      companyId,
      product: { productType: 'FG' }
    };
    if (query.productId && query.productId !== 'ALL') {
      where.productId = query.productId;
    }
    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { sku: { contains: s } },
        { packLabel: { contains: s } },
        { product: { productName: { contains: s } } },
        { product: { productCode: { contains: s } } }
      ];
    }

    const variants = await prisma.productVariant.findMany({
      where,
      include: {
        product: {
          select: { id: true, productCode: true, productName: true, brand: true, baseUnit: true }
        },
        sellingPriceHistories: {
          orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }]
        }
      },
      orderBy: [{ product: { productName: 'asc' } }, { packWeight: 'asc' }]
    });

    return variants.map((v) => {
      const eff = this.resolveEffectivePriceFromHistory(Number(v.sellingPrice), v.sellingPriceHistories);
      return {
        variantId: v.id,
        productId: v.productId,
        productName: v.product.productName,
        productCode: v.product.productCode,
        brand: v.product.brand,
        packLabel: v.packLabel,
        sku: v.sku || 'N/A',
        packUnit: v.packUnit,
        isActive: v.isActive,
        currentSellingPrice: eff.currentPrice,
        effectiveFrom: eff.effectiveFrom,
        history: v.sellingPriceHistories.map((h) => ({
          id: h.id,
          sellingPrice: Number(h.sellingPrice),
          effectiveFrom: h.effectiveFrom,
          notes: h.notes,
          createdAt: h.createdAt
        }))
      };
    });
  }

  static async updateSellingPrice(
    companyId: string,
    userId: string,
    data: { variantId: string; sellingPrice: number | string; effectiveFrom?: string; notes?: string }
  ) {
    if (!data.variantId) throw new Error('SKU selection is required');
    const newPrice = Number(data.sellingPrice);
    if (isNaN(newPrice) || newPrice < 0) throw new Error('Valid Selling Price is required');

    const variant = await prisma.productVariant.findFirst({
      where: { id: data.variantId, companyId },
      include: { product: true }
    });
    if (!variant) throw new Error('FG Pack SKU not found');
    if (variant.product.productType !== 'FG') {
      throw new Error('Selling prices are only maintained for Finished Goods (FG) SKUs');
    }

    const effectiveDate = data.effectiveFrom ? new Date(data.effectiveFrom) : new Date();

    return prisma.$transaction(async (tx) => {
      // Append immutable SellingPriceHistory entry (never deletes or overwrites previous history)
      const historyEntry = await tx.sellingPriceHistory.create({
        data: {
          companyId,
          productId: variant.productId,
          variantId: variant.id,
          sellingPrice: newPrice,
          effectiveFrom: effectiveDate,
          notes: data.notes?.trim() || null,
          createdById: userId
        }
      });

      const allHistories = await tx.sellingPriceHistory.findMany({
        where: { companyId, variantId: variant.id },
        orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }]
      });

      const eff = this.resolveEffectivePriceFromHistory(Number(variant.sellingPrice), allHistories);
      await tx.productVariant.update({
        where: { id: variant.id },
        data: { sellingPrice: eff.currentPrice }
      });

      return {
        historyEntry,
        currentSellingPrice: eff.currentPrice,
        effectiveFrom: eff.effectiveFrom
      };
    });
  }

  // ==========================================
  // 5. SIMPLIFIED RECIPE / BOM (NO VERSION HISTORY, NO COSTING)
  // ==========================================

  static async getAllRecipes(companyId: string) {
    const fgProducts = await prisma.product.findMany({
      where: { companyId, productType: 'FG' },
      include: {
        recipes: {
          take: 1,
          orderBy: { updatedAt: 'desc' },
          include: {
            items: {
              include: {
                materialProduct: {
                  select: { id: true, productCode: true, productName: true, productType: true, baseUnit: true }
                },
                rawMaterial: {
                  select: { id: true, materialCode: true, name: true, unit: true }
                }
              }
            }
          }
        }
      },
      orderBy: { productName: 'asc' }
    });

    return fgProducts.map((p) => ({
      productId: p.id,
      productCode: p.productCode,
      productName: p.productName,
      brand: p.brand,
      baseUnit: p.baseUnit,
      recipe: p.recipes[0] ? this.normalizeRecipeOutput(p.recipes[0]) : null
    }));
  }

  static async getProductRecipes(productId: string, companyId?: string) {
    const active = await this.getActiveRecipe(productId, companyId);
    return active ? [active] : [];
  }

  static async getActiveRecipe(productId: string, companyId?: string) {
    const where: any = { productId };
    if (companyId) where.companyId = companyId;

    const recipe = await prisma.productRecipe.findFirst({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        items: {
          include: {
            materialProduct: {
              select: { id: true, productCode: true, productName: true, productType: true, baseUnit: true }
            },
            rawMaterial: {
              select: { id: true, materialCode: true, name: true, unit: true }
            }
          }
        }
      }
    });

    return this.normalizeRecipeOutput(recipe);
  }

  static async saveRecipe(
    productId: string,
    companyId: string,
    userId: string,
    data: {
      baseQuantity?: number | string;
      baseUnit?: string;
      status?: 'DRAFT' | 'ACTIVE' | 'INACTIVE';
      remarks?: string;
      items: Array<{
        materialProductId?: string;
        rawMaterialId?: string;
        materialType?: string;
        quantity: number | string;
        unit?: string;
        remarks?: string;
      }>;
    }
  ) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { recipes: { orderBy: { updatedAt: 'desc' } } }
    });
    if (!product || product.companyId !== companyId) {
      throw new Error('Product not found');
    }
    if (product.productType !== 'FG') {
      throw new Error('Recipes / BOM can only be created for Finished Goods (FG) products');
    }
    if (!data.items || data.items.length === 0) {
      throw new Error('Recipe must contain at least one Raw Material (RM) or Packaging Material (PM)');
    }

    const baseQuantity = Number(data.baseQuantity || 1.0);
    const baseUnit = (data.baseUnit || product.baseUnit || 'KG').toUpperCase();
    const recipeStatus = data.status || 'ACTIVE';
    const existingRecipe = product.recipes[0];

    // Resolve each line item to either unified materialProductId (RM/PM) or legacy rawMaterialId
    const resolvedItems: Array<{
      materialProductId: string | null;
      rawMaterialId: string | null;
      materialType: string;
      quantity: number;
      unit: string;
      remarks?: string;
    }> = [];

    for (const item of data.items) {
      const qty = Number(item.quantity);
      if (!qty || qty <= 0) continue;

      let matProdId = item.materialProductId || null;
      let rmId = item.rawMaterialId || null;
      let matType = (item.materialType || 'RM').toUpperCase();

      if (matProdId) {
        const matProd = await prisma.product.findFirst({
          where: { id: matProdId, companyId }
        });
        if (!matProd) throw new Error('Selected material not found in Product Master');
        if (matProd.productType !== 'RM' && matProd.productType !== 'PM') {
          throw new Error(`Only Raw Materials (RM) or Packaging Materials (PM) can be used in a Recipe (${matProd.productName})`);
        }
        matType = matProd.productType;
      } else if (rmId) {
        const legacyRm = await prisma.rawMaterial.findFirst({ where: { id: rmId, companyId } });
        if (legacyRm) {
          const matchedProd = await prisma.product.findFirst({
            where: {
              companyId,
              productType: 'RM',
              OR: [{ productCode: legacyRm.materialCode }, { productName: legacyRm.name }]
            }
          });
          if (matchedProd) matProdId = matchedProd.id;
        }
      }

      if (!matProdId && !rmId) continue;

      resolvedItems.push({
        materialProductId: matProdId,
        rawMaterialId: rmId,
        materialType: matType,
        quantity: qty,
        unit: (item.unit || baseUnit).toUpperCase(),
        remarks: item.remarks?.trim() || undefined
      });
    }

    if (resolvedItems.length === 0) {
      throw new Error('Please add at least one valid RM or PM item with quantity > 0');
    }

    return prisma.$transaction(async (tx) => {
      let recipeRecord;
      if (existingRecipe) {
        recipeRecord = await tx.productRecipe.update({
          where: { id: existingRecipe.id },
          data: {
            baseQuantity,
            baseUnit,
            status: recipeStatus,
            remarks: data.remarks || null,
            totalQuantity: resolvedItems.length
          }
        });
        await tx.productRecipeItem.deleteMany({ where: { recipeId: recipeRecord.id } });
      } else {
        recipeRecord = await tx.productRecipe.create({
          data: {
            companyId,
            productId,
            recipeVersion: 1,
            baseQuantity,
            baseUnit,
            status: recipeStatus,
            remarks: data.remarks || null,
            totalQuantity: resolvedItems.length,
            createdById: userId
          }
        });
      }

      await tx.productRecipeItem.createMany({
        data: resolvedItems.map((ri) => ({
          recipeId: recipeRecord.id,
          materialProductId: ri.materialProductId,
          rawMaterialId: ri.rawMaterialId,
          materialType: ri.materialType,
          quantity: ri.quantity,
          unit: ri.unit,
          remarks: ri.remarks
        }))
      });

      const saved = await tx.productRecipe.findUnique({
        where: { id: recipeRecord.id },
        include: {
          items: {
            include: {
              materialProduct: {
                select: { id: true, productCode: true, productName: true, productType: true, baseUnit: true }
              },
              rawMaterial: {
                select: { id: true, materialCode: true, name: true, unit: true }
              }
            }
          }
        }
      });

      return this.normalizeRecipeOutput(saved);
    });
  }

  // ==========================================
  // 6. LEGACY RAW MATERIAL COMPATIBILITY HELPERS (NO COSTING)
  // ==========================================

  static async getRawMaterials(
    companyId: string,
    query?: { search?: string; page?: number | string; limit?: number | string; category?: string }
  ) {
    await this.ensureLegacyDataSynced(companyId);

    const where: any = { companyId, productType: { in: ['RM', 'PM'] }, status: 'ACTIVE' };
    if (query?.category && query.category !== 'ALL') where.category = query.category;
    if (query?.search?.trim()) {
      where.OR = [
        { productName: { contains: query.search.trim() } },
        { productCode: { contains: query.search.trim() } }
      ];
    }

    const materials = await prisma.product.findMany({
      where,
      orderBy: { productName: 'asc' },
      include: { _count: { select: { recipeMaterialItems: true } } }
    });

    const mapped = materials.map((p) => ({
      id: p.id,
      materialProductId: p.id,
      itemCode: p.productCode,
      materialCode: p.productCode,
      name: p.productName,
      productType: p.productType,
      category: { id: p.category, name: p.category },
      categoryName: p.category,
      unit: p.baseUnit,
      itemType: p.productType === 'PM' ? 'PACKAGING_MATERIAL' : 'RAW_MATERIAL',
      status: p.status,
      isActive: p.status === 'ACTIVE',
      _count: { recipeItems: p._count?.recipeMaterialItems || 0 },
      createdAt: p.createdAt
    }));

    if (!query?.page || !query?.limit) {
      return mapped;
    }

    return {
      rawMaterials: mapped,
      pagination: { total: mapped.length, page: 1, limit: mapped.length || 10, totalPages: 1 },
      metrics: {
        totalRawMaterials: mapped.length,
        categories: Array.from(new Set(mapped.map((m) => m.categoryName).filter(Boolean)))
      }
    };
  }

  static async createRawMaterial(companyId: string, data: any) {
    const created = await this.createProduct(companyId, '', {
      productName: data.name,
      productCode: data.materialCode || data.itemCode,
      productType: data.productType === 'PM' ? 'PM' : 'RM',
      category: data.category || data.categoryName || 'Raw Materials',
      baseUnit: data.unit || 'KG',
      status: 'ACTIVE'
    });

    return {
      ...created,
      id: created.id,
      name: created.productName,
      itemCode: created.productCode,
      unit: created.baseUnit,
      category: { id: created.category, name: created.category },
      isActive: true
    };
  }

  static async updateRawMaterial(id: string, companyId: string, data: any) {
    const updated = await this.updateProduct(id, companyId, {
      productName: data.name,
      baseUnit: data.unit,
      category: data.category || data.categoryName
    });
    return {
      ...updated,
      name: updated.productName,
      itemCode: updated.productCode,
      unit: updated.baseUnit,
      category: { id: updated.category, name: updated.category }
    };
  }

  static async deleteRawMaterial(id: string, companyId: string) {
    const rmLegacy = await prisma.rawMaterial.findFirst({ where: { id, companyId } });
    if (rmLegacy) {
      await prisma.rawMaterial.update({ where: { id }, data: { status: 'INACTIVE' } });
      return { action: 'DEACTIVATED', message: 'Material deactivated.' };
    }
    await this.updateProductStatus(id, companyId, 'INACTIVE');
    return { action: 'DEACTIVATED', message: 'Material marked inactive.' };
  }
}
