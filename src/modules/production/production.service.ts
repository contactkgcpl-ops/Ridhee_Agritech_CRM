import { prisma } from '../../config/db';
import { generateDocumentNumber } from '../../services/documentSequence.service';
import { InventorySyncService } from '../../services/inventorySync.service';
import { computeBaseQuantity, normalizeQuantityUnit } from '../../utils/unitConversion';

export class ProductionService {
  // ==========================================
  // DIRECT PRODUCTION ENTRY (FG + SKU + BATCH + MFG/EXPIRY + RECIPE RM/PM CONSUMPTION)
  // ==========================================

  static async getNextBatchNumber(companyId: string) {
    const [entryCount, batchCount] = await Promise.all([
      prisma.productionEntry.count({ where: { companyId } }),
      prisma.stockBatch.count({ where: { companyId, batchNumber: { startsWith: 'BAT-' } } })
    ]);
    const nextNum = Math.max(entryCount, batchCount) + 1;
    let candidate = `BAT-${String(nextNum).padStart(3, '0')}`;
    let safety = 0;
    while (safety < 50) {
      const exists = await prisma.stockBatch.findFirst({
        where: { companyId, batchNumber: candidate }
      });
      if (!exists) return candidate;
      safety += 1;
      candidate = `BAT-${String(nextNum + safety).padStart(3, '0')}`;
    }
    return `BAT-${Date.now().toString().slice(-5)}`;
  }

