import { prisma } from '../../config/db';
import { generateDocumentNumber } from '../../services/documentSequence.service';

export class DispatchService {
  static async getDispatchNotes(companyId: string) {
    return prisma.dispatchNote.findMany({
      where: { companyId },
      include: {
        salesOrder: { select: { orderNumber: true } },
        customer: { select: { name: true, phone: true } },
        warehouse: { select: { name: true, code: true } },
        items: { include: { item: { select: { itemCode: true, name: true, unit: true } } } }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  static async createAndApproveDispatch(companyId: string, userId: string, data: any) {
    const dispatchNumber = await generateDocumentNumber(companyId, 'DISPATCH', 'DSP');

    return prisma.$transaction(async (tx) => {
      // 1. Create Dispatch Note
      const note = await tx.dispatchNote.create({
        data: {
          companyId,
          dispatchNumber,
          dispatchDate: data.dispatchDate ? new Date(data.dispatchDate) : new Date(),
          salesOrderId: data.salesOrderId,
          customerId: data.customerId,
          warehouseId: data.warehouseId,
          challanNumber: data.challanNumber || dispatchNumber,
          vehicleNumber: data.vehicleNumber,
          transporterName: data.transporterName,
          lrNumber: data.lrNumber,
          ewayBillNumber: data.ewayBillNumber,
          status: 'DISPATCHED',
          dispatchedById: userId,
          items: {
            create: data.items.map((it: any) => ({
              itemId: it.itemId,
              batchId: it.batchId || null,
              orderQuantity: Number(it.orderQuantity),
              dispatchedQuantity: Number(it.dispatchedQuantity),
              deliveredQuantity: 0
            }))
          }
        },
        include: { items: true }
      });

      // 2. STRICT INVENTORY DEDUCTION:
      // Deduct finished goods stock batch and post to stock ledger
      for (const item of note.items) {
        const dispatchQty = Number(item.dispatchedQuantity);

        if (item.batchId) {
          const batch = await tx.stockBatch.findUnique({ where: { id: item.batchId } });
          if (!batch || Number(batch.quantity) < dispatchQty) {
            throw new Error(`Insufficient stock in finished goods batch for item ${item.itemId}`);
          }

          await tx.stockBatch.update({
            where: { id: item.batchId },
            data: {
              quantity: { decrement: dispatchQty },
              isDepleted: Number(batch.quantity) - dispatchQty === 0
            }
          });

          // Post to Stock Transaction ledger
          await tx.stockTransaction.create({
            data: {
              companyId,
              itemId: item.itemId,
              warehouseId: data.warehouseId,
              batchId: item.batchId,
              transactionType: 'DISPATCH',
              referenceType: 'DISPATCH_NOTE',
              referenceId: note.id,
              quantity: -dispatchQty,
              balanceAfter: Number(batch.quantity) - dispatchQty,
              unitCost: Number(batch.costPerUnit),
              totalCost: dispatchQty * Number(batch.costPerUnit),
              notes: `Dispatch Challan: ${note.dispatchNumber} to Customer`,
              createdBy: userId
            }
          });
        }

        // Update sales order item dispatched quantity
        const soItem = await tx.salesOrderItem.findFirst({
          where: { salesOrderId: data.salesOrderId, itemId: item.itemId }
        });
        if (soItem) {
          await tx.salesOrderItem.update({
            where: { id: soItem.id },
            data: { dispatchedQuantity: { increment: dispatchQty } }
          });
        }
      }

      // Check if all sales order items are dispatched
      const soItems = await tx.salesOrderItem.findMany({ where: { salesOrderId: data.salesOrderId } });
      const allDispatched = soItems.every(i => Number(i.dispatchedQuantity) >= Number(i.quantity));

      await tx.salesOrder.update({
        where: { id: data.salesOrderId },
        data: {
          status: allDispatched ? 'DISPATCHED' : 'PARTIALLY_DISPATCHED'
        }
      });

      return note;
    });
  }
}

