import { prisma } from '../../config/db';
import { generateDocumentNumber } from '../../services/documentSequence.service';

export class ExpenseService {
  // ==========================================
  // 1. EXPENSE DASHBOARD
  // ==========================================
  static async getExpenseDashboard(companyId: string) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

    const [monthExpenses, todayExpenses, allExpenses, recentExpenses] = await Promise.all([
      prisma.expense.aggregate({
        where: { companyId, expenseDate: { gte: startOfMonth } },
        _sum: { amount: true, totalAmount: true }
      }),
      prisma.expense.aggregate({
        where: { companyId, expenseDate: { gte: startOfDay } },
        _sum: { amount: true, totalAmount: true }
      }),
      prisma.expense.findMany({
        where: { companyId },
        include: { category: true }
      }),
      prisma.expense.findMany({
        where: { companyId },
        include: { category: true },
        orderBy: { expenseDate: 'desc' },
        take: 10
      })
    ]);

    // Category-wise Breakdown
    const catMap = new Map<string, { name: string; value: number; amount: number; count: number }>();
    allExpenses.forEach((exp) => {
      const catName = exp.category?.name || 'Uncategorized';
      const existing = catMap.get(catName) || { name: catName, value: 0, amount: 0, count: 0 };
      existing.amount += Number(exp.amount);
      existing.value += Number(exp.amount);
      existing.count += 1;
      catMap.set(catName, existing);
    });

    const categoryBreakdown = Array.from(catMap.values()).sort((a, b) => b.value - a.value);
    const highestCategory = categoryBreakdown.length > 0 ? categoryBreakdown[0].name : 'N/A';

