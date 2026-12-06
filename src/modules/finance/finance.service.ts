import { prisma } from '../../config/db';
import { generateDocumentNumber } from '../../services/documentSequence.service';

export class FinanceService {
  // ==========================================
  // CHART OF ACCOUNTS (COA)
  // ==========================================
  static async getAccounts(companyId: string) {
    return prisma.account.findMany({
      where: { companyId, isActive: true },
      orderBy: { accountCode: 'asc' }
    });
  }

  static async createAccount(companyId: string, data: any) {
    return prisma.account.create({
      data: {
        companyId,
        accountCode: data.accountCode,
        name: data.name,
        accountType: data.accountType,
        category: data.category,
        currentBalance: Number(data.openingBalance || 0)
      }
    });
  }

  // ==========================================
  // JOURNAL ENTRIES (DOUBLE-ENTRY)
  // ==========================================
  static async getJournalEntries(companyId: string) {
    return prisma.journalEntry.findMany({
      where: { companyId },
      include: {
        lines: {
          include: { account: { select: { accountCode: true, name: true, accountType: true } } }
        }
      },
      orderBy: { entryDate: 'desc' }
    });
  }

  static async createJournalEntry(companyId: string, data: any) {
    const entryNumber = await generateDocumentNumber(companyId, 'JOURNAL', 'JV');

    // Strict Double-Entry Invariant: Total Debits MUST equal Total Credits!
    let totalDebit = 0;
    let totalCredit = 0;

    const linesData = data.lines.map((ln: any) => {
      const dr = Number(ln.debit || 0);
      const cr = Number(ln.credit || 0);
      totalDebit += dr;
      totalCredit += cr;

      return {
        accountId: ln.accountId,
        debit: dr,
        credit: cr,
        description: ln.description
      };
    });

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new Error(`Double-entry violation: Total debits (${totalDebit.toFixed(2)}) must equal total credits (${totalCredit.toFixed(2)})`);
    }

    return prisma.$transaction(async (tx) => {
      const entry = await tx.journalEntry.create({
        data: {
          companyId,
          entryNumber,
          entryDate: data.entryDate ? new Date(data.entryDate) : new Date(),
          referenceType: data.referenceType || 'MANUAL',
          referenceId: data.referenceId || null,
          narration: data.narration,
          isPosted: true,
          lines: { create: linesData }
        },
        include: { lines: true }
      });

      // Update account balances based on account types
      for (const line of entry.lines) {
        const account = await tx.account.findUnique({ where: { id: line.accountId } });
        if (account) {
          // Assets & Expenses increase with Debit, decrease with Credit
          // Liabilities, Equity & Revenue increase with Credit, decrease with Debit
          const isDebitNormal = ['ASSET', 'EXPENSE'].includes(account.accountType);
          const balanceChange = isDebitNormal
            ? Number(line.debit) - Number(line.credit)
            : Number(line.credit) - Number(line.debit);

          await tx.account.update({
            where: { id: line.accountId },
            data: { currentBalance: { increment: balanceChange } }
          });
        }
      }

      return entry;
    });
  }

  // ==========================================
  // FINANCIAL STATEMENTS (P&L, TRIAL BALANCE, BALANCE SHEET)
  // ==========================================
  static async getFinancialReports(companyId: string) {
    const accounts = await prisma.account.findMany({
      where: { companyId, isActive: true },
      orderBy: { accountCode: 'asc' }
    });

    // 1. Trial Balance
    const trialBalance = accounts.map(acc => {
      const balance = Number(acc.currentBalance);
      const isDebitNormal = ['ASSET', 'EXPENSE'].includes(acc.accountType);
      return {
        accountCode: acc.accountCode,
        name: acc.name,
        accountType: acc.accountType,
        debit: isDebitNormal ? (balance >= 0 ? balance : 0) : (balance < 0 ? Math.abs(balance) : 0),
        credit: !isDebitNormal ? (balance >= 0 ? balance : 0) : (balance < 0 ? Math.abs(balance) : 0)
      };
    });

    const totalDebits = trialBalance.reduce((sum, r) => sum + r.debit, 0);
    const totalCredits = trialBalance.reduce((sum, r) => sum + r.credit, 0);

    // 2. Profit & Loss (P&L)
    const revenueAccounts = accounts.filter(a => a.accountType === 'REVENUE');
    const expenseAccounts = accounts.filter(a => a.accountType === 'EXPENSE');

    const totalRevenue = revenueAccounts.reduce((sum, a) => sum + Math.abs(Number(a.currentBalance)), 0);
    const totalExpenses = expenseAccounts.reduce((sum, a) => sum + Math.abs(Number(a.currentBalance)), 0);
    const netProfit = totalRevenue - totalExpenses;

    // 3. Balance Sheet
    const assetAccounts = accounts.filter(a => a.accountType === 'ASSET');
    const liabilityAccounts = accounts.filter(a => a.accountType === 'LIABILITY');
    const equityAccounts = accounts.filter(a => a.accountType === 'EQUITY');

    const totalAssets = assetAccounts.reduce((sum, a) => sum + Number(a.currentBalance), 0);
    const totalLiabilities = liabilityAccounts.reduce((sum, a) => sum + Number(a.currentBalance), 0);
    const totalEquity = equityAccounts.reduce((sum, a) => sum + Number(a.currentBalance), 0);

    // 4. GST Summary
    const salesInvoices = await prisma.salesInvoice.findMany({
      where: { companyId, status: 'POSTED' },
      select: { taxableAmount: true, cgstAmount: true, sgstAmount: true, igstAmount: true, totalTax: true }
    });

    const gstSummary = {
      totalTaxableSales: salesInvoices.reduce((sum, i) => sum + Number(i.taxableAmount), 0),
      cgstCollected: salesInvoices.reduce((sum, i) => sum + Number(i.cgstAmount), 0),
      sgstCollected: salesInvoices.reduce((sum, i) => sum + Number(i.sgstAmount), 0),
      igstCollected: salesInvoices.reduce((sum, i) => sum + Number(i.igstAmount), 0),
      totalGstCollected: salesInvoices.reduce((sum, i) => sum + Number(i.totalTax), 0)
    };

    return {
      trialBalance: {
        records: trialBalance,
        totalDebits,
        totalCredits
      },
      profitAndLoss: {
        revenues: revenueAccounts.map(r => ({ code: r.accountCode, name: r.name, amount: Math.abs(Number(r.currentBalance)) })),
        expenses: expenseAccounts.map(e => ({ code: e.accountCode, name: e.name, amount: Math.abs(Number(e.currentBalance)) })),
        totalRevenue,
        totalExpenses,
        netProfit
      },
      balanceSheet: {
        assets: assetAccounts.map(a => ({ code: a.accountCode, name: a.name, amount: Number(a.currentBalance) })),
        liabilities: liabilityAccounts.map(l => ({ code: l.accountCode, name: l.name, amount: Number(l.currentBalance) })),
        equity: equityAccounts.map(e => ({ code: e.accountCode, name: e.name, amount: Number(e.currentBalance) })),
        totalAssets,
        totalLiabilities,
        totalEquity
      },
      gstSummary
    };
  }
}

