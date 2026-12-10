import { Router } from 'express';
import { ProductController } from './product.controller';
import { authenticateToken } from '../../middleware/auth.middleware';
import { requirePermission } from '../../middleware/rbac.middleware';

const router = Router();

// ==========================================
// PRODUCTS & RECIPES ROUTES
// ==========================================

// Raw Materials lookup, creation & management
router.get(
  '/raw-materials',
  authenticateToken,
  requirePermission('INVENTORY', 'VIEW'),
  ProductController.getRawMaterials
);
router.post(
  '/raw-materials',
  authenticateToken,
  requirePermission('INVENTORY', 'CREATE'),
  ProductController.createRawMaterial
);
router.put(
  '/raw-materials/:id',
  authenticateToken,
  requirePermission('INVENTORY', 'EDIT'),
  ProductController.updateRawMaterial
);
router.delete(
  '/raw-materials/:id',
  authenticateToken,
  requirePermission('INVENTORY', 'DELETE'),
  ProductController.deleteRawMaterial
);

// Products CRUD
router.get(
  '/',
  authenticateToken,
  requirePermission('INVENTORY', 'VIEW'),
  ProductController.getProducts
);
router.post(
  '/',
  authenticateToken,
  requirePermission('INVENTORY', 'CREATE'),
  ProductController.createProduct
);
router.get(
  '/:id',
  authenticateToken,
  requirePermission('INVENTORY', 'VIEW'),
  ProductController.getProductById
);
router.put(
  '/:id',
  authenticateToken,
  requirePermission('INVENTORY', 'EDIT'),
  ProductController.updateProduct
);
router.patch(
  '/:id/status',
  authenticateToken,
  requirePermission('INVENTORY', 'EDIT'),
  ProductController.updateProductStatus
);
router.delete(
  '/:id',
  authenticateToken,
  requirePermission('INVENTORY', 'DELETE'),
  ProductController.deleteProduct
);

// Pack Variants
router.post(
  '/:id/variants',
  authenticateToken,
  requirePermission('INVENTORY', 'EDIT'),
  ProductController.createProductVariant
);
router.put(
  '/:id/variants/:variantId',
  authenticateToken,
  requirePermission('INVENTORY', 'EDIT'),
  ProductController.updateProductVariant
);
router.delete(
  '/:id/variants/:variantId',
  authenticateToken,
  requirePermission('INVENTORY', 'EDIT'),
  ProductController.deleteProductVariant
);

// Recipes
router.get(
  '/:id/recipes',
  authenticateToken,
  requirePermission('INVENTORY', 'VIEW'),
  ProductController.getProductRecipes
);
router.get(
  '/:id/recipe',
  authenticateToken,
  requirePermission('INVENTORY', 'VIEW'),
  ProductController.getActiveRecipe
);
router.post(
  '/:id/recipe',
  authenticateToken,
  requirePermission('INVENTORY', 'EDIT'),
  ProductController.saveRecipe
);

export default router;