    // Monthly Trend (Last 6 Months)
    const monthlyMap = new Map<string, number>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleString('default', { month: 'short', year: '2-digit' });
      monthlyMap.set(key, 0);
    }

    allExpenses.forEach((exp) => {
      const expDate = new Date(exp.expenseDate);
      const key = expDate.toLocaleString('default', { month: 'short', year: '2-digit' });
      if (monthlyMap.has(key)) {
        monthlyMap.set(key, (monthlyMap.get(key) || 0) + Number(exp.amount));
      }
    });

    const monthlyTrend = Array.from(monthlyMap.entries()).map(([month, val]) => ({
      month,
      amount: val,
      total: val
    }));

    const thisMonthVal = Number(monthExpenses._sum.amount || 0);
    const todayVal = Number(todayExpenses._sum.amount || 0);

    return {
      thisMonthExpenses: thisMonthVal,
      todayExpenses: todayVal,
      totalExpensesThisMonth: thisMonthVal,
      totalExpensesToday: todayVal,
      totalExpensesAllTime: allExpenses.reduce((s, e) => s + Number(e.amount), 0),
      highestCategory,
      categoryBreakdown,
      monthlyTrend,
      recentExpenses: recentExpenses.map((exp) => ({
        id: exp.id,
        expenseNumber: exp.expenseNumber,
        expenseDate: exp.expenseDate,
        category: exp.category?.name,
        title: exp.title,
        amount: Number(exp.amount),
        totalAmount: Number(exp.totalAmount),
        paymentMethod: exp.paymentMethod,
        paidTo: exp.paidTo || '—',
        referenceNumber: exp.referenceNumber || '—'
      }))
    };
  }

  // ==========================================
  // 2. EXPENSES LISTING
  // ==========================================
  static async getExpenses(
    companyId: string,
    query: {
      categoryId?: string;
      startDate?: string;
      endDate?: string;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = { companyId };
    if (query.categoryId) where.categoryId = query.categoryId;

    if (query.startDate || query.endDate) {
      where.expenseDate = {};
      if (query.startDate) where.expenseDate.gte = new Date(query.startDate);
      if (query.endDate) {
        const eDate = new Date(query.endDate);
        eDate.setHours(23, 59, 59, 999);
        where.expenseDate.lte = eDate;
      }
    }

    if (query.search) {
      where.OR = [
        { expenseNumber: { contains: query.search } },
        { title: { contains: query.search } },
        { paidTo: { contains: query.search } },
        { referenceNumber: { contains: query.search } }
      ];
    }

    const [expenses, total] = await Promise.all([
      prisma.expense.findMany({
        where,
        include: { category: true },
        orderBy: { expenseDate: 'desc' },
        skip,
        take: limit
      }),
      prisma.expense.count({ where })
    ]);

    return {
      expenses: expenses.map((exp) => ({
        id: exp.id,
        expenseNumber: exp.expenseNumber,
        expenseDate: exp.expenseDate,
        categoryId: exp.categoryId,
        categoryName: exp.category?.name || 'General',
        title: exp.title,
        description: exp.description || '',
        amount: Number(exp.amount),
        gstAmount: Number(exp.gstAmount || 0),
        totalAmount: Number(exp.totalAmount),
        paymentMethod: exp.paymentMethod,
        paidTo: exp.paidTo || '',
        referenceNumber: exp.referenceNumber || '',
        notes: exp.notes || ''
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    };
  }

  // ==========================================
  // 3. CATEGORIES
  // ==========================================
  static async getCategories(companyId: string) {
    return prisma.expenseCategory.findMany({
      where: { companyId },
      orderBy: { name: 'asc' }
    });
  }

  static async createCategory(companyId: string, data: { name: string; description?: string }) {
    return prisma.expenseCategory.upsert({
      where: {
        companyId_name: {
          companyId,
          name: data.name.trim()
        }
      },
      update: { description: data.description },
      create: {
        companyId,
        name: data.name.trim(),
        description: data.description,
        isDefault: false
      }
    });
  }

  // ==========================================
  // 4. CREATE EXPENSE
  // ==========================================
  static async createExpense(companyId: string, userId: string, data: any) {
    const expenseNumber = await generateDocumentNumber(companyId, 'EXPENSE', 'EXP');
    const amount = Number(data.amount || 0);
    const gstAmount = Number(data.gstAmount || 0);
    const totalAmount = amount + gstAmount;

    return prisma.expense.create({
      data: {
        companyId,
        expenseNumber,
        expenseDate: data.expenseDate ? new Date(data.expenseDate) : new Date(),
        categoryId: data.categoryId,
        title: data.title.trim(),
        description: data.description || null,
        amount,
        gstAmount,
        totalAmount,
        paymentMethod: data.paymentMethod || 'BANK_TRANSFER',
        paidTo: data.paidTo || null,
        referenceNumber: data.referenceNumber || null,
        attachmentUrl: data.attachmentUrl || null,
        notes: data.notes || null,
        createdById: userId
      },
      include: { category: true }
    });
  }

  // ==========================================
  // 5. UPDATE EXPENSE
  // ==========================================
  static async updateExpense(companyId: string, id: string, data: any) {
    const existing = await prisma.expense.findFirst({ where: { id, companyId } });
    if (!existing) throw new Error('Expense not found');

    const amount = data.amount !== undefined ? Number(data.amount) : Number(existing.amount);
    const gstAmount = data.gstAmount !== undefined ? Number(data.gstAmount) : Number(existing.gstAmount);
    const totalAmount = amount + gstAmount;

    return prisma.expense.update({
      where: { id },
      data: {
        expenseDate: data.expenseDate ? new Date(data.expenseDate) : undefined,
        categoryId: data.categoryId,
        title: data.title ? data.title.trim() : undefined,
        description: data.description,
        amount,
        gstAmount,
        totalAmount,
        paymentMethod: data.paymentMethod,
        paidTo: data.paidTo,
        referenceNumber: data.referenceNumber,
        notes: data.notes
      },
      include: { category: true }
    });
  }

  // ==========================================
  // 6. DELETE EXPENSE
  // ==========================================
  static async deleteExpense(companyId: string, id: string) {
    const existing = await prisma.expense.findFirst({ where: { id, companyId } });
    if (!existing) throw new Error('Expense not found');
    return prisma.expense.delete({ where: { id } });
  }
}