  static async getProductionEntries(companyId: string) {
    const entries = await prisma.productionEntry.findMany({
      where: { companyId },
      include: {
        product: { select: { id: true, productCode: true, productName: true, brand: true, baseUnit: true } },
        variant: { select: { id: true, packLabel: true, sku: true, packUnit: true, packWeight: true } },
        warehouse: { select: { id: true, name: true, code: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    return entries.map((e) => ({
      ...e,
      actualQuantity: Number(e.actualQuantity),
      wastageQuantity: Number(e.wastageQuantity || 0),
      rejectionQuantity: Number(e.rejectionQuantity || 0)
    }));
  }

  static async createDirectProductionEntry(
    companyId: string,
    userId: string,
    data: {
      productId: string;
      variantId?: string;
      warehouseId: string;
      batchNumber?: string;
      manufacturingDate?: string;
      expiryDate?: string;
      quantity: number | string;
      unit?: string;
      operatorName?: string;
      notes?: string;
    }
  ) {
    const prodQty = Number(data.quantity);
    if (!data.productId) throw new Error('Finished Goods product is required');
    if (!data.warehouseId) throw new Error('Warehouse is required');
    if (!prodQty || prodQty <= 0) throw new Error('Production quantity must be greater than 0');

    const product = await prisma.product.findFirst({
      where: { id: data.productId, companyId },
      include: {
        variants: true,
        recipes: {
          orderBy: { updatedAt: 'desc' },
          take: 1,
          include: {
            items: {
              include: {
                materialProduct: true,
                rawMaterial: true
              }
            }
          }
        }
      }
    });

    if (!product) throw new Error('Finished Goods product not found');
    if (product.productType !== 'FG') {
      throw new Error('Production entry can only be recorded for Finished Goods (FG) products');
    }
    if (!product.productionAllowed) {
      throw new Error(`Production is disabled for "${product.productName}"`);
    }

    const variant = data.variantId
      ? product.variants.find((v) => v.id === data.variantId)
      : null;
    if (data.variantId && !variant) {
      throw new Error('Selected Pack Size / SKU does not belong to this product');
    }

    const entryUnit = (data.unit || variant?.packUnit || product.baseUnit || 'KG').toUpperCase();
    const baseOutputQty = computeBaseQuantity({
      quantity: prodQty,
      unit: entryUnit,
      baseUnit: product.baseUnit,
      variantPackWeight: variant?.packWeight
    });

    const batchNumber =
      data.batchNumber?.trim().toUpperCase() || (await this.getNextBatchNumber(companyId));

    const mfgDate = data.manufacturingDate ? new Date(data.manufacturingDate) : new Date();
    let expDate: Date | null = data.expiryDate ? new Date(data.expiryDate) : null;
    if (!expDate && product.shelfLifeDays && product.shelfLifeDays > 0) {
      expDate = new Date(mfgDate.getTime() + product.shelfLifeDays * 86400000);
    }

    return prisma.$transaction(async (tx) => {
      const warehouse = await tx.warehouse.findFirst({
        where: { id: data.warehouseId, companyId }
      });
      if (!warehouse) throw new Error('Selected warehouse not found');

      // 1. Consume RM & PM stock batches according to current Recipe / BOM (if configured)
      const activeRecipe = product.recipes[0];
      if (activeRecipe && activeRecipe.items.length > 0) {
        const multiplier = baseOutputQty / (Number(activeRecipe.baseQuantity) || 1);

        for (const ri of activeRecipe.items) {
          let matItem: any = null;
          let matName = 'Material';

          if (ri.materialProduct) {
            matName = ri.materialProduct.productName;
            matItem = await InventorySyncService.ensureItemForProduct(tx, companyId, {
              productId: ri.materialProduct.id,
              productCode: ri.materialProduct.productCode,
              productName: ri.materialProduct.productName,
              unit: ri.materialProduct.baseUnit
            });
          } else if (ri.rawMaterial) {
            matName = ri.rawMaterial.name;
            matItem = await InventorySyncService.ensureItemForRawMaterial(tx, companyId, {
              rawMaterialId: ri.rawMaterial.id,
              materialCode: ri.rawMaterial.materialCode,
              name: ri.rawMaterial.name,
              unit: ri.rawMaterial.unit
            });
          }

          if (!matItem) continue;

          const neededQty =
            Math.round(normalizeQuantityUnit(ri.quantity, ri.unit, matItem.unit) * multiplier * 10000) / 10000;
          if (neededQty <= 0) continue;

          const allMatBatches = await tx.stockBatch.findMany({
            where: { companyId, itemId: matItem.id, isDepleted: false, quantity: { gt: 0 } },
            orderBy: { createdAt: 'asc' }
          });

          const sortedBatches = [
            ...allMatBatches.filter((b) => b.warehouseId === data.warehouseId),
            ...allMatBatches.filter((b) => b.warehouseId !== data.warehouseId)
          ];

          const avail = sortedBatches.reduce((s, b) => s + Number(b.quantity || 0), 0);
          if (avail + 0.0001 < neededQty) {
            throw new Error(
              `Insufficient stock of "${matName}" (${ri.materialType || 'RM'}): Required ${neededQty.toFixed(3)} ${matItem.unit}, Available ${avail.toFixed(3)} ${matItem.unit}.`
            );
          }

          let left = neededQty;
          for (const b of sortedBatches) {
            if (left <= 0.0001) break;
            const bQty = Number(b.quantity || 0);
            if (bQty <= 0) continue;
            const take = Math.min(bQty, left);
            const newQty = Math.max(0, bQty - take);
            const relAlloc = Math.min(Number(b.allocatedQuantity || 0), take);

            await tx.stockBatch.update({
              where: { id: b.id },
              data: {
                quantity: newQty,
                allocatedQuantity: Math.max(0, Number(b.allocatedQuantity || 0) - relAlloc),
                isDepleted: newQty <= 0.0001
              }
            });

            await tx.stockTransaction.create({
              data: {
                companyId,
                itemId: matItem.id,
                warehouseId: b.warehouseId,
                batchId: b.id,
                transactionType: 'PRODUCTION_CONSUMPTION',
                referenceType: 'PRODUCTION_ENTRY',
                referenceId: batchNumber,
                quantity: -take,
                balanceAfter: newQty,
                unitCost: 0,
                totalCost: 0,
                notes: `Consumed for ${prodQty} ${entryUnit} of ${product.productName}${variant ? ` (${variant.packLabel})` : ''} [Batch ${batchNumber}]`,
                createdBy: userId
              }
            });

            left -= take;
          }
        }
      }

      // 2. Ensure Finished Goods Inventory Item & Create Batch-wise FG Stock
      const fgItem = await InventorySyncService.ensureItemForProduct(tx, companyId, {
        productId: product.id,
        productCode: product.productCode,
        productName: product.productName,
        unit: product.baseUnit,
        sellingPrice: Number(variant?.sellingPrice ?? product.sellingPrice ?? 0)
      });
      if (!fgItem) throw new Error('Unable to resolve Inventory item for Finished Goods product');

      const existingBatch = await tx.stockBatch.findUnique({
        where: {
          companyId_itemId_warehouseId_batchNumber: {
            companyId,
            itemId: fgItem.id,
            warehouseId: data.warehouseId,
            batchNumber
          }
        }
      });
      if (existingBatch) {
        throw new Error(
          `Batch "${batchNumber}" already exists in ${warehouse.name}. Every production entry must create a separate batch number.`
        );
      }

      const fgBatch = await tx.stockBatch.create({
        data: {
          companyId,
          itemId: fgItem.id,
          warehouseId: data.warehouseId,
          variantId: variant?.id || null,
          batchNumber,
          quantity: baseOutputQty,
          costPerUnit: 0,
          manufacturingDate: mfgDate,
          expiryDate: expDate,
          isDepleted: false
        }
      });

      const entry = await tx.productionEntry.create({
        data: {
          companyId,
          productId: product.id,
          variantId: variant?.id || null,
          warehouseId: data.warehouseId,
          batchNumber,
          actualQuantity: prodQty,
          unit: entryUnit,
          manufacturingDate: mfgDate,
          expiryDate: expDate,
          startTime: mfgDate,
          endTime: new Date(),
          operatorName: data.operatorName?.trim() || null,
          notes: data.notes?.trim() || null,
          createdById: userId
        },
        include: {
          product: { select: { id: true, productCode: true, productName: true, baseUnit: true } },
          variant: { select: { id: true, packLabel: true, sku: true, packUnit: true, packWeight: true } },
          warehouse: { select: { id: true, name: true, code: true } }
        }
      });

      const activeBatches = await tx.stockBatch.findMany({
        where: { itemId: fgItem.id, isDepleted: false }
      });
      const balanceAfter = activeBatches.reduce((sum, b) => sum + Number(b.quantity), 0);

      await tx.stockTransaction.create({
        data: {
          companyId,
          itemId: fgItem.id,
          warehouseId: data.warehouseId,
          batchId: fgBatch.id,
          transactionType: 'PRODUCTION_RECEIPT',
          referenceType: 'PRODUCTION_ENTRY',
          referenceId: entry.id,
          quantity: baseOutputQty,
          balanceAfter,
          unitCost: 0,
          totalCost: 0,
          notes: `Production Entry Batch ${batchNumber} (${prodQty} ${entryUnit}${variant ? ` / ${variant.packLabel}` : ''})`,
          createdBy: userId
        }
      });

      return {
        entry,
        batch: fgBatch,
        batchNumber,
        addedBaseQuantity: baseOutputQty,
        baseUnit: product.baseUnit
      };
    });
  }

  // ==========================================
  // BILL OF MATERIALS (BOM)
  // ==========================================
  static async getBOMs(companyId: string) {
    return prisma.bOM.findMany({
      where: { companyId },
      include: {
        finishedItem: { select: { id: true, itemCode: true, name: true, unit: true } },
        items: {
          include: {
            rawItem: { select: { id: true, itemCode: true, name: true, unit: true, purchasePrice: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  static async createBOM(companyId: string, data: any) {
    const bomCode = data.bomCode || (await generateDocumentNumber(companyId, 'BOM', 'BOM'));

    let totalCost = 0;
    const itemsData = data.items.map((it: any) => {
      const qty = Number(it.quantity);
      const cost = Number(it.standardCost || 0);
      totalCost += qty * cost;

      return {
        rawItemId: it.rawItemId,
        quantity: qty,
        unit: it.unit || 'KG',
        wastagePercent: Number(it.wastagePercent || 0),
        standardCost: cost
      };
    });

    return prisma.bOM.create({
      data: {
        companyId,
        bomCode,
        name: data.name,
        finishedItemId: data.finishedItemId,
        version: data.version || 'v1.0',
        yieldQuantity: Number(data.yieldQuantity || 1),
        unit: data.unit || 'NOS',
        standardCost: totalCost,
        effectiveFrom: data.effectiveFrom ? new Date(data.effectiveFrom) : new Date(),
        notes: data.notes,
        items: { create: itemsData }
      },
      include: {
        finishedItem: true,
        items: { include: { rawItem: true } }
      }
    });
  }

  // ==========================================
  // PRODUCTION ORDERS & MRP
  // ==========================================
  static async getOrders(companyId: string) {
    return prisma.productionOrder.findMany({
      where: { companyId },
      include: {
        finishedItem: { select: { itemCode: true, name: true, unit: true } },
        bom: { select: { bomCode: true, name: true } },
        warehouse: { select: { name: true, code: true } },
        salesOrder: { select: { orderNumber: true } },
        materialIssues: true,
        productionEntries: true,
        productionCost: true
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  static async createOrder(companyId: string, data: any) {
    const orderNumber = await generateDocumentNumber(companyId, 'PROD_ORDER', 'PRD');

    return prisma.productionOrder.create({
      data: {
        companyId,
        orderNumber,
        bomId: data.bomId,
        finishedItemId: data.finishedItemId,
        salesOrderId: data.salesOrderId || null,
        plannedQuantity: Number(data.plannedQuantity),
        warehouseId: data.warehouseId,
        startDate: new Date(data.startDate),
        targetDate: new Date(data.targetDate),
        status: 'PLANNED',
        supervisorName: data.supervisorName
      },
      include: {
        finishedItem: true,
        bom: { include: { items: { include: { rawItem: true } } } },
        warehouse: true
      }
    });
  }

  // Material Requirement Planning (MRP) check
  static async checkOrderMRP(orderId: string) {
    const order = await prisma.productionOrder.findUnique({
      where: { id: orderId },
      include: {
        bom: {
          include: {
            items: {
              include: {
                rawItem: {
                  include: {
                    batches: { where: { isDepleted: false } }
                  }
                }
              }
            }
          }
        }
      }
    });
    if (!order) throw new Error('Production order not found');

    const plannedQty = Number(order.plannedQuantity);
    const bomYield = Number(order.bom.yieldQuantity) || 1;
    const multiplier = plannedQty / bomYield;

    const mrpItems = order.bom.items.map(bomItem => {
      const requiredPerUnit = Number(bomItem.quantity);
      const wastage = Number(bomItem.wastagePercent) / 100;
      const totalRequired = requiredPerUnit * multiplier * (1 + wastage);

      const totalStock = bomItem.rawItem.batches.reduce(
        (sum, b) => sum + (Number(b.quantity) - Number(b.allocatedQuantity)),
        0
      );

      const shortage = Math.max(0, totalRequired - totalStock);
      const isAvailable = totalStock >= totalRequired;

      return {
        rawItemId: bomItem.rawItemId,
        rawItemCode: bomItem.rawItem.itemCode,
        rawItemName: bomItem.rawItem.name,
        unit: bomItem.unit,
        requiredQty: totalRequired,
        availableStock: totalStock,
        shortage,
        isAvailable
      };
    });

    const hasShortage = mrpItems.some(i => i.shortage > 0);

    return {
      orderId,
      orderNumber: order.orderNumber,
      plannedQuantity: plannedQty,
      hasShortage,
      rawMaterials: mrpItems
    };
  }

  // ==========================================
  // MATERIAL ISSUE TO PRODUCTION
  // RULE: STRICTLY DEDUCTS RAW BATCHES!
  // ==========================================
  static async issueMaterials(companyId: string, userId: string, data: any) {
    const issueNumber = await generateDocumentNumber(companyId, 'MAT_ISSUE', 'ISS');

    return prisma.$transaction(async (tx) => {
      const issue = await tx.materialIssue.create({
        data: {
          companyId,
          issueNumber,
          productionOrderId: data.productionOrderId,
          warehouseId: data.warehouseId,
          status: 'ISSUED',
          issuedById: userId,
          items: {
            create: data.items.map((it: any) => ({
              itemId: it.itemId,
              batchId: it.batchId || null,
              requiredQuantity: Number(it.requiredQuantity),
              issuedQuantity: Number(it.issuedQuantity),
              actualConsumedQuantity: Number(it.issuedQuantity),
              unitCost: Number(it.unitCost || 0)
            }))
          }
        },
        include: { items: true }
      });

      // Deduct each raw material batch from inventory
      for (const item of issue.items) {
        const issuedQty = Number(item.issuedQuantity);

        if (item.batchId) {
          const batch = await tx.stockBatch.findUnique({ where: { id: item.batchId } });
          if (!batch || Number(batch.quantity) < issuedQty) {
            throw new Error(`Insufficient stock in raw batch for item ${item.itemId}`);
          }

          await tx.stockBatch.update({
            where: { id: item.batchId },
            data: {
              quantity: { decrement: issuedQty },
              isDepleted: Number(batch.quantity) - issuedQty === 0
            }
          });

          // Post to Stock Transaction ledger
          await tx.stockTransaction.create({
            data: {
              companyId,
              itemId: item.itemId,
              warehouseId: data.warehouseId,
              batchId: item.batchId,
              transactionType: 'MATERIAL_ISSUE',
              referenceType: 'PRODUCTION_ORDER',
              referenceId: data.productionOrderId,
              quantity: -issuedQty,
              balanceAfter: Number(batch.quantity) - issuedQty,
              unitCost: Number(batch.costPerUnit),
              totalCost: issuedQty * Number(batch.costPerUnit),
              notes: `Issued to Production Order: ${issue.issueNumber}`,
              createdBy: userId
            }
          });
        }
      }

      // Update Production Order status to MATERIAL_ISSUED
      await tx.productionOrder.update({
        where: { id: data.productionOrderId },
        data: { status: 'MATERIAL_ISSUED' }
      });

      return issue;
    });
  }

  // ==========================================
  // PRODUCTION COMPLETION & FINISHED GOODS RECEIPT
  // ==========================================
  static async completeProduction(companyId: string, userId: string, data: any) {
    return prisma.$transaction(async (tx) => {
      const order = await tx.productionOrder.findUnique({
        where: { id: data.productionOrderId },
        include: { finishedItem: true, warehouse: true }
      });

      if (!order) throw new Error('Production order not found');

      const actualQty = Number(data.actualQuantity);
      const wastageQty = Number(data.wastageQuantity || 0);
      const rejectionQty = Number(data.rejectionQuantity || 0);
      const batchNumber = data.batchNumber || `BAT-${Date.now().toString().slice(-6)}`;
      const mfgDate = data.manufacturingDate ? new Date(data.manufacturingDate) : new Date();
      const expDate = data.expiryDate ? new Date(data.expiryDate) : null;

      // 1. Record Production Entry
      await tx.productionEntry.create({
        data: {
          companyId,
          productionOrderId: order.id,
          warehouseId: order.warehouseId,
          batchNumber,
          actualQuantity: actualQty,
          unit: order.finishedItem.unit || 'KG',
          manufacturingDate: mfgDate,
          expiryDate: expDate,
          wastageQuantity: wastageQty,
          rejectionQuantity: rejectionQty,
          startTime: data.startTime ? new Date(data.startTime) : mfgDate,
          endTime: data.endTime ? new Date(data.endTime) : new Date(),
          operatorName: data.operatorName,
          machineNumber: data.machineNumber,
          notes: data.notes,
          createdById: userId
        }
      });

      // 2. Increment Finished Goods Inventory
      const fgBatch = await tx.stockBatch.create({
        data: {
          companyId,
          itemId: order.finishedItemId,
          warehouseId: order.warehouseId,
          batchNumber,
          quantity: actualQty,
          costPerUnit: 0,
          manufacturingDate: mfgDate,
          expiryDate: expDate
        }
      });

      // 3. Post to Stock Transaction Ledger
      const currentBatches = await tx.stockBatch.findMany({
        where: { itemId: order.finishedItemId, isDepleted: false }
      });
      const balanceAfter = currentBatches.reduce((sum, b) => sum + Number(b.quantity), 0);

      await tx.stockTransaction.create({
        data: {
          companyId,
          itemId: order.finishedItemId,
          warehouseId: order.warehouseId,
          batchId: fgBatch.id,
          transactionType: 'PRODUCTION_RECEIPT',
          referenceType: 'PRODUCTION_ORDER',
          referenceId: order.id,
          quantity: actualQty,
          balanceAfter,
          unitCost: 0,
          totalCost: 0,
          notes: `Finished goods receipt from Prod Order: ${order.orderNumber} - Batch: ${batchNumber}`,
          createdBy: userId
        }
      });

      // 4. Update Production Order status to COMPLETED
      const completedOrder = await tx.productionOrder.update({
        where: { id: order.id },
        data: {
          status: 'COMPLETED',
          completedQuantity: actualQty,
          rejectedQuantity: rejectionQty,
          actualEndDate: new Date()
        }
      });

      return {
        order: completedOrder,
        batchNumber,
        receivedQuantity: actualQty
      };
    });
  }
}

