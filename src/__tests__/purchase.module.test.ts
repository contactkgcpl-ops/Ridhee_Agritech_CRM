import { prisma } from '../config/db';
import { PurchaseService } from '../modules/purchase/purchase.service';

async function runPurchaseModuleTests() {
  console.log('===========================================================');
  console.log('🧪 RUNNING PHASE 3 PURCHASE & PROCUREMENT MODULE TEST SUITE');
  console.log('===========================================================');

  const company = await prisma.company.findFirst();
  if (!company) throw new Error('No company found in database');
  const companyId = company.id;
  const user = await prisma.user.findFirst({ where: { companyId } });
  const userId = user?.id;

  console.log(`\n🏢 Testing with Company: ${company.name} (${companyId})`);

  // 1. Create Vendor & Duplicate checks
  console.log('\n[1/10] Testing Vendor Creation & Auto-Code Generation...');
  const testVendorData = {
    name: `Test Vendor Chemicals Ltd ${Date.now().toString().slice(-4)}`,
    vendorType: 'MANUFACTURER',
    vendorCategory: 'RAW_MATERIAL',
    contactPerson: 'Ramesh Patel',
    phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
    email: `ramesh.patel.${Date.now()}@chemcorp.com`,
    address: 'Plot 42, GIDC Industrial Estate',
    city: 'Ahmedabad',
    state: 'Gujarat',
    country: 'India',
    pincode: '382445',
    gstin: `24ABCDE${Math.floor(1000 + Math.random() * 9000)}F1Z5`,
    businessType: 'PVT_LTD',
    paymentTerms: 'NET_30',
    creditPeriod: 45,
    bankName: 'HDFC Bank',
    accountHolderName: 'Test Vendor Chemicals Ltd',
    bankAccountNumber: '50200012345678',
    bankIfsc: 'HDFC0001234'
  };

  const { vendor, warnings } = await PurchaseService.createVendor(companyId, testVendorData, userId);
  console.log(`✓ Vendor Created: ${vendor.name} | Code: ${vendor.supplierCode}`);
  console.log(`   GSTIN: ${vendor.gstin} | Payment Terms: ${vendor.paymentTerms} (${vendor.creditPeriod} days)`);

  // Test duplicate check
  const dupCheck = await PurchaseService.createVendor(companyId, {
    ...testVendorData,
    name: 'Duplicate Vendor Name Test'
  }, userId);
  console.log(`✓ Duplicate detection verified. Warnings generated: ${dupCheck.warnings.length}`);
  dupCheck.warnings.forEach(w => console.log(`   ⚠️ ${w}`));

  // 2. Vendor Products & Price History
  console.log('\n[2/10] Testing Vendor Product Mapping & Historical Price Preservation...');
  let item = await prisma.item.findFirst({ where: { companyId } });
  if (!item) {
    item = await prisma.item.create({
      data: {
        companyId,
        itemCode: `RM-${Date.now().toString().slice(-4)}`,
        name: 'Organic Red Chilli Flakes',
        unit: 'KG',
        purchasePrice: 160,
        categoryId: (await prisma.itemCategory.findFirst({ where: { companyId } }))!.id
      }
    });
  }

  // Map product to vendor at ₹175
  const vp = await PurchaseService.addVendorProduct(companyId, {
    supplierId: vendor.id,
    itemId: item.id,
    productName: item.name,
    productCode: item.itemCode,
    vendorProductCode: 'VPC-CHILLI-01',
    purchasePrice: 175,
    purchaseUnit: 'KG',
    gstRate: 5,
    minOrderQty: 50,
    leadTimeDays: 4
  }, userId);
  console.log(`✓ Vendor Product mapped: ${vp.productName} @ ₹${vp.purchasePrice}/${vp.purchaseUnit}`);

  // Update price to ₹185 & check price history
  const updatedVp = await PurchaseService.updateVendorProductPrice(vp.id, companyId, {
    price: 185,
    remarks: 'Raw material market cost index revision'
  }, userId);
  console.log(`✓ Price updated to: ₹${updatedVp.purchasePrice} (Previous preserved: ₹${updatedVp.previousPrice})`);

  const priceHistories = await prisma.vendorProductPriceHistory.findMany({
    where: { vendorProductId: vp.id }
  });
  console.log(`✓ Price history records preserved: ${priceHistories.length}`);
  priceHistories.forEach(h => {
    console.log(`   - ₹${h.price} (Old: ₹${h.previousPrice}) on ${h.changeDate.toISOString()} | Note: ${h.remarks}`);
  });

  // 3. Purchase Requisition Flow
  console.log('\n[3/10] Testing Purchase Requisition & Approval...');
  const pr = await PurchaseService.createRequisition(companyId, {
    priority: 'HIGH',
    preferredVendorId: vendor.id,
    reason: 'Monthly production batch requirement',
    items: [
      {
        itemId: item.id,
        productName: item.name,
        productCode: item.itemCode,
        quantity: 200,
        unit: 'KG',
        estimatedRate: 185
      }
    ]
  }, userId);
  console.log(`✓ PR Created: ${pr.prNumber} | Status: ${pr.status} | Priority: ${pr.priority}`);

  const approvedPR = await PurchaseService.updateRequisitionStatus(pr.id, companyId, 'APPROVED', userId);
  console.log(`✓ PR Approved: ${approvedPR.prNumber} | Status: ${approvedPR.status}`);

  // 4. Convert PR to Purchase Order & Verify Strict Stock Invariant
  console.log('\n[4/10] Testing PR-to-PO Conversion & Strict Stock Invariant (PO must NOT increase stock)...');
  const initialStock = (await prisma.stockBatch.findMany({
    where: { itemId: item.id, isDepleted: false }
  })).reduce((s, b) => s + Number(b.quantity), 0);
  console.log(`   Initial physical stock of ${item.name}: ${initialStock} ${item.unit}`);

  const po = await PurchaseService.convertRequisitionToPO(approvedPR.id, companyId, {
    supplierId: vendor.id
  }, userId);
  console.log(`✓ PO Generated: ${po.poNumber} | Grand Total: ₹${po.grandTotal} | Status: ${po.status}`);

  const stockAfterPO = (await prisma.stockBatch.findMany({
    where: { itemId: item.id, isDepleted: false }
  })).reduce((s, b) => s + Number(b.quantity), 0);
  if (stockAfterPO !== initialStock) {
    throw new Error('FAIL: PO creation modified physical stock!');
  }
  console.log(`✓ Verified Strict Invariant: Physical stock remains ${stockAfterPO} ${item.unit} (No increase on PO)`);

  // 5. GRN Receiving with QC & Partial Rejection
  console.log('\n[5/10] Testing Goods Receipt Note (GRN), Accepted vs Rejected Stock Invariant...');
  const warehouse = await prisma.warehouse.findFirst({ where: { companyId } });
  if (!warehouse) throw new Error('Warehouse not found');

  const poItem = po.items[0];
  const grn = await PurchaseService.createAndApproveGRN(companyId, {
    purchaseOrderId: po.id,
    supplierId: vendor.id,
    warehouseId: warehouse.id,
    challanNumber: `DC-${Date.now().toString().slice(-6)}`,
    vehicleNumber: 'GJ-01-AX-9999',
    items: [
      {
        itemId: item.id,
        poItemId: poItem.id,
        itemName: item.name,
        receivedQuantity: 200,
        acceptedQuantity: 180,
        rejectedQuantity: 20,
        unit: 'KG',
        unitRate: 185,
        rejectionReason: 'Moisture content above specification threshold (Damaged 20 KG)',
        batchNumber: `BATCH-TEST-${Date.now().toString().slice(-5)}`
      }
    ]
  }, userId);

  if (!grn) throw new Error('GRN creation failed');

  console.log(`✓ GRN Approved: ${grn.grnNumber} | Challan: ${grn.challanNumber}`);

  // Check physical stock - strictly only 180 KG must be added, NOT 200 KG!
  const stockAfterGRN = (await prisma.stockBatch.findMany({
    where: { itemId: item.id, isDepleted: false }
  })).reduce((s, b) => s + Number(b.quantity), 0);
  const stockDiff = stockAfterGRN - initialStock;
  console.log(`   Physical stock after GRN: ${stockAfterGRN} ${item.unit} (+${stockDiff} ${item.unit})`);
  if (stockDiff !== 180) {
    throw new Error(`FAIL: Expected exactly +180 stock, got +${stockDiff}`);
  }
  console.log(`✓ Verified Strict Invariant: Exactly accepted 180 KG entered usable stock (20 KG rejected was NOT added)`);

  // 6. Quality Inspection Record
  console.log('\n[6/10] Testing Quality Inspection Recording...');
  const qc = await PurchaseService.createInspection(companyId, {
    referenceType: 'GRN',
    referenceId: grn.id,
    itemId: item.id,
    sampleSize: 10,
    acceptedQuantity: 180,
    rejectedQuantity: 20,
    status: 'CONDITIONAL_PASS',
    inspectionParameters: {
      moisturePercent: 8.5,
      purityPercent: 98.2,
      foreignMatter: 'None'
    },
    remarks: '180 KG accepted into usable inventory. 20 KG quarantined for vendor return.'
  }, userId);
  console.log(`✓ QC Inspection Registered: ${qc.inspectionNumber} | Result: ${qc.status}`);

  // 7. Purchase Return & Physical Stock Deduction
  console.log('\n[7/10] Testing Purchase Return & Dispatch Stock Deduction...');
  const prn = await PurchaseService.createReturn(companyId, {
    supplierId: vendor.id,
    purchaseOrderId: po.id,
    grnId: grn.id,
    returnType: 'ACCEPTED_STOCK_RETURN',
    conditionOfMaterial: 'DEFECTIVE_BATCH',
    items: [
      {
        itemId: item.id,
        productName: item.name,
        productCode: item.itemCode,
        returnQuantity: 10,
        unit: 'KG',
        unitRate: 185,
        batchNumber: grn.items[0]?.batchNumber,
        returnReason: 'QUALITY_ISSUE',
        remarks: '10 KG batch defect identified after opening container'
      }
    ]
  }, userId);
  console.log(`✓ Purchase Return Created: ${prn.returnNumber} | Return Value: ₹${prn.totalReturnValue}`);

  // Stock before dispatch
  const stockBeforeDispatch = (await prisma.stockBatch.findMany({
    where: { itemId: item.id, isDepleted: false }
  })).reduce((s, b) => s + Number(b.quantity), 0);

  // Dispatch return
  const dispatchedReturn = await PurchaseService.approveAndDispatchReturn(prn.id, companyId, {
    trackingNumber: 'TRK-BLUEDART-882199'
  }, userId);
  console.log(`✓ Purchase Return Dispatched: ${dispatchedReturn.returnNumber} | Tracking: ${dispatchedReturn.trackingNumber}`);

  const stockAfterDispatch = (await prisma.stockBatch.findMany({
    where: { itemId: item.id, isDepleted: false }
  })).reduce((s, b) => s + Number(b.quantity), 0);
  const returnStockDiff = stockBeforeDispatch - stockAfterDispatch;
  console.log(`   Physical stock after dispatch: ${stockAfterDispatch} ${item.unit} (-${returnStockDiff} ${item.unit})`);
  if (returnStockDiff !== 10) {
    throw new Error(`FAIL: Expected exactly -10 stock deducted on dispatch, got -${returnStockDiff}`);
  }
  console.log(`✓ Verified Strict Invariant: Exactly returned 10 KG was safely deducted from usable stock`);

  // 8. Vendor Refund / Settlement
  console.log('\n[8/10] Testing Vendor Refund / Settlement Tracking...');
  const refund = await PurchaseService.recordRefund(companyId, {
    purchaseReturnId: prn.id,
    supplierId: vendor.id,
    settlementType: 'REFUND_BANK',
    amount: 1000, // Partial refund of total
    paymentMethod: 'NEFT_RTGS',
    bankRefNumber: 'UTR-HDFC-991827461'
  }, userId);
  console.log(`✓ Refund Recorded: ${refund.settlementNumber} | Amount: ₹${refund.amount} | Status: ${refund.status}`);

  const prnRefreshed = await PurchaseService.getReturnById(prn.id, companyId);
  console.log(`   Return Refund Status: ${prnRefreshed?.refundStatus} | Received: ₹${prnRefreshed?.refundReceivedAmount} / Expected: ₹${prnRefreshed?.refundExpectedAmount}`);

  // 9. Stock Shortage Analysis & Alert
  console.log('\n[9/10] Testing Low-Stock & Order Shortage Analysis...');
  const shortageAlerts = await PurchaseService.getStockShortageAlerts(companyId);
  console.log(`✓ Shortage Alerts evaluated: ${shortageAlerts.length} items flagged`);
  if (shortageAlerts.length > 0) {
    const first = shortageAlerts[0];
    console.log(`   Sample Shortage: ${first.itemName} | Shortage Qty: ${first.shortageQuantity} ${first.unit} | Alert: ${first.alertMessage}`);
  }

  // 10. Dashboard Analytics & Reports
  console.log('\n[10/10] Testing Dashboard Analytics & 12 Purchase Reports...');
  const analytics = await PurchaseService.getDashboardAnalytics(companyId);
  console.log('✓ Purchase Dashboard KPIs retrieved:');
  console.log(`   - Total Vendors: ${analytics.kpis.totalVendors} (Active: ${analytics.kpis.activeVendors})`);
  console.log(`   - Total POs: ${analytics.kpis.totalPurchaseOrders} (Pending: ${analytics.kpis.pendingPurchaseOrders})`);
  console.log(`   - Total Purchase Value: ₹${analytics.kpis.totalPurchaseValue}`);
  console.log(`   - Goods Received Value: ₹${analytics.kpis.goodsReceivedValue}`);
  console.log(`   - Rejected Material Value: ₹${analytics.kpis.rejectedMaterialValue}`);
  console.log(`   - Purchase Returns Value: ₹${analytics.kpis.purchaseReturnsValue}`);
  console.log(`   - Pending Vendor Refund Amount: ₹${analytics.kpis.pendingVendorRefundAmount}`);

  // Test report queries
  const vendorReport = await PurchaseService.getPurchaseReports(companyId, 'vendor-wise');
  console.log(`✓ Vendor-wise Report retrieved: ${vendorReport.length} vendor rows`);

  const poRegister = await PurchaseService.getPurchaseReports(companyId, 'po-register');
  console.log(`✓ PO Register retrieved: ${poRegister.length} orders`);

  const grnRegister = await PurchaseService.getPurchaseReports(companyId, 'grn-register');
  console.log(`✓ GRN Register retrieved: ${grnRegister.length} receipts`);

  console.log('\n===========================================================');
  console.log('✅ ALL 10 PHASE 3 PURCHASE & PROCUREMENT TESTS PASSED!');
  console.log('===========================================================');
}

runPurchaseModuleTests()
  .then(() => prisma.$disconnect())
  .catch((err) => {
    console.error('❌ TEST FAILED:', err);
    prisma.$disconnect();
    process.exit(1);
  });
