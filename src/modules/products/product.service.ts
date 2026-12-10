import { prisma } from '../../config/db';
import { generateDocumentNumber } from '../../services/documentSequence.service';
import { InventorySyncService } from '../../services/inventorySync.service';
import { normalizeQuantityUnit } from '../../utils/unitConversion';

export class ProductService {
  // ==========================================
  // 1. PRODUCTS LISTING & CRUD
  // ==========================================

  private static computeRecipeCostPerBase(activeRecipe: any): number {
    if (!activeRecipe || !activeRecipe.items) return 0;
    const baseQty = Number(activeRecipe.baseQuantity) || 1;
    let totalCost = 0;
    for (const it of activeRecipe.items) {
      const rmUnit = (it.rawMaterial?.unit || 'KG').toUpperCase();
      const effectiveQty = normalizeQuantityUnit(it.quantity, it.unit || 'KG', rmUnit);
      totalCost += effectiveQty * (Number(it.rawMaterial?.standardCost) || 0);
    }
    return Number((totalCost / baseQty).toFixed(2));
  }

  private static enrichVariant(v: any, baseSellingPrice: number, rawMaterialCost: number) {
    const packWeight = Number(v.packWeight) || 0;
    const packagingCost = Number(v.packagingCost) || 0;
    const sellingPrice = Number(v.sellingPrice) || 0;
    const autoSellingPrice = Number((packWeight * baseSellingPrice + packagingCost).toFixed(2));
    const materialCost = Number((packWeight * rawMaterialCost).toFixed(2));
    const totalPackCost = Number((materialCost + packagingCost).toFixed(2));
    const packMargin = Number((sellingPrice - totalPackCost).toFixed(2));
    const packMarginPct = sellingPrice > 0 ? Number(((packMargin / sellingPrice) * 100).toFixed(1)) : 0;

    return {
      ...v,
      packWeight,
      packagingCost,
      sellingPrice,
      autoSellingPrice,
      materialCost,
      totalPackCost,
      packMargin,
      packMarginPct
    };
  }

