import { OrderAnalyticsService } from '../modules/orders/order-analytics.service';
import { prisma } from '../config/db';

async function runTests() {
  console.log('--- STARTING ORDER ANALYTICS VERIFICATION TESTS ---');

  const company = await prisma.company.findFirst();
  if (!company) {
    throw new Error('No company found in database.');
  }
  const companyId = company.id;
  console.log(`Testing with Company: ${company.name} (${companyId})`);

  // 1. Test Summary
  console.log('\n[1/10] Testing getSummary...');
  const summary = await OrderAnalyticsService.getSummary(companyId, {});
  console.log('✓ Summary retrieved:');
  console.log(`   - Total Orders: ${summary.metrics.totalOrders.value}`);
  console.log(`   - Total Order Value: ₹${summary.metrics.totalOrderValue.value}`);
  console.log(`   - AOV: ₹${summary.metrics.averageOrderValue.value}`);
  console.log(`   - New: ${summary.metrics.newOrders.value}, Pending: ${summary.metrics.pendingOrders.value}, In Progress: ${summary.metrics.inProgressOrders.value}, Completed: ${summary.metrics.completedOrders.value}, Cancelled: ${summary.metrics.cancelledOrders.value}`);
  console.log(`   - Paid Amount: ₹${summary.metrics.financials.paidAmount}, Remaining: ₹${summary.metrics.financials.remainingAmount}`);

  // 2. Test Monthly Trends
  console.log('\n[2/10] Testing getMonthlyTrends (6m)...');
  const trends6m = await OrderAnalyticsService.getMonthlyTrends(companyId, { timeframe: '6m' });
  console.log(`✓ 6M Trends retrieved: ${trends6m.trends.length} months`);
  trends6m.trends.forEach((t) => {
    console.log(`   ${t.monthLabel}: ${t.orderCount} orders, ₹${t.orderValue} (Done: ${t.completedCount}, Cancelled: ${t.cancelledCount})`);
  });

  // 3. Test Status Distribution
  console.log('\n[3/10] Testing getStatusDistribution...');
  const dist = await OrderAnalyticsService.getStatusDistribution(companyId, {});
  console.log(`✓ Total Orders in distribution: ${dist.totalOrders}`);
  dist.distribution.filter((d) => d.count > 0).forEach((d) => {
    console.log(`   - ${d.label} (${d.status}): ${d.count} orders (${d.percentage}%)`);
  });

  // 4. Test Top Products
  console.log('\n[4/10] Testing getTopProducts...');
  const topProducts = await OrderAnalyticsService.getTopProducts(companyId, { limit: 5 });
  console.log(`✓ Top Products by Value: ${topProducts.topByValue.length}`);
  topProducts.topByValue.forEach((p, idx) => {
    console.log(`   #${idx + 1} ${p.productName} (${p.productCode}): ${p.totalQuantity} ${p.unit}, ₹${p.totalOrderValue} across ${p.orderCount} orders`);
  });

  // 5. Test Top Customers
  console.log('\n[5/10] Testing getTopCustomers...');
  const topCustomers = await OrderAnalyticsService.getTopCustomers(companyId, { limit: 5 });
  console.log(`✓ Top Customers: ${topCustomers.topCustomers.length}`);
  topCustomers.topCustomers.forEach((c, idx) => {
    console.log(`   #${idx + 1} ${c.customerName}: ${c.orderCount} orders, ₹${c.totalOrderValue} (AOV: ₹${c.averageOrderValue})`);
  });

  // 6. Test Employee Performance
  console.log('\n[6/10] Testing getEmployeePerformance...');
  const empPerf = await OrderAnalyticsService.getEmployeePerformance(companyId, {});
  console.log(`✓ Employee performance entries: ${empPerf.performance.length}`);
  empPerf.performance.forEach((e) => {
    console.log(`   - ${e.employeeName} (${e.role}): ${e.totalAssigned} orders, ₹${e.totalOrderValue} (Done: ${e.completedOrders}, Pending: ${e.pendingOrders})`);
  });

  // 7. Test Pending Orders
  console.log('\n[7/10] Testing getPendingOrders...');
  const pending = await OrderAnalyticsService.getPendingOrders(companyId, { limit: 5 });
  console.log(`✓ Pending orders count: ${pending.total}`);
  pending.orders.slice(0, 3).forEach((o) => {
    console.log(`   - ${o.orderNumber}: ${o.customerName}, ₹${o.grandTotal}, Status: ${o.status}`);
  });

  // 8. Test Overdue Orders
  console.log('\n[8/10] Testing getOverdueOrders...');
  const overdue = await OrderAnalyticsService.getOverdueOrders(companyId, { limit: 5 });
  console.log(`✓ Overdue orders count: ${overdue.total}`);
  overdue.orders.forEach((o) => {
    console.log(`   - ${o.orderNumber}: ${o.customerName}, ₹${o.grandTotal}, Due: ${o.deliveryDate.split('T')[0]} (${o.daysOverdue} days late)`);
  });

  // 9. Test Upcoming Deliveries
  console.log('\n[9/10] Testing getUpcomingDeliveries...');
  const upcoming = await OrderAnalyticsService.getUpcomingDeliveries(companyId, { limit: 5 });
  console.log(`✓ Upcoming deliveries count: ${upcoming.total}`);
  upcoming.orders.forEach((o) => {
    console.log(`   - ${o.orderNumber}: ${o.customerName}, ₹${o.grandTotal}, Due: ${o.deliveryDate.split('T')[0]} (in ${o.daysRemaining} days)`);
  });

  // 10. Test Cancellation Analysis & Excel Export
  console.log('\n[10/10] Testing getCancellationAnalysis & Excel Export...');
  const cancel = await OrderAnalyticsService.getCancellationAnalysis(companyId, {});
  console.log(`✓ Cancelled orders: ${cancel.cancelledCount}, ₹${cancel.cancelledValue}`);
  cancel.reasonsBreakdown.forEach((r) => {
    console.log(`   - Reason: "${r.reason}": ${r.count} orders (${r.percentage}%), ₹${r.value}`);
  });

  const excelBuffer = await OrderAnalyticsService.exportAnalyticsToExcel(companyId, {});
  console.log(`✓ Excel Workbook generated successfully: ${excelBuffer.length} bytes`);

  console.log('\n======================================================');
  console.log('ALL 10 ADVANCED ORDER ANALYTICS TESTS PASSED WITH 100% SUCCESS!');
  console.log('======================================================');
}

runTests()
  .catch((err) => {
    console.error('Test failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

