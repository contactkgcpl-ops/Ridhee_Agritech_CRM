export type ProductType = 'RM' | 'PM' | 'FG';

export interface ProductCategoryItem {
  id: string;
  name: string;
  code?: string | null;
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
}

export interface UnitMasterItem {
  id: string;
  name: string;
  code: string;
  symbol?: string | null;
  isActive: boolean;
  createdAt?: string;
}

export interface BrandMasterItem {
  id: string;
  name: string;
  code?: string | null;
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
}

export interface RawMaterialItem {
  id: string;
  materialProductId?: string;
  itemCode: string;
  materialCode?: string;
  name: string;
  productType?: ProductType;
  unit: string;
  itemType: string;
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
  materialProductId?: string | null;
  rawMaterialId?: string | null;
  materialType: 'RM' | 'PM';
  materialCode?: string;
  materialName?: string;
  quantity: number;
  unit: string;
  remarks?: string | null;
}

export interface ProductRecipe {
  id: string;
  productId: string;
  baseQuantity: number;
  baseUnit: string;
  status: 'DRAFT' | 'ACTIVE' | 'INACTIVE';
  remarks?: string | null;
  items: ProductRecipeItem[];
  updatedAt?: string;
}

export interface ProductVariant {
  id: string;
  companyId: string;
  productId: string;
  productName?: string;
  productCode?: string;
  brand?: string | null;
  category?: string;
  baseUnit?: string;
  packLabel: string;
  sku?: string | null;
  packWeight: number;
  packUnit: string;
  sellingPrice: number;
  effectiveFrom?: string | null;
  isActive: boolean;
  priceHistoryCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SellingPriceHistoryEntry {
  id: string;
  sellingPrice: number;
  effectiveFrom: string;
  notes?: string | null;
  createdAt: string;
}

export interface SellingPriceSkuRow {
  variantId: string;
  productId: string;
  productName: string;
  productCode: string;
  brand?: string | null;
  packLabel: string;
  sku: string;
  packUnit: string;
  isActive: boolean;
  currentSellingPrice: number;
  effectiveFrom?: string | null;
  history: SellingPriceHistoryEntry[];
}

export interface ProductBatchSummary {
  id: string;
  batchNumber: string;
  variantId?: string | null;
  sku?: string | null;
  packLabel?: string | null;
  warehouseName: string;
  quantity: number;
  allocatedQuantity: number;
  availableQuantity: number;
  manufacturingDate?: string | null;
  expiryDate?: string | null;
}

export interface Product {
  id: string;
  companyId: string;
  productCode: string;
  productName: string;
  productType: ProductType;
  brand?: string | null;
  category: string;
  description?: string | null;
  baseUnit: string;
  purchaseUnit?: string | null;
  unitConversion?: number;
  packagingType?: string | null;
  dimensions?: string | null;
  hsnCode?: string | null;
  gstRate?: number;
  barcode?: string | null;
  imageUrl?: string | null;
  sellingPrice?: number;
  productionUse?: boolean;
  salesAllowed?: boolean;
  productionAllowed?: boolean;
  shelfLifeDays?: number | null;
  trackBatch?: boolean;
  trackExpiry?: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  itemId?: string | null;
  currentStock?: number;
  allocatedStock?: number;
  availableStock?: number;
  hasRecipe?: boolean;
  recipeStatus?: 'Available' | 'Not Added';
  activeRecipe?: ProductRecipe | null;
  recipes?: ProductRecipe[];
  variants?: ProductVariant[];
  activeVariantsCount?: number;
  batches?: ProductBatchSummary[];
  _count?: {
    recipes: number;
    variants: number;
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
  totalRM: number;
  totalPM: number;
  totalFG: number;
  totalActive: number;
  totalInactive: number;
  categories: string[];
  brands: string[];
}
