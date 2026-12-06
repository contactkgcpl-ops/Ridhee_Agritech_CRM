import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth.middleware';

export function requirePermission(module: string, action: string) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: No active session'
      });
    }

    // Super Admin bypass
    if (req.user.roles.includes('SUPER_ADMIN') || req.user.permissions.includes('*')) {
      return next();
    }

    const requiredKey = `${module.toUpperCase()}:${action.toUpperCase()}`;
    const moduleWildcard = `${module.toUpperCase()}:*`;
    const dotKey = `${module.toLowerCase()}.${action.toLowerCase()}`;

    const hasPermission = req.user.permissions.some((p: string) => {
      const pUpper = p.toUpperCase();
      return (
        pUpper === requiredKey ||
        pUpper === moduleWildcard ||
        p.toLowerCase() === dotKey ||
        p === '*'
      );
    });

    if (hasPermission) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: `Forbidden: Missing required permission [${requiredKey}]`
    });
  };
}

