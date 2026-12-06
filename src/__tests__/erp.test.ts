import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../app';

let authToken = '';

describe('ERP System End-to-End API Test Suite', () => {
  it('1. Health check returns HEALTHY status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('HEALTHY');
  });

  it('2. Authentication: Super Admin logs in and receives JWT token', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@erp.com',
        password: 'admin123'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user.email).toBe('admin@erp.com');
    expect(res.body.data.user.roles).toContain('SUPER_ADMIN');

    authToken = res.body.data.accessToken;
  });

  it('3. Auth Me returns active user details with permissions', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('admin@erp.com');
    expect(res.body.data.company.code).toBe('APEX');
  });

  it('4. Dashboard Summary returns real-time aggregated metrics and KPIs', async () => {
    const res = await request(app)
      .get('/api/v1/dashboard/summary')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.kpi).toBeDefined();
    expect(res.body.data.kpi.totalCustomers).toBeGreaterThanOrEqual(1);
    expect(res.body.data.kpi.totalSuppliers).toBeGreaterThanOrEqual(1);
    expect(res.body.data.monthlyComparison.length).toBeGreaterThan(0);
  });

  it('5. CRM Module: Can fetch seeded customers and leads', async () => {
    const res = await request(app)
      .get('/api/v1/crm/customers')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);

    const leadRes = await request(app)
      .get('/api/v1/crm/leads')
      .set('Authorization', `Bearer ${authToken}`);

    expect(leadRes.status).toBe(200);
    expect(leadRes.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it('6. Inventory Module: Can fetch items with real-time stock balances', async () => {
    const res = await request(app)
      .get('/api/v1/inventory/items')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(5);

    const steelItem = res.body.data.find((i: any) => i.itemCode === 'RM-STL-001');
    expect(steelItem).toBeDefined();
    expect(steelItem.currentStock).toBeGreaterThanOrEqual(4000);
  });

  it('7. Production Module: Can fetch BOM recipes', async () => {
    const res = await request(app)
      .get('/api/v1/production/bom')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data[0].items.length).toBeGreaterThanOrEqual(2);
  });

  it('8. Finance Module: Can fetch Chart of Accounts and P&L statements', async () => {
    const res = await request(app)
      .get('/api/v1/finance/accounts')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(8);

    const reportsRes = await request(app)
      .get('/api/v1/finance/reports')
      .set('Authorization', `Bearer ${authToken}`);

    expect(reportsRes.status).toBe(200);
    expect(reportsRes.body.data.trialBalance).toBeDefined();
    expect(reportsRes.body.data.profitAndLoss).toBeDefined();
  });
});

