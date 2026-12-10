import { Router } from 'express';
import { ProductController } from './product.controller';
import { authenticateToken } from '../../middleware/auth.middleware';
import { requirePermission } from '../../middleware/rbac.middleware';

const router = Router();

// ==========================================
// 1. PRODUCT MASTERS (CATEGORY, UNIT, BRAND)
// ==========================================
router.get('/categories', authenticateToken, requirePermission('INVENTORY', 'VIEW'), ProductController.getCategories);
router.post('/categories', authenticateToken, requirePermission('INVENTORY', 'CREATE'), ProductController.createCategory);
router.put('/categories/:id', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.updateCategory);
router.patch('/categories/:id/status', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.toggleCategoryStatus);

router.get('/units', authenticateToken, requirePermission('INVENTORY', 'VIEW'), ProductController.getUnits);
router.post('/units', authenticateToken, requirePermission('INVENTORY', 'CREATE'), ProductController.createUnit);
router.put('/units/:id', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.updateUnit);
router.patch('/units/:id/status', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.toggleUnitStatus);

router.get('/brands', authenticateToken, requirePermission('INVENTORY', 'VIEW'), ProductController.getBrands);
router.post('/brands', authenticateToken, requirePermission('INVENTORY', 'CREATE'), ProductController.createBrand);
router.put('/brands/:id', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.updateBrand);
router.patch('/brands/:id/status', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.toggleBrandStatus);

// ==========================================
// 2. PACK SIZE / SKU & SELLING PRICE MANAGEMENT
// ==========================================
router.get('/skus', authenticateToken, requirePermission('INVENTORY', 'VIEW'), ProductController.getAllSkus);
router.get('/selling-prices', authenticateToken, requirePermission('INVENTORY', 'VIEW'), ProductController.getSellingPrices);
router.post('/selling-prices', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.updateSellingPrice);

// ==========================================
// 3. RECIPE / BOM & LEGACY RAW MATERIALS HELPERS
// ==========================================
router.get('/recipes', authenticateToken, requirePermission('INVENTORY', 'VIEW'), ProductController.getAllRecipes);
router.get('/raw-materials', authenticateToken, requirePermission('INVENTORY', 'VIEW'), ProductController.getRawMaterials);
router.post('/raw-materials', authenticateToken, requirePermission('INVENTORY', 'CREATE'), ProductController.createRawMaterial);
router.put('/raw-materials/:id', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.updateRawMaterial);
router.delete('/raw-materials/:id', authenticateToken, requirePermission('INVENTORY', 'DELETE'), ProductController.deleteRawMaterial);

// ==========================================
// 4. PRODUCTS CRUD (RM / PM / FG)
// ==========================================
router.get('/', authenticateToken, requirePermission('INVENTORY', 'VIEW'), ProductController.getProducts);
router.post('/', authenticateToken, requirePermission('INVENTORY', 'CREATE'), ProductController.createProduct);
router.get('/:id', authenticateToken, requirePermission('INVENTORY', 'VIEW'), ProductController.getProductById);
router.put('/:id', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.updateProduct);
router.patch('/:id/status', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.updateProductStatus);
router.delete('/:id', authenticateToken, requirePermission('INVENTORY', 'DELETE'), ProductController.deleteProduct);

// Pack Variants (FG SKUs)
router.post('/:id/variants', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.createProductVariant);
router.put('/:id/variants/:variantId', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.updateProductVariant);
router.patch('/:id/variants/:variantId/status', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.toggleVariantStatus);
router.delete('/:id/variants/:variantId', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.deleteProductVariant);

// Single Active Recipe per FG Product
router.get('/:id/recipes', authenticateToken, requirePermission('INVENTORY', 'VIEW'), ProductController.getProductRecipes);
router.get('/:id/recipe', authenticateToken, requirePermission('INVENTORY', 'VIEW'), ProductController.getActiveRecipe);
router.post('/:id/recipe', authenticateToken, requirePermission('INVENTORY', 'EDIT'), ProductController.saveRecipe);

export default router;
