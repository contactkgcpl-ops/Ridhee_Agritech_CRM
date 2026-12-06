import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../app';
import { prisma } from '../config/db';

let adminToken = '';
let testProductId = '';
let testProductCode = '';
let testRawMaterialId1 = '';
let testRawMaterialId2 = '';
let testRawMaterialId3 = '';
let testRawMaterialId4 = '';
let testRawMaterialId5 = '';
let secondaryProductId = '';
let testLeadId = '';

const uniqueSuffix = Date.now();

describe('PHASE 1.2 — Product Master & Recipe Management Test Suite', () => {
  beforeAll(async () => {
    // Authenticate as Admin
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@erp.com', password: 'admin123' });
    adminToken = loginRes.body.data.accessToken;
    expect(adminToken).toBeDefined();
  });

  // ==========================================
  // Scenario 1: Create Product
  // ==========================================
  it('Scenario 1: Create Product with auto code generation and default KG unit', async () => {
    const res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        productName: `Spicy Masala Blend ${uniqueSuffix}`,
        category: 'Masala & Spices',
        baseUnit: 'KG',
        description: 'Authentic Indian spice blend formulated for commercial food processing',
        status: 'ACTIVE'
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBeDefined();
    testProductId = res.body.data.id;
    testProductCode = res.body.data.productCode;

    expect(res.body.data.productCode).toMatch(/^PRD/i);
    expect(res.body.data.baseUnit).toBe('KG');
    expect(res.body.data.status).toBe('ACTIVE');

    // Verify in database
    const inDb = await prisma.product.findUnique({ where: { id: testProductId } });
    expect(inDb).toBeDefined();
    expect(inDb?.productName).toBe(`Spicy Masala Blend ${uniqueSuffix}`);
  });

  // ==========================================
  // Scenario 2: Duplicate Product Name Guard
  // ==========================================
  it('Scenario 2: Reject duplicate product name within the same company', async () => {
    const res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        productName: `Spicy Masala Blend ${uniqueSuffix}`,
        category: 'Spices',
        baseUnit: 'KG'
      });

    expect(res.status).toBe(500);
    expect(res.body.message).toContain('already exists');
  });

  // ==========================================
  // Scenario 7: Add new raw materials from recipe screen
  // ==========================================
  it('Scenario 7: Add new raw materials directly via raw-material creation helper', async () => {
    const rmRes1 = await request(app)
      .post('/api/v1/products/raw-materials')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Red Chilli Powder ${uniqueSuffix}`,
        unit: 'KG',
        standardCost: 220,
        categoryName: 'Raw Spices'
      });
    expect(rmRes1.status).toBe(201);
    expect(rmRes1.body.data.id).toBeDefined();
    testRawMaterialId1 = rmRes1.body.data.id;

    const rmRes2 = await request(app)
      .post('/api/v1/products/raw-materials')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Coriander Powder ${uniqueSuffix}`,
        unit: 'KG',
        standardCost: 160,
        categoryName: 'Raw Spices'
      });
    testRawMaterialId2 = rmRes2.body.data.id;

    const rmRes3 = await request(app)
      .post('/api/v1/products/raw-materials')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Cumin Powder ${uniqueSuffix}`,
        unit: 'KG',
        standardCost: 320,
        categoryName: 'Raw Spices'
      });
    testRawMaterialId3 = rmRes3.body.data.id;

    const rmRes4 = await request(app)
      .post('/api/v1/products/raw-materials')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Salt Powder ${uniqueSuffix}`,
        unit: 'KG',
        standardCost: 20,
        categoryName: 'Minerals'
      });
    testRawMaterialId4 = rmRes4.body.data.id;

    const rmRes5 = await request(app)
      .post('/api/v1/products/raw-materials')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Special Herbs ${uniqueSuffix}`,
        unit: 'KG',
        standardCost: 450,
        categoryName: 'Seasoning'
      });
    testRawMaterialId5 = rmRes5.body.data.id;

    expect(testRawMaterialId5).toBeDefined();
  });

  // ==========================================
  // Scenario 3: Add Recipe (1 KG base)
  // ==========================================
  it('Scenario 3: Add Recipe on 1 KG Finished Product Base totaling 1.000 KG', async () => {
    const res = await request(app)
      .post(`/api/v1/products/${testProductId}/recipe`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        baseQuantity: 1.0,
        baseUnit: 'KG',
        status: 'ACTIVE',
        remarks: 'Standard 1 KG production formula',
        items: [
          { rawMaterialId: testRawMaterialId1, quantity: 0.4, unit: 'KG', remarks: 'Red Chilli Powder' },
          { rawMaterialId: testRawMaterialId2, quantity: 0.25, unit: 'KG', remarks: 'Coriander Powder' },
          { rawMaterialId: testRawMaterialId3, quantity: 0.15, unit: 'KG', remarks: 'Cumin Powder' },
          { rawMaterialId: testRawMaterialId4, quantity: 0.1, unit: 'KG', remarks: 'Iodized Salt' },
          { rawMaterialId: testRawMaterialId5, quantity: 0.1, unit: 'KG', remarks: 'Special Herbs' }
        ]
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.recipeVersion).toBe(1);
    expect(res.body.data.status).toBe('ACTIVE');
    expect(Number(res.body.data.baseQuantity)).toBe(1.0);
    expect(Number(res.body.data.totalQuantity)).toBe(1.0);
    expect(res.body.data.items.length).toBe(5);

    // Verify recipe status on product is now "Available"
    const getRes = await request(app)
      .get(`/api/v1/products/${testProductId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getRes.body.data.hasRecipe).toBe(true);
    expect(getRes.body.data.recipeStatus).toBe('Available');
  });

  // ==========================================
  // Scenario 4: Recipe unit conversion (Gram to KG)
  // ==========================================
  it('Scenario 4: Verify unit conversion: 400 GM + 250 GM + 150 GM + 100 GM + 100 GM equals 1.000 KG', async () => {
    // Create another product for testing Gram conversion
    const pRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        productName: `Garam Masala Gram Conversion ${uniqueSuffix}`,
        category: 'Masala',
        baseUnit: 'KG'
      });
    const pId = pRes.body.data.id;

    const res = await request(app)
      .post(`/api/v1/products/${pId}/recipe`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        baseQuantity: 1.0,
        baseUnit: 'KG',
        status: 'ACTIVE',
        items: [
          { rawMaterialId: testRawMaterialId1, quantity: 400, unit: 'GM' },
          { rawMaterialId: testRawMaterialId2, quantity: 250, unit: 'GM' },
          { rawMaterialId: testRawMaterialId3, quantity: 150, unit: 'GM' },
          { rawMaterialId: testRawMaterialId4, quantity: 100, unit: 'GM' },
          { rawMaterialId: testRawMaterialId5, quantity: 100, unit: 'GM' }
        ]
      });

    expect(res.status).toBe(201);
    expect(Number(res.body.data.totalQuantity)).toBeCloseTo(1.0, 3);
  });

  // ==========================================
  // Scenario 5: Warning calculation (when sum != 1.000 KG)
  // ==========================================
  it('Scenario 5: Allow saving recipe with variance when explanation remark is provided', async () => {
    // Create product with moisture loss
    const pRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        productName: `Roasted Masala with Loss ${uniqueSuffix}`,
        category: 'Roasted Blends',
        baseUnit: 'KG'
      });
    const pId = pRes.body.data.id;

    // 0.350 + 0.250 + 0.150 + 0.100 + 0.100 = 0.950 KG (50g roasting moisture loss)
    const res = await request(app)
      .post(`/api/v1/products/${pId}/recipe`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        baseQuantity: 1.0,
        baseUnit: 'KG',
        status: 'ACTIVE',
        remarks: '50g expected moisture evaporation during heat roasting process',
        items: [
          { rawMaterialId: testRawMaterialId1, quantity: 0.35, unit: 'KG' },
          { rawMaterialId: testRawMaterialId2, quantity: 0.25, unit: 'KG' },
          { rawMaterialId: testRawMaterialId3, quantity: 0.15, unit: 'KG' },
          { rawMaterialId: testRawMaterialId4, quantity: 0.1, unit: 'KG' },
          { rawMaterialId: testRawMaterialId5, quantity: 0.1, unit: 'KG' }
        ]
      });

    expect(res.status).toBe(201);
    expect(Number(res.body.data.totalQuantity)).toBeCloseTo(0.95, 2);
    expect(res.body.data.remarks).toContain('moisture evaporation');
  });

  // ==========================================
  // Scenario 6: Edit Recipe in place (Single Final Recipe, No History/Version clutter)
  // ==========================================
  it('Scenario 6: Modifying an active recipe updates formulation in place as the single final recipe', async () => {
    // Update recipe on testProductId
    const res = await request(app)
      .post(`/api/v1/products/${testProductId}/recipe`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        baseQuantity: 1.0,
        baseUnit: 'KG',
        status: 'ACTIVE',
        remarks: 'Updated recipe formulation with enhanced aroma profile',
        items: [
          { rawMaterialId: testRawMaterialId1, quantity: 0.45, unit: 'KG', remarks: 'Higher chilli ratio' },
          { rawMaterialId: testRawMaterialId2, quantity: 0.25, unit: 'KG' },
          { rawMaterialId: testRawMaterialId3, quantity: 0.15, unit: 'KG' },
          { rawMaterialId: testRawMaterialId4, quantity: 0.05, unit: 'KG' },
          { rawMaterialId: testRawMaterialId5, quantity: 0.1, unit: 'KG' }
        ]
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('ACTIVE');
    expect(res.body.data.remarks).toBe('Updated recipe formulation with enhanced aroma profile');

    // Verify product has only the single final recipe
    const versionsRes = await request(app)
      .get(`/api/v1/products/${testProductId}/recipes`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(versionsRes.body.data.length).toBe(1);
    expect(versionsRes.body.data[0].status).toBe('ACTIVE');
    expect(versionsRes.body.data[0].items.length).toBe(5);
  });

  // ==========================================
  // Scenario 8: Link product to CRM Lead
  // ==========================================
  it('Scenario 8: Create CRM lead with linked product from Product Master', async () => {
    const leadRes = await request(app)
      .post('/api/v1/crm/leads')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        companyName: `Spice Traders International ${uniqueSuffix}`,
        contactPerson: 'Sunil Rao',
        mobile: `97${Math.floor(10000000 + Math.random() * 90000000)}`,
        email: `sunil_${uniqueSuffix}@spicetraders.com`,
        source: 'WEBSITE',
        productIds: [testProductId],
        expectedOrderValue: 750000,
        priority: 'HIGH'
      });

    expect(leadRes.status).toBe(201);
    expect(leadRes.body.data.id).toBeDefined();
    testLeadId = leadRes.body.data.id;

    // Fetch lead and verify linked product
    const getLeadRes = await request(app)
      .get(`/api/v1/crm/leads/${testLeadId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(getLeadRes.status).toBe(200);
    expect(getLeadRes.body.data.products).toBeDefined();
    expect(getLeadRes.body.data.products.length).toBe(1);
    expect(getLeadRes.body.data.products[0].productId).toBe(testProductId);
    expect(getLeadRes.body.data.products[0].product.productCode).toBe(testProductCode);
  });

  // ==========================================
  // Scenario 9: Add new product directly from CRM Lead screen
  // ==========================================
  it('Scenario 9: Create new product and immediately link to CRM Lead', async () => {
    // 1. Create product using same endpoint as CRM quick-modal
    const quickProdRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        productName: `Curry Powder Gold ${uniqueSuffix}`,
        category: 'Blended Masala',
        baseUnit: 'KG'
      });

    expect(quickProdRes.status).toBe(201);
    secondaryProductId = quickProdRes.body.data.id;

    // 2. Link to existing lead
    const updateLeadRes = await request(app)
      .put(`/api/v1/crm/leads/${testLeadId}/products`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        productIds: [testProductId, secondaryProductId]
      });

    expect(updateLeadRes.status).toBe(200);
    expect(updateLeadRes.body.data.length).toBe(2);
  });

  // ==========================================
  // Scenario 10: Lead with multiple products
  // ==========================================
  it('Scenario 10: Verify Lead reflects both linked products in detail and list queries', async () => {
    const leadDetailRes = await request(app)
      .get(`/api/v1/crm/leads/${testLeadId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(leadDetailRes.status).toBe(200);
    expect(leadDetailRes.body.data.products.length).toBe(2);

    const productIdsOnLead = leadDetailRes.body.data.products.map((p: any) => p.productId);
    expect(productIdsOnLead).toContain(testProductId);
    expect(productIdsOnLead).toContain(secondaryProductId);
  });

  // ==========================================
  // Scenario 11: Convert Lead to Order with products
  // ==========================================
  it('Scenario 11: Convert Lead to Sales Order and verify selected products are transferred to order items', async () => {
    const convertRes = await request(app)
      .post(`/api/v1/crm/leads/${testLeadId}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        actualOrderValue: 800000,
        orderDescription: 'Confirmed contract for spicy and curry spice blends',
        paymentTerms: '50% Advance, 50% on Delivery'
      });

    expect(convertRes.status).toBe(200);
    expect(convertRes.body.success).toBe(true);
    expect(convertRes.body.data.order).toBeDefined();
    expect(convertRes.body.data.order.orderNumber).toMatch(/^SO/i);

    // Verify Sales Order in DB has sales order items with product IDs
    const orderInDb = await prisma.salesOrder.findUnique({
      where: { id: convertRes.body.data.order.id },
      include: { items: { include: { product: true } } }
    });

    expect(orderInDb).toBeDefined();
    expect(orderInDb?.items.length).toBe(2);

    const orderProductIds = orderInDb?.items.map((i) => i.productId);
    expect(orderProductIds).toContain(testProductId);
    expect(orderProductIds).toContain(secondaryProductId);

    // Verify lead status is now CONVERTED
    const leadInDb = await prisma.lead.findUnique({ where: { id: testLeadId } });
    expect(leadInDb?.status).toBe('CONVERTED');
  });

  // ==========================================
  // Scenario 12: Inactive product handling
  // ==========================================
  it('Scenario 12: Mark product as INACTIVE and verify status filter & metrics update', async () => {
    // Deactivate secondary product
    const patchRes = await request(app)
      .patch(`/api/v1/products/${secondaryProductId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INACTIVE' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe('INACTIVE');

    // Query products with status=INACTIVE
    const listRes = await request(app)
      .get('/api/v1/products?status=INACTIVE')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    const inactiveIds = listRes.body.products.map((p: any) => p.id);
    expect(inactiveIds).toContain(secondaryProductId);
    expect(listRes.body.metrics.totalInactive).toBeGreaterThanOrEqual(1);

    // Soft delete guard: Attempting to delete product with linked sales order should soft-deactivate instead of hard delete
    const deleteRes = await request(app)
      .delete(`/api/v1/products/${secondaryProductId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    const prodAfterDelete = await prisma.product.findUnique({ where: { id: secondaryProductId } });
    expect(prodAfterDelete).toBeDefined();
    expect(prodAfterDelete?.status).toBe('INACTIVE');
  });
});
