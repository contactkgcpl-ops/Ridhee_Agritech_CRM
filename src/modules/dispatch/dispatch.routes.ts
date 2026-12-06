import { Router } from 'express';
import { DispatchController } from './dispatch.controller';
import { authenticateToken } from '../../middleware/auth.middleware';
import { requirePermission } from '../../middleware/rbac.middleware';

const router = Router();

router.get('/notes', authenticateToken, requirePermission('DISPATCH', 'VIEW'), DispatchController.getDispatchNotes);
router.post('/notes', authenticateToken, requirePermission('DISPATCH', 'APPROVE'), DispatchController.createDispatch);

export default router;

