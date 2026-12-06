import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding rich realistic order data for Analytics...');
  const company = await prisma.company.findFirst();
  if (!company) {
    console.error('No company found in database.');
    return;
  }
  const companyId = company.id;

  const users = await prisma.user.findMany({ where: { companyId } });
  if (users.length === 0) {
    console.error('No users found.');
    return;
  }

  // 1. Ensure Customers
  const customerData = [
    { name: 'Apex Foods Ltd', customerCode: 'CUST-001', phone: '9822001122', email: 'purchase@apexfoods.com', city: 'Mumbai', state: 'Maharashtra', gstin: '27AABCA1234A1Z5' },
    { name: 'Royal Spice Traders', customerCode: 'CUST-002', phone: '9833002233', email: 'orders@royalspice.in', city: 'Pune', state: 'Maharashtra', gstin: '27AABCA5678B1Z2' },
    { name: 'Heritage Organics', customerCode: 'CUST-003', phone: '9844003344', email: 'info@heritageorganics.com', city: 'Ahmedabad', state: 'Gujarat', gstin: '24AABCA9012C1Z8' },
    { name: 'Sunrise Food Distributors', customerCode: 'CUST-004', phone: '9855004455', email: 'trade@sunrisefoods.com', city: 'Bengaluru', state: 'Karnataka', gstin: '29AABCA3456D1Z1' },
    { name: 'Green Harvest Pvt Ltd', customerCode: 'CUST-005', phone: '9866005566', email: 'supply@greenharvest.in', city: 'Delhi', state: 'Delhi', gstin: '07AABCA7890E1Z4' }
  ];

  const customers = [];
  for (const c of customerData) {
    let cust = await prisma.customer.findFirst({ where: { companyId, name: c.name } });
    if (!cust) {
      cust = await prisma.customer.create({
        data: {
          companyId,
          name: c.name,
          customerCode: c.customerCode,
          phone: c.phone,
          email: c.email,
          city: c.city,
          state: c.state,
          billingAddress: `Plot ${Math.floor(Math.random() * 50) + 1}, Industrial Area, ${c.city}`,
          shippingAddress: `Plot ${Math.floor(Math.random() * 50) + 1}, Industrial Area, ${c.city}`,
          gstin: c.gstin,
          isActive: true
        }
      });
    }
    customers.push(cust);
  }

  // 2. Ensure Products
  const prodData = [
    { productName: 'Garam Masala Premium', productCode: 'PRD-GM-01', category: 'Finished Goods', baseUnit: 'KG', sellingPrice: 450 },
    { productName: 'Red Chilli Powder Special', productCode: 'PRD-RC-02', category: 'Finished Goods', baseUnit: 'KG', sellingPrice: 280 },
    { productName: 'Turmeric Powder Agmark', productCode: 'PRD-TP-03', category: 'Finished Goods', baseUnit: 'KG', sellingPrice: 220 },
    { productName: 'Coriander Cumin Blend', productCode: 'PRD-CC-04', category: 'Finished Goods', baseUnit: 'KG', sellingPrice: 320 },
    { productName: 'Kashmiri Mirch Mild', productCode: 'PRD-KM-05', category: 'Finished Goods', baseUnit: 'KG', sellingPrice: 550 }
  ];

  const products = [];
  for (const p of prodData) {
    let prod = await prisma.product.findFirst({ where: { companyId, productName: p.productName } });
    if (!prod) {
      prod = await prisma.product.create({
        data: {
          companyId,
          productName: p.productName,
          productCode: p.productCode,
          category: p.category,
          baseUnit: p.baseUnit,
          sellingPrice: p.sellingPrice,
          status: 'ACTIVE'
        }
      });
    }
    products.push(prod);
  }

  // 3. Create realistic orders across the last 6 months
  const now = new Date();
  const cancellationReasons = [
    'Customer budget revised',
    'Delivery timeline mismatch',
    'Pricing renegotiation failed',
    'Duplicate test order by client',
    'Client opted for internal alternative'
  ];

  const statuses = [
    'COMPLETED', 'COMPLETED', 'COMPLETED',
    'IN_PROGRESS', 'IN_PROGRESS', 'APPROVED',
    'NEW', 'NEW', 'PENDING_APPROVAL', 'ON_HOLD',
    'CANCELLED'
  ];

  // If we already have more than 5 orders, don't re-seed
  const existingCount = await prisma.salesOrder.count({ where: { companyId } });
  if (existingCount > 5) {
    console.log(`Company already has ${existingCount} orders. Skipping seed.`);
    return;
  }

  let orderSeq = 100;

  // Generate 24 orders spread over the last 5 months + current month
  for (let monthOffset = 5; monthOffset >= 0; monthOffset--) {
    const ordersThisMonth = monthOffset === 0 ? 6 : 4;

    for (let i = 0; i < ordersThisMonth; i++) {
      orderSeq++;
      const orderDate = new Date(now.getFullYear(), now.getMonth() - monthOffset, Math.floor(Math.random() * 25) + 1, 10, 30);
      
      // Select status based on month
      let status = statuses[Math.floor(Math.random() * statuses.length)];
      if (monthOffset >= 2 && status !== 'CANCELLED') {
        // Older months mostly completed
        status = 'COMPLETED';
      }

      // Delivery date
      let deliveryDate: Date;
      if (status === 'COMPLETED') {
        deliveryDate = new Date(orderDate.getTime() + (Math.floor(Math.random() * 10) + 5) * 24 * 60 * 60 * 1000);
      } else if (monthOffset === 0 && (i % 3 === 0)) {
        // Overdue order!
        deliveryDate = new Date(now.getTime() - (Math.floor(Math.random() * 5) + 2) * 24 * 60 * 60 * 1000);
        status = 'IN_PROGRESS';
      } else if (monthOffset === 0 && (i % 3 === 1)) {
        // Upcoming delivery in next 4 days!
        deliveryDate = new Date(now.getTime() + (Math.floor(Math.random() * 5) + 1) * 24 * 60 * 60 * 1000);
        status = 'APPROVED';
      } else {
        deliveryDate = new Date(orderDate.getTime() + 15 * 24 * 60 * 60 * 1000);
      }

      const cust = customers[Math.floor(Math.random() * customers.length)];
      const assignedUser = users[Math.floor(Math.random() * users.length)];

      // Pick 1-3 products
      const numItems = Math.floor(Math.random() * 2) + 1;
      const selectedProds = [...products].sort(() => 0.5 - Math.random()).slice(0, numItems);

      let subTotal = 0;
      let totalTax = 0;
      const itemsData = selectedProds.map((prod) => {
        const qty = Math.floor(Math.random() * 50) + 10;
        const rate = Number(prod.sellingPrice) || 300;
        const lineTotal = qty * rate;
        const taxRate = 18;
        const tax = lineTotal * 0.18;
        subTotal += lineTotal;
        totalTax += tax;

        return {
          productId: prod.id,
          productCodeSnapshot: prod.productCode,
          productNameSnapshot: prod.productName,
          quantity: qty,
          unit: prod.baseUnit || 'KG',
          unitRate: rate,
          discountPercent: 0,
          discountAmount: 0,
          taxRate,
          taxableAmount: lineTotal,
          taxAmount: tax,
          totalAmount: lineTotal + tax
        };
      });

      const grandTotal = subTotal + totalTax;
      let paymentStatus = 'UNPAID';
      let paidAmount = 0;
      let remainingAmount = grandTotal;

      if (status === 'COMPLETED') {
        paymentStatus = 'PAID';
        paidAmount = grandTotal;
        remainingAmount = 0;
      } else if (status === 'IN_PROGRESS' || status === 'APPROVED') {
        paymentStatus = 'PARTIALLY_PAID';
        paidAmount = Math.round(grandTotal * 0.3);
        remainingAmount = grandTotal - paidAmount;
      }

      const isCancelled = status === 'CANCELLED';
      const cancelReason = isCancelled ? cancellationReasons[Math.floor(Math.random() * cancellationReasons.length)] : null;
      const orderNumber = `ORD-${orderDate.getFullYear()}-${String(orderSeq).padStart(5, '0')}`;

      const createdOrder = await prisma.salesOrder.create({
        data: {
          companyId,
          orderNumber,
          orderDate,
          customerId: cust.id,
          deliveryDate,
          subTotal,
          discountAmount: 0,
          taxableAmount: subTotal,
          taxAmount: totalTax,
          cgstAmount: totalTax / 2,
          sgstAmount: totalTax / 2,
          igstAmount: 0,
          grandTotal,
          status,
          paymentStatus,
          advancePercentage: paidAmount > 0 ? 30 : 0,
          advanceAmount: paidAmount,
          paidAmount,
          remainingAmount,
          deliveryLocation: cust.city,
          deliveryContactPerson: cust.name,
          deliveryContactPhone: cust.phone,
          priority: i % 4 === 0 ? 'HIGH' : i % 2 === 0 ? 'MEDIUM' : 'LOW',
          assignedToId: assignedUser.id,
          createdById: assignedUser.id,
          cancelledAt: isCancelled ? new Date(orderDate.getTime() + 2 * 24 * 60 * 60 * 1000) : null,
          cancellationReason: cancelReason,
          items: {
            create: itemsData
          },
          activities: {
            create: [
              {
                activityType: 'CREATED',
                description: `Order ${orderNumber} created with total value ₹${grandTotal.toFixed(2)}`,
                performedById: assignedUser.id,
                performedByName: `${assignedUser.firstName} ${assignedUser.lastName}`
              }
            ]
          }
        }
      });
    }
  }

  console.log('Successfully seeded rich order analytics data!');
}

main()
  .catch((e) => {
    console.error('Error seeding order analytics:', e);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
