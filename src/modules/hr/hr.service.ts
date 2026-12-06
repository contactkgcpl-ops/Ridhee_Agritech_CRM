import { prisma } from '../../config/db';
import { generateDocumentNumber } from '../../services/documentSequence.service';

export class HRService {
  // ==========================================
  // EMPLOYEES
  // ==========================================
  static async getEmployees(companyId: string) {
    return prisma.employee.findMany({
      where: { companyId, isActive: true },
      include: {
        department: { select: { id: true, name: true, code: true } },
        attendance: {
          take: 5,
          orderBy: { date: 'desc' }
        },
        leaves: {
          take: 3,
          orderBy: { createdAt: 'desc' }
        }
      },
      orderBy: { employeeCode: 'asc' }
    });
  }

  static async createEmployee(companyId: string, data: any) {
    const employeeCode = data.employeeCode || (await generateDocumentNumber(companyId, 'EMPLOYEE', 'EMP'));

    return prisma.employee.create({
      data: {
        companyId,
        employeeCode,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        departmentId: data.departmentId,
        designation: data.designation,
        joiningDate: new Date(data.joiningDate),
        basicSalary: Number(data.basicSalary || 30000),
        hra: Number(data.hra || 12000),
        conveyance: Number(data.conveyance || 3000),
        allowances: Number(data.allowances || 5000)
      },
      include: { department: true }
    });
  }

  // ==========================================
  // ATTENDANCE
  // ==========================================
  static async getAttendance(companyId: string, dateStr?: string) {
    const targetDate = dateStr ? new Date(dateStr) : new Date();
    const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

    return prisma.attendance.findMany({
      where: {
        employee: { companyId },
        date: { gte: startOfDay, lte: endOfDay }
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
            designation: true
          }
        }
      }
    });
  }

  static async markAttendance(data: { employeeId: string; date?: string; status: string }) {
    const d = data.date ? new Date(data.date) : new Date();
    d.setHours(0, 0, 0, 0);

    return prisma.attendance.upsert({
      where: {
        employeeId_date: {
          employeeId: data.employeeId,
          date: d
        }
      },
      update: {
        status: data.status,
        checkIn: data.status === 'PRESENT' ? new Date() : null
      },
      create: {
        employeeId: data.employeeId,
        date: d,
        status: data.status,
        checkIn: data.status === 'PRESENT' ? new Date() : null
      }
    });
  }

  // ==========================================
  // LEAVES
  // ==========================================
  static async getLeaves(companyId: string) {
    return prisma.leave.findMany({
      where: { employee: { companyId } },
      include: {
        employee: { select: { firstName: true, lastName: true, employeeCode: true, designation: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  static async applyLeave(data: any) {
    return prisma.leave.create({
      data: {
        employeeId: data.employeeId,
        leaveType: data.leaveType || 'CASUAL',
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        totalDays: Number(data.totalDays || 1),
        reason: data.reason,
        status: 'PENDING'
      }
    });
  }

  static async updateLeaveStatus(id: string, status: string, userId: string) {
    return prisma.leave.update({
      where: { id },
      data: {
        status,
        approvedById: userId
      }
    });
  }

  // ==========================================
  // PAYROLL SUMMARY
  // ==========================================
  static async getPayrollSummary(companyId: string, month?: number, year?: number) {
    const employees = await prisma.employee.findMany({
      where: { companyId, isActive: true },
      include: { department: true }
    });

    const payrollRecords = employees.map(emp => {
      const basic = Number(emp.basicSalary);
      const hra = Number(emp.hra);
      const conv = Number(emp.conveyance);
      const allow = Number(emp.allowances);
      const gross = basic + hra + conv + allow;
      const pfDeduction = basic * 0.12; // Standard 12% PF
      const ptDeduction = 200; // Professional Tax
      const totalDeductions = pfDeduction + ptDeduction;
      const netSalary = gross - totalDeductions;

      return {
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        employeeName: `${emp.firstName} ${emp.lastName}`,
        department: emp.department.name,
        designation: emp.designation,
        basicSalary: basic,
        hra,
        conveyance: conv,
        allowances: allow,
        grossSalary: gross,
        deductions: totalDeductions,
        netSalary
      };
    });

    const totalGross = payrollRecords.reduce((sum, r) => sum + r.grossSalary, 0);
    const totalNet = payrollRecords.reduce((sum, r) => sum + r.netSalary, 0);

    return {
      payrollRecords,
      summary: {
        totalEmployees: employees.length,
        totalGrossPay: totalGross,
        totalNetPay: totalNet
      }
    };
  }
}