  static async getProducts(
    companyId: string,
    query: {
      page?: number | string;
      limit?: number | string;
      search?: string;
      category?: string;
      brand?: string;
      status?: string;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    }
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = { companyId };

    if (query.status && query.status !== 'ALL') {
      where.status = query.status;
    }
    if (query.category && query.category !== 'ALL') {
      where.category = query.category;
    }
    if (query.brand && query.brand !== 'ALL') {
      where.brand = query.brand;
    }
    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { productName: { contains: s } },
        { productCode: { contains: s } },
        { brand: { contains: s } },
        { category: { contains: s } },
        { description: { contains: s } }
      ];
    }

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';

    const [total, products, totalActive, totalInactive, totalCategories, distinctBrands] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          variants: {
            where: { isActive: true },
            orderBy: { packWeight: 'asc' }
          },
          recipes: {
            orderBy: { recipeVersion: 'desc' },
            take: 1,
            select: {
              id: true,
              recipeVersion: true,
              status: true,
              baseQuantity: true,
              baseUnit: true,
              totalQuantity: true,
              items: {
                select: {
                  id: true,
                  quantity: true,
                  unit: true,
                  rawMaterial: {
                    select: {
                      id: true,
                      name: true,
                      unit: true,
                      standardCost: true
                    }
                  }
                }
              },
              _count: { select: { items: true } }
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

    // Fetch matching inventory items and stock batches to expose real-time stock on catalog products
    const [inventoryItems, stockMap] = await Promise.all([
      prisma.item.findMany({
        where: { companyId },
        select: { id: true, itemCode: true, name: true, unit: true, standardCost: true }
      }),
      InventorySyncService.getStockSummaryMap(prisma, companyId)
    ]);

    // Enriched with Recipe Status, Formulation Cost, Variants, and Live Inventory Stock
    const enriched = products.map((p) => {
      const activeRecipe = p.recipes.find((r) => r.status === 'ACTIVE') || p.recipes[0];
      const hasRecipe = p.recipes.length > 0;

      const matchedItem = inventoryItems.find(
        (it) =>
          it.itemCode.toUpperCase().trim() === p.productCode.toUpperCase().trim() ||
          it.name.toLowerCase().trim() === p.productName.toLowerCase().trim()
      );
      const stockStats = matchedItem ? stockMap.get(matchedItem.id) : undefined;

      const rawMaterialCost = this.computeRecipeCostPerBase(activeRecipe);
      const sellingPrice = Number(p.sellingPrice) || 0;
      const margin = Number((sellingPrice - rawMaterialCost).toFixed(2));
      const marginPct = sellingPrice > 0 ? Number(((margin / sellingPrice) * 100).toFixed(1)) : 0;

      return {
        ...p,
        itemId: matchedItem?.id || null,
        currentStock: stockStats?.totalStock || 0,
        allocatedStock: stockStats?.allocatedStock || 0,
        availableStock: stockStats?.availableStock || 0,
        sellingPrice,
        rawMaterialCost,
        margin,
        marginPct,
        hasRecipe,
        recipeStatus: hasRecipe
          ? activeRecipe?.status === 'ACTIVE'
            ? 'Available'
            : 'Draft'
          : 'Not Added',
        activeRecipe,
        variants: (p.variants || []).map((v) => this.enrichVariant(v, sellingPrice, rawMaterialCost))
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
        totalProducts: total,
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
          where: { isActive: true },
          orderBy: { packWeight: 'asc' }
        },
        recipes: {
          orderBy: { recipeVersion: 'desc' },
          include: {
            items: {
              include: {
                rawMaterial: {
                  select: {
                    id: true,
                    materialCode: true,
                    name: true,
                    unit: true,
                    category: true,
                    standardCost: true
                  }
                }
              }
            }
          }
        },
        _count: {
          select: {
            leadProducts: true,
            salesOrderItems: true
          }
        }
      }
    });

    if (!product) throw new Error('Product not found');

    const activeRecipe = product.recipes.find((r) => r.status === 'ACTIVE') || product.recipes[0] || null;
    const rawMaterialCost = this.computeRecipeCostPerBase(activeRecipe);
    const sellingPrice = Number(product.sellingPrice) || 0;
    const margin = Number((sellingPrice - rawMaterialCost).toFixed(2));
    const marginPct = sellingPrice > 0 ? Number(((margin / sellingPrice) * 100).toFixed(1)) : 0;

    return {
      ...product,
      sellingPrice,
      rawMaterialCost,
      margin,
      marginPct,
      hasRecipe: product.recipes.length > 0,
      recipeStatus: product.recipes.length > 0
        ? activeRecipe?.status === 'ACTIVE'
          ? 'Available'
          : 'Draft'
        : 'Not Added',
      activeRecipe,
      variants: (product.variants || []).map((v) => this.enrichVariant(v, sellingPrice, rawMaterialCost))
    };
  }

  static async createProduct(
    companyId: string,
    userId: string,
    data: {
      productName: string;
      brand?: string;
      category?: string;
      description?: string;
      baseUnit?: string;
      sellingPrice?: number | string;
      status?: string;
      productCode?: string;
    }
  ) {
    if (!data.productName?.trim()) {
      throw new Error('Product Name is required');
    }

    // Check duplicate name within company
    const existing = await prisma.product.findFirst({
      where: {
        companyId,
        productName: data.productName.trim()
      }
    });
    if (existing) {
      throw new Error(`A product with the name "${data.productName.trim()}" already exists`);
    }

    const productCode =
      data.productCode?.trim() ||
      (await generateDocumentNumber(companyId, 'PRODUCT', 'PRD'));

    return prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          companyId,
          productCode,
          productName: data.productName.trim(),
          brand: data.brand?.trim() || null,
          category: data.category?.trim() || 'General',
          description: data.description?.trim(),
          baseUnit: data.baseUnit?.trim().toUpperCase() || 'KG',
          sellingPrice: data.sellingPrice !== undefined && data.sellingPrice !== null ? Number(data.sellingPrice) : 0,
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

      return created;
    });
  }

  static async updateProduct(
    id: string,
    companyId: string,
    data: {
      productName?: string;
      brand?: string;
      category?: string;
      description?: string;
      baseUnit?: string;
      sellingPrice?: number | string;
      status?: string;
    }
  ) {
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing || existing.companyId !== companyId) {
      throw new Error('Product not found');
    }

    if (data.productName && data.productName.trim() !== existing.productName) {
      const duplicate = await prisma.product.findFirst({
        where: {
          companyId,
          id: { not: id },
          productName: data.productName.trim()
        }
      });
      if (duplicate) {
        throw new Error(`A product with the name "${data.productName.trim()}" already exists`);
      }
    }

    const newBasePrice =
      data.sellingPrice !== undefined ? Number(data.sellingPrice) : Number(existing.sellingPrice);

    return prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: {
          productName: data.productName?.trim() || existing.productName,
          brand: data.brand !== undefined ? data.brand?.trim() || null : existing.brand,
          category: data.category?.trim() || existing.category,
          description: data.description !== undefined ? data.description : existing.description,
          baseUnit: data.baseUnit ? data.baseUnit.trim().toUpperCase() : existing.baseUnit,
          sellingPrice: newBasePrice,
          status: data.status || existing.status
        }
      });

      // Recalculate auto-priced pack variants when base price changes
      if (data.sellingPrice !== undefined) {
        const autoVariants = await tx.productVariant.findMany({
          where: { productId: id, companyId, isCustomPrice: false }
        });
        for (const v of autoVariants) {
          const recalculated = Number(
            (Number(v.packWeight) * newBasePrice + Number(v.packagingCost || 0)).toFixed(2)
          );
          await tx.productVariant.update({
            where: { id: v.id },
            data: { sellingPrice: recalculated }
          });
        }
      }

      return updated;
    });
  }

  // ==========================================
  // 1B. PRODUCT PACK VARIANTS & PACKAGING COST
  // ==========================================

  private static resolvePackPricing(
    baseSellingPrice: number,
    productBaseUnit: string,
    data: {
      packLabel: string;
      sku?: string;
      packWeight?: number | string;
      weightValue?: number | string;
      weightUnit?: string;
      packUnit?: string;
      packagingCost?: number | string;
      sellingPrice?: number | string;
      isCustomPrice?: boolean;
    }
  ) {
    if (!data.packLabel?.trim()) {
      const err: any = new Error('Pack label is required (e.g. 200 GM Pouch)');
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

    const packagingCost = Math.max(0, Number(data.packagingCost || 0));
    const isCustomPrice = Boolean(data.isCustomPrice);
    const autoPrice = Number((packWeight * baseSellingPrice + packagingCost).toFixed(2));
    const sellingPrice =
      isCustomPrice && data.sellingPrice !== undefined && data.sellingPrice !== ''
        ? Math.max(0, Number(data.sellingPrice))
        : autoPrice;

    return {
      packLabel: data.packLabel.trim(),
      sku: data.sku?.trim() || null,
      packWeight: Math.round(packWeight * 10000) / 10000,
      packUnit: (data.packUnit || 'PACK').trim().toUpperCase(),
      packagingCost,
      sellingPrice,
      isCustomPrice
    };
  }

  static async createProductVariant(productId: string, companyId: string, data: any) {
    const product = await prisma.product.findFirst({ where: { id: productId, companyId } });
    if (!product) throw new Error('Product not found');

    const payload = this.resolvePackPricing(Number(product.sellingPrice || 0), product.baseUnit, data);
    return prisma.productVariant.create({
      data: {
        companyId,
        productId,
        ...payload,
        isActive: true
      }
    });
  }

  static async updateProductVariant(productId: string, variantId: string, companyId: string, data: any) {
    const [product, existing] = await Promise.all([
      prisma.product.findFirst({ where: { id: productId, companyId } }),
      prisma.productVariant.findFirst({ where: { id: variantId, productId, companyId } })
    ]);
    if (!product || !existing) throw new Error('Pack variant not found');

    const payload = this.resolvePackPricing(Number(product.sellingPrice || 0), product.baseUnit, {
      packLabel: data.packLabel ?? existing.packLabel,
      sku: data.sku !== undefined ? data.sku : existing.sku,
      packWeight: data.packWeight ?? existing.packWeight,
      weightValue: data.weightValue,
      weightUnit: data.weightUnit,
      packUnit: data.packUnit ?? existing.packUnit,
      packagingCost: data.packagingCost !== undefined ? data.packagingCost : existing.packagingCost,
      sellingPrice: data.sellingPrice !== undefined ? data.sellingPrice : existing.sellingPrice,
      isCustomPrice: data.isCustomPrice !== undefined ? data.isCustomPrice : existing.isCustomPrice
    });

    return prisma.productVariant.update({
      where: { id: variantId },
      data: payload
    });
  }

  static async deleteProductVariant(productId: string, variantId: string, companyId: string) {
    const existing = await prisma.productVariant.findFirst({
      where: { id: variantId, productId, companyId },
      include: { _count: { select: { salesOrderItems: true } } }
    });
    if (!existing) throw new Error('Pack variant not found');

    if (existing._count.salesOrderItems > 0) {
      return prisma.productVariant.update({
        where: { id: variantId },
        data: { isActive: false }
      });
    }
    return prisma.productVariant.delete({ where: { id: variantId } });
  }

  static async updateProductStatus(id: string, companyId: string, status: string) {
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing || existing.companyId !== companyId) {
      throw new Error('Product not found');
    }

    return prisma.product.update({
      where: { id },
      data: { status }
    });
  }

  static async deleteProduct(id: string, companyId: string) {
    const existing = await prisma.product.findUnique({
      where: { id },
      include: {
        _count: {
          select: { salesOrderItems: true, leadProducts: true }
        }
      }
    });
    if (!existing || existing.companyId !== companyId) {
      throw new Error('Product not found');
    }

    if (existing._count.salesOrderItems > 0) {
      throw new Error('Cannot delete this product because it is linked to confirmed Sales Orders.');
    }

    // Cascade delete linked lead products and recipes
    await prisma.leadProduct.deleteMany({ where: { productId: id } });
    await prisma.productRecipeItem.deleteMany({ where: { recipe: { productId: id } } });
    await prisma.productRecipe.deleteMany({ where: { productId: id } });

    return prisma.product.delete({
      where: { id }
    });
  }

  // ==========================================
  // 2. PRODUCT RECIPE MANAGEMENT
  // ==========================================

  static async getProductRecipes(productId: string, companyId?: string) {
    const where: any = { productId };
    if (companyId) where.companyId = companyId;

    return prisma.productRecipe.findMany({
      where,
      orderBy: { recipeVersion: 'desc' },
      include: {
        items: {
          include: {
            rawMaterial: {
              select: {
                id: true,
                materialCode: true,
                name: true,
                unit: true,
                category: true,
                standardCost: true
              }
            }
          }
        }
      }
    });
  }

  static async getActiveRecipe(productId: string, companyId?: string) {
    const where: any = { productId };
    if (companyId) where.companyId = companyId;

    const recipes = await prisma.productRecipe.findMany({
      where,
      orderBy: { recipeVersion: 'desc' },
      include: {
        items: {
          include: {
            rawMaterial: {
              select: {
                id: true,
                materialCode: true,
                name: true,
                unit: true,
                category: true,
                standardCost: true
              }
            }
          }
        }
      }
    });

    const active = recipes.find((r) => r.status === 'ACTIVE') || recipes[0] || null;
    return active;
  }

  /**
   * Save Recipe:
   * Supports baseQuantity (default 1.000 KG).
   * Calculates total quantity with unit conversion.
   * If modifying an existing ACTIVE recipe, creates a new recipeVersion (v2, v3...) to preserve version history.
   * If modifying a DRAFT recipe, updates the draft in place.
   */
  static async saveRecipe(
    productId: string,
    companyId: string,
    userId: string,
    data: {
      recipeId?: string;
      baseQuantity?: number | string;
      baseUnit?: string;
      status?: 'DRAFT' | 'ACTIVE' | 'INACTIVE';
      remarks?: string;
      items: Array<{
        rawMaterialId: string;
        quantity: number | string;
        unit?: string;
        remarks?: string;
      }>;
    }
  ) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        recipes: { orderBy: { recipeVersion: 'desc' } }
      }
    });
    if (!product || product.companyId !== companyId) {
      throw new Error('Product not found');
    }

    if (!data.items || data.items.length === 0) {
      throw new Error('Recipe must contain at least one raw material / ingredient item');
    }

    const baseQuantity = Number(data.baseQuantity || 1.0);
    const baseUnit = (data.baseUnit || product.baseUnit || 'KG').toUpperCase();
    const recipeStatus = data.status || 'ACTIVE';

    // Calculate total quantity with unit normalization
    let totalQuantity = 0;
    for (const item of data.items) {
      totalQuantity += normalizeQuantityUnit(item.quantity, item.unit, baseUnit);
    }

    totalQuantity = Math.round(totalQuantity * 10000) / 10000;

    if (totalQuantity > baseQuantity + 0.0001) {
      const err: any = new Error(
        `Total ingredient quantity (${totalQuantity.toFixed(3)} ${baseUnit}) exceeds the configured finished product base (${baseQuantity.toFixed(3)} ${baseUnit}). Please reduce ingredient quantities or increase the Finished Product Base.`
      );
      err.statusCode = 400;
      throw err;
    }

    // Single final recipe: No version increments or history needed
    // Whichever formulation is saved last is the final active recipe
    const existingRecipe = product.recipes[0];

    return prisma.$transaction(async (tx) => {
      let recipeRecord;

      if (existingRecipe) {
        // Update existing recipe in place (single final recipe)
        recipeRecord = await tx.productRecipe.update({
          where: { id: existingRecipe.id },
          data: {
            baseQuantity,
            baseUnit,
            status: recipeStatus,
            remarks: data.remarks,
            totalQuantity
          }
        });

        // Delete existing items and recreate
        await tx.productRecipeItem.deleteMany({
          where: { recipeId: recipeRecord.id }
        });
      } else {
        // Create initial recipe
        recipeRecord = await tx.productRecipe.create({
          data: {
            companyId,
            productId,
            recipeVersion: 1,
            baseQuantity,
            baseUnit,
            status: recipeStatus,
            remarks: data.remarks,
            totalQuantity,
            createdById: userId
          }
        });
      }

      // Create recipe items
      const itemsToCreate = data.items.map((i) => ({
        recipeId: recipeRecord.id,
        rawMaterialId: i.rawMaterialId,
        quantity: Number(i.quantity),
        unit: (i.unit || baseUnit).toUpperCase(),
        remarks: i.remarks
      }));

      await tx.productRecipeItem.createMany({
        data: itemsToCreate
      });

      // Return full recipe with items and raw material metadata
      return tx.productRecipe.findUnique({
        where: { id: recipeRecord.id },
        include: {
          items: {
            include: {
              rawMaterial: {
                select: {
                  id: true,
                  materialCode: true,
                  name: true,
                  unit: true,
                  category: true,
                  standardCost: true
                }
              }
            }
          }
        }
      });
    });
  }

  // ==========================================
  // 3. RAW MATERIAL MASTER (DEDICATED RawMaterial TABLE)
  // ==========================================

  static async getRawMaterials(
    companyId: string,
    query?: {
      search?: string;
      page?: number | string;
      limit?: number | string;
      category?: string;
    }
  ) {
    const search = query?.search;
    const page = query?.page ? Math.max(1, Number(query.page)) : null;
    const limit = query?.limit ? Math.max(1, Math.min(100, Number(query.limit))) : null;

    const where: any = { companyId, status: 'ACTIVE' };

    if (query?.category && query.category !== 'ALL') {
      where.category = query.category;
    }

    if (search && search.trim()) {
      where.OR = [
        { name: { contains: search.trim() } },
        { materialCode: { contains: search.trim() } }
      ];
    }

    const mapRm = (r: any) => ({
      id: r.id,
      itemCode: r.materialCode,
      materialCode: r.materialCode,
      name: r.name,
      category: { id: r.category || 'Raw Materials', name: r.category || 'Raw Materials' },
      categoryName: r.category || 'Raw Materials',
      unit: r.unit,
      standardCost: Number(r.standardCost || 0),
      purchasePrice: Number(r.standardCost || 0),
      itemType: 'RAW_MATERIAL',
      status: r.status,
      isActive: r.status === 'ACTIVE',
      _count: { recipeItems: r._count?.recipeItems || 0 },
      createdAt: r.createdAt
    });

    if (!page || !limit) {
      // Direct array for recipe ingredient dropdowns
      const items = await prisma.rawMaterial.findMany({
        where,
        orderBy: { name: 'asc' },
        include: {
          _count: { select: { recipeItems: true } }
        }
      });
      return items.map(mapRm);
    }

    const skip = (page - 1) * limit;

    const [total, items, distinctCategories] = await Promise.all([
      prisma.rawMaterial.count({ where }),
      prisma.rawMaterial.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        include: {
          _count: { select: { recipeItems: true } }
        }
      }),
      prisma.rawMaterial.findMany({
        where: { companyId },
        distinct: ['category'],
        select: { category: true }
      })
    ]);

    return {
      rawMaterials: items.map(mapRm),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      },
      metrics: {
        totalRawMaterials: total,
        categories: distinctCategories.map((c) => c.category).filter(Boolean) as string[]
      }
    };
  }

  static async createRawMaterial(
    companyId: string,
    data: {
      name: string;
      itemCode?: string;
      materialCode?: string;
      categoryId?: string;
      categoryName?: string;
      category?: string;
      unit?: string;
      standardCost?: number | string;
    }
  ) {
    if (!data.name?.trim()) {
      throw new Error('Raw Material Name is required');
    }

    // Check duplicate name within company
    const existing = await prisma.rawMaterial.findFirst({
      where: {
        companyId,
        name: data.name.trim()
      }
    });
    if (existing) {
      return {
        ...existing,
        itemCode: existing.materialCode,
        category: { id: existing.category || 'Raw Materials', name: existing.category || 'Raw Materials' }
      };
    }

    const code =
      data.materialCode?.trim() ||
      data.itemCode?.trim() ||
      (await generateDocumentNumber(companyId, 'ITEM_RAW', 'RM'));

    const category = data.category?.trim() || data.categoryName?.trim() || 'Raw Materials';

    const created = await prisma.$transaction(async (tx) => {
      const rm = await tx.rawMaterial.create({
        data: {
          companyId,
          materialCode: code,
          name: data.name.trim(),
          category,
          unit: (data.unit || 'KG').toUpperCase(),
          standardCost: data.standardCost ? Number(data.standardCost) : 0,
          status: 'ACTIVE'
        }
      });

      await InventorySyncService.ensureItemForRawMaterial(tx, companyId, {
        rawMaterialId: rm.id,
        materialCode: rm.materialCode,
        name: rm.name,
        unit: rm.unit,
        standardCost: Number(rm.standardCost || 0),
        category
      });

      return rm;
    });

    return {
      ...created,
      itemCode: created.materialCode,
      category: { id: created.category || 'Raw Materials', name: created.category || 'Raw Materials' },
      isActive: true
    };
  }

  static async updateRawMaterial(
    id: string,
    companyId: string,
    data: {
      name?: string;
      unit?: string;
      standardCost?: number | string;
      categoryName?: string;
      category?: string;
    }
  ) {
    const existing = await prisma.rawMaterial.findUnique({ where: { id } });
    if (!existing || existing.companyId !== companyId) {
      throw new Error('Raw Material not found');
    }

    if (data.name && data.name.trim() !== existing.name) {
      const duplicate = await prisma.rawMaterial.findFirst({
        where: {
          companyId,
          id: { not: id },
          name: data.name.trim()
        }
      });
      if (duplicate) {
        throw new Error(`A raw material with name "${data.name.trim()}" already exists`);
      }
    }

    const category =
      data.category?.trim() || data.categoryName?.trim() || existing.category || 'Raw Materials';

    const updated = await prisma.rawMaterial.update({
      where: { id },
      data: {
        name: data.name?.trim() || existing.name,
        unit: data.unit ? data.unit.trim().toUpperCase() : existing.unit,
        standardCost:
          data.standardCost !== undefined ? Number(data.standardCost) : existing.standardCost,
        category
      }
    });

    await InventorySyncService.ensureItemForRawMaterial(prisma, companyId, {
      rawMaterialId: updated.id,
      materialCode: updated.materialCode,
      name: updated.name,
      unit: updated.unit,
      standardCost: Number(updated.standardCost || 0),
      category
    });

    return {
      ...updated,
      itemCode: updated.materialCode,
      category: { id: updated.category || 'Raw Materials', name: updated.category || 'Raw Materials' }
    };
  }

  static async deleteRawMaterial(id: string, companyId: string) {
    const existing = await prisma.rawMaterial.findUnique({
      where: { id },
      include: {
        _count: { select: { recipeItems: true } }
      }
    });
    if (!existing || existing.companyId !== companyId) {
      throw new Error('Raw Material not found');
    }

    // If used in recipes, soft deactivate to prevent breaking formulations
    if (existing._count.recipeItems > 0) {
      await prisma.rawMaterial.update({
        where: { id },
        data: { status: 'INACTIVE' }
      });
      return {
        action: 'DEACTIVATED',
        message: `Raw material is used in ${existing._count.recipeItems} recipe(s). It has been marked inactive instead of permanently deleted.`
      };
    }

    await prisma.rawMaterial.delete({ where: { id } });
    return {
      action: 'DELETED',
      message: 'Raw material deleted successfully.'
    };
  }
}

