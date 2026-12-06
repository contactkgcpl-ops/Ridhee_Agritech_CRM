import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware';
import { HRService } from './hr.service';
import { logActivity } from '../../services/audit.service';

export class HRController {
  // Employees
  static async getEmployees(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employees = await HRService.getEmployees(req.user!.companyId);
      return res.json({ success: true, data: employees });
    } catch (err) { next(err); }
  }

  static async createEmployee(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const employee = await HRService.createEmployee(req.user!.companyId, req.body);
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'HR',
        action: 'ONBOARD_EMPLOYEE',
        entityId: employee.id,
        entityType: 'Employee'
      });
      return res.status(201).json({ success: true, message: 'Employee onboarded', data: employee });
    } catch (err) { next(err); }
  }

  // Attendance
  static async getAttendance(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const records = await HRService.getAttendance(req.user!.companyId, req.query.date as string);
      return res.json({ success: true, data: records });
    } catch (err) { next(err); }
  }

  static async markAttendance(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await HRService.markAttendance(req.body);
      return res.json({ success: true, message: 'Attendance status recorded', data: result });
    } catch (err) { next(err); }
  }

  // Leaves
  static async getLeaves(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const leaves = await HRService.getLeaves(req.user!.companyId);
      return res.json({ success: true, data: leaves });
    } catch (err) { next(err); }
  }

  static async applyLeave(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const leave = await HRService.applyLeave(req.body);
      return res.status(201).json({ success: true, message: 'Leave request submitted', data: leave });
    } catch (err) { next(err); }
  }

  static async updateLeaveStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const leave = await HRService.updateLeaveStatus(req.params.id, req.body.status, req.user!.id);
      return res.json({ success: true, message: `Leave ${req.body.status}`, data: leave });
    } catch (err) { next(err); }
  }

  // Payroll
  static async getPayrollSummary(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const summary = await HRService.getPayrollSummary(req.user!.companyId);
      return res.json({ success: true, data: summary });
    } catch (err) { next(err); }
  }
}

