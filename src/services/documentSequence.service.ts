import { prisma } from '../config/db';

export function getCurrentFinancialYear(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1-12
  // Indian FY: April to March
  if (month >= 4) {
    const nextYear = (year + 1).toString().slice(-2);
    return `${year.toString().slice(-2)}-${nextYear}`;
  } else {
    const prevYear = (year - 1).toString().slice(-2);
    return `${prevYear}-${year.toString().slice(-2)}`;
  }
}

export async function generateDocumentNumber(
  companyId: string,
  documentType: string,
  defaultPrefix: string,
  client: any = prisma
): Promise<string> {
  const financialYear = getCurrentFinancialYear();

  // Find or create sequence
  let seq = await client.documentSequence.findUnique({
    where: {
      companyId_documentType_financialYear: {
        companyId,
        documentType,
        financialYear
      }
    }
  });

  if (!seq) {
    seq = await client.documentSequence.create({
      data: {
        companyId,
        documentType,
        prefix: defaultPrefix,
        financialYear,
        nextNumber: 1,
        padding: 4
      }
    });
  }

  const currentNumber = seq.nextNumber;

  // Increment sequence
  await client.documentSequence.update({
    where: { id: seq.id },
    data: { nextNumber: currentNumber + 1 }
  });

  const paddedNum = currentNumber.toString().padStart(seq.padding, '0');
  return `${seq.prefix}/${financialYear}/${paddedNum}`;
}
