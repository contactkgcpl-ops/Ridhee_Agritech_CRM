export interface RawMaterialItem {
  id: string;
  itemCode: string;
  name: string;
  unit: string;
  itemType: string;
  standardCost?: number;
  purchasePrice?: number;
  category?: {
    id: string;
    name: string;
  };
  _count?: {
    recipeItems: number;
  };
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface RawMaterialPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface RawMaterialMetrics {
  totalRawMaterials: number;
  categories: string[];
}

export interface ProductRecipeItem {
  id?: string;
  recipeId?: string;
  rawMaterialId: string;
  rawMaterial?: RawMaterialItem;
  quantity: number;
  unit: string;
  remarks?: string;
}

export interface ProductRecipe {
  id: string;
  productId: string;
  recipeVersion: number;
  baseQuantity: number;
  baseUnit: string;
  status: 'DRAFT' | 'ACTIVE' | 'INACTIVE';
  remarks?: string;
  totalQuantity: number;
  items: ProductRecipeItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductVariant {
  id: string;
  companyId: string;
  productId: string;
  packLabel: string;
  sku?: string | null;
  packWeight: number;
  packUnit: string;
  packagingCost: number;
  sellingPrice: number;
  isCustomPrice: boolean;
  isActive: boolean;
  autoSellingPrice?: number;
  rawMaterialCost?: number;
  totalCost?: number;
  netProfit?: number;
  marginPct?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  companyId: string;
  productCode: string;
  productName: string;
  brand?: string | null;
  category: string;
  description?: string;
  baseUnit: string;
  sellingPrice?: number;
  rawMaterialCost?: number;
  margin?: number;
  marginPct?: number;
  status: 'ACTIVE' | 'INACTIVE';
  hasRecipe?: boolean;
  recipeStatus?: 'Available' | 'Draft' | 'Not Added';
  variants?: ProductVariant[];
  activeRecipe?: ProductRecipe | null;
  recipes?: ProductRecipe[];
  _count?: {
    recipes: number;
    leadProducts: number;
    salesOrderItems: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ProductPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProductMetrics {
  totalProducts: number;
  totalActive: number;
  totalInactive: number;
  categories: string[];
  brands?: string[];
}

