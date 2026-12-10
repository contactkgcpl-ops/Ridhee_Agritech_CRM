import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware';
import { ProductService } from './product.service';
import { logActivity } from '../../services/audit.service';

export class ProductController {
  // ==========================================
  // MASTERS (CATEGORIES, UNITS, BRANDS)
  // ==========================================

  static async getCategories(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.getCategories(req.user!.companyId);
      return res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  static async createCategory(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.createCategory(req.user!.companyId, req.body);
      return res.status(201).json({ success: true, message: 'Category created', data });
    } catch (err) {
      next(err);
    }
  }

  static async updateCategory(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.updateCategory(req.params.id, req.user!.companyId, req.body);
      return res.json({ success: true, message: 'Category updated', data });
    } catch (err) {
      next(err);
    }
  }

  static async toggleCategoryStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.toggleCategoryStatus(req.params.id, req.user!.companyId);
      return res.json({ success: true, message: 'Category status updated', data });
    } catch (err) {
      next(err);
    }
  }

  static async getUnits(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.getUnits(req.user!.companyId);
      return res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  static async createUnit(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.createUnit(req.user!.companyId, req.body);
      return res.status(201).json({ success: true, message: 'Unit created', data });
    } catch (err) {
      next(err);
    }
  }

  static async updateUnit(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.updateUnit(req.params.id, req.user!.companyId, req.body);
      return res.json({ success: true, message: 'Unit updated', data });
    } catch (err) {
      next(err);
    }
  }

  static async toggleUnitStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.toggleUnitStatus(req.params.id, req.user!.companyId);
      return res.json({ success: true, message: 'Unit status updated', data });
    } catch (err) {
      next(err);
    }
  }

  static async getBrands(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.getBrands(req.user!.companyId);
      return res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  static async createBrand(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.createBrand(req.user!.companyId, req.body);
      return res.status(201).json({ success: true, message: 'Brand created', data });
    } catch (err) {
      next(err);
    }
  }

  static async updateBrand(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.updateBrand(req.params.id, req.user!.companyId, req.body);
      return res.json({ success: true, message: 'Brand updated', data });
    } catch (err) {
      next(err);
    }
  }

  static async toggleBrandStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.toggleBrandStatus(req.params.id, req.user!.companyId);
      return res.json({ success: true, message: 'Brand status updated', data });
    } catch (err) {
      next(err);
    }
  }

  // ==========================================
  // PRODUCTS (RM / PM / FG)
  // ==========================================

  static async getProducts(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await ProductService.getProducts(req.user!.companyId, req.query);
      return res.json({
        success: true,
        data: result.products,
        ...result
      });
    } catch (err) {
      next(err);
    }
  }

  static async getProductById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const product = await ProductService.getProductById(req.params.id, req.user!.companyId);
      return res.json({ success: true, data: product });
    } catch (err) {
      next(err);
    }
  }

  static async createProduct(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const product = await ProductService.createProduct(
        req.user!.companyId,
        req.user!.id,
        req.body
      );

      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'PRODUCTS',
        action: 'CREATE_PRODUCT',
        entityId: product.id,
        entityType: 'Product'
      });

      return res.status(201).json({
        success: true,
        message: 'Product created successfully',
        data: product
      });
    } catch (err) {
      next(err);
    }
  }

  static async updateProduct(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const product = await ProductService.updateProduct(
        req.params.id,
        req.user!.companyId,
        req.body
      );

      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'PRODUCTS',
        action: 'UPDATE_PRODUCT',
        entityId: product.id,
        entityType: 'Product'
      });

      return res.json({
        success: true,
        message: 'Product updated successfully',
        data: product
      });
    } catch (err) {
      next(err);
    }
  }

  static async updateProductStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const product = await ProductService.updateProductStatus(
        req.params.id,
        req.user!.companyId,
        req.body.status
      );

      return res.json({
        success: true,
        message: `Product marked as ${req.body.status}`,
        data: product
      });
    } catch (err) {
      next(err);
    }
  }

  static async deleteProduct(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const product = await ProductService.deleteProduct(req.params.id, req.user!.companyId);
      return res.json({
        success: true,
        message: 'Product deleted successfully',
        data: product
      });
    } catch (err) {
      next(err);
    }
  }

  // ==========================================
  // PACK VARIANTS / SKUS & SELLING PRICES
  // ==========================================

  static async getAllSkus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.getAllSkus(req.user!.companyId, req.query as any);
      return res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  static async createProductVariant(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const variant = await ProductService.createProductVariant(
        req.params.id,
        req.user!.companyId,
        req.body,
        req.user!.id
      );
      return res.status(201).json({
        success: true,
        message: 'Pack size / SKU saved successfully',
        data: variant
      });
    } catch (err) {
      next(err);
    }
  }

  static async updateProductVariant(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const variant = await ProductService.updateProductVariant(
        req.params.id,
        req.params.variantId,
        req.user!.companyId,
        req.body
      );
      return res.json({
        success: true,
        message: 'Pack size / SKU updated successfully',
        data: variant
      });
    } catch (err) {
      next(err);
    }
  }

  static async toggleVariantStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const variant = await ProductService.toggleVariantStatus(
        req.params.id,
        req.params.variantId,
        req.user!.companyId
      );
      return res.json({
        success: true,
        message: `SKU marked as ${variant.isActive ? 'Active' : 'Inactive'}`,
        data: variant
      });
    } catch (err) {
      next(err);
    }
  }

  static async deleteProductVariant(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const variant = await ProductService.deleteProductVariant(
        req.params.id,
        req.params.variantId,
        req.user!.companyId
      );
      return res.json({
        success: true,
        message: 'Pack size / SKU removed successfully',
        data: variant
      });
    } catch (err) {
      next(err);
    }
  }

  static async getSellingPrices(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.getSellingPrices(req.user!.companyId, req.query as any);
      return res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  static async updateSellingPrice(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.updateSellingPrice(
        req.user!.companyId,
        req.user!.id,
        req.body
      );
      return res.status(201).json({
        success: true,
        message: 'Selling price updated & history recorded',
        data
      });
    } catch (err) {
      next(err);
    }
  }

  // ==========================================
  // RECIPES / BOM (NO COSTING, NO VERSION HISTORY)
  // ==========================================

  static async getAllRecipes(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProductService.getAllRecipes(req.user!.companyId);
      return res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  static async getProductRecipes(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const recipes = await ProductService.getProductRecipes(req.params.id, req.user!.companyId);
      return res.json({ success: true, data: recipes });
    } catch (err) {
      next(err);
    }
  }

  static async getActiveRecipe(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const recipe = await ProductService.getActiveRecipe(req.params.id, req.user!.companyId);
      return res.json({ success: true, data: recipe });
    } catch (err) {
      next(err);
    }
  }

  static async saveRecipe(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const recipe = await ProductService.saveRecipe(
        req.params.id,
        req.user!.companyId,
        req.user!.id,
        req.body
      );

      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'PRODUCTS',
        action: 'SAVE_RECIPE',
        entityId: recipe?.id,
        entityType: 'ProductRecipe'
      });

      return res.status(201).json({
        success: true,
        message: 'Recipe / BOM saved successfully',
        data: recipe
      });
    } catch (err) {
      next(err);
    }
  }

  // ==========================================
  // LEGACY RAW MATERIALS HELPERS (NO COSTING)
  // ==========================================

  static async getRawMaterials(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await ProductService.getRawMaterials(req.user!.companyId, req.query as any);
      if (Array.isArray(result)) {
        return res.json({ success: true, data: result });
      }
      return res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }

  static async createRawMaterial(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const item = await ProductService.createRawMaterial(req.user!.companyId, req.body);
      return res.status(201).json({
        success: true,
        message: 'Material created successfully',
        data: item
      });
    } catch (err) {
      next(err);
    }
  }

  static async updateRawMaterial(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const item = await ProductService.updateRawMaterial(req.params.id, req.user!.companyId, req.body);
      return res.json({
        success: true,
        message: 'Material updated successfully',
        data: item
      });
    } catch (err) {
      next(err);
    }
  }

  static async deleteRawMaterial(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await ProductService.deleteRawMaterial(req.params.id, req.user!.companyId);
      return res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
}
