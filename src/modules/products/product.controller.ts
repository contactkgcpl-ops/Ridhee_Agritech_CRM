import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware';
import { ProductService } from './product.service';
import { logActivity } from '../../services/audit.service';

export class ProductController {
  // ==========================================
  // PRODUCTS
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
        message: 'Product deleted/deactivated successfully',
        data: product
      });
    } catch (err) {
      next(err);
    }
  }

  // ==========================================
  // PACK VARIANTS
  // ==========================================

  static async createProductVariant(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const variant = await ProductService.createProductVariant(
        req.params.id,
        req.user!.companyId,
        req.body
      );
      return res.status(201).json({
        success: true,
        message: 'Pack size saved successfully',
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
        message: 'Pack size updated successfully',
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
        message: 'Pack size removed successfully',
        data: variant
      });
    } catch (err) {
      next(err);
    }
  }

  // ==========================================
  // RECIPES
  // ==========================================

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
        message: `Recipe version ${recipe?.recipeVersion} saved successfully`,
        data: recipe
      });
    } catch (err) {
      next(err);
    }
  }

  // ==========================================
  // RAW MATERIALS (Inventory Item Helpers)
  // ==========================================

  static async getRawMaterials(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await ProductService.getRawMaterials(
        req.user!.companyId,
        req.query
      );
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
        message: 'Raw material created successfully',
        data: item
      });
    } catch (err) {
      next(err);
    }
  }

  static async updateRawMaterial(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const item = await ProductService.updateRawMaterial(
        req.params.id,
        req.user!.companyId,
        req.body
      );
      return res.json({
        success: true,
        message: 'Raw material updated successfully',
        data: item
      });
    } catch (err) {
      next(err);
    }
  }

  static async deleteRawMaterial(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await ProductService.deleteRawMaterial(
        req.params.id,
        req.user!.companyId
      );
      return res.json({
        success: true,
        message: 'Raw material deleted / deactivated successfully',
        data: result
      });
    } catch (err) {
      next(err);
    }
  }
}

