import { Router } from 'express';
import { HRController } from './hr.controller';
import { authenticateToken } from '../../middleware/auth.middleware';
import { requirePermission } from '../../middleware/rbac.middleware';

const router = Router();

// Employees
router.get('/employees', authenticateToken, requirePermission('HR', 'VIEW'), HRController.getEmployees);
router.post('/employees', authenticateToken, requirePermission('HR', 'CREATE'), HRController.createEmployee);

// Attendance
router.get('/attendance', authenticateToken, requirePermission('HR', 'VIEW'), HRController.getAttendance);
router.post('/attendance/mark', authenticateToken, requirePermission('HR', 'CREATE'), HRController.markAttendance);

// Leaves
router.get('/leaves', authenticateToken, requirePermission('HR', 'VIEW'), HRController.getLeaves);
router.post('/leaves', authenticateToken, requirePermission('HR', 'CREATE'), HRController.applyLeave);
router.put('/leaves/:id/status', authenticateToken, requirePermission('HR', 'APPROVE'), HRController.updateLeaveStatus);

// Payroll
router.get('/payroll', authenticateToken, requirePermission('HR', 'VIEW'), HRController.getPayrollSummary);

export default router;

