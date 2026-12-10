import React, { useState, useEffect } from 'react';
import {
  Package,
  Layers,
  Search,
  Filter,
  Plus,
  Eye,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Scale,
  RefreshCw,
  Loader2,
  Check,
  Power,
  Sparkles,
  Edit3,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import { api } from '../../services/api';
import {
  Product,
  ProductMetrics,
  ProductPagination,
  RawMaterialItem,
  RawMaterialMetrics,
  RawMaterialPagination
} from './types';
import { AddProductModal } from './AddProductModal';
import { EditProductModal } from './EditProductModal';
import { EditRawMaterialModal } from './EditRawMaterialModal';

interface ProductListingPageProps {
  onSelectProduct: (productId: string) => void;
  onOpenAddModal?: () => void;
  openAddModalDirectly?: boolean;
}

export const ProductListingPage: React.FC<ProductListingPageProps> = ({
  onSelectProduct,
  openAddModalDirectly = false
}) => {
  // Navigation tabs: 'PRODUCTS' (Finished Goods) vs 'RAW_MATERIALS'
  const [activeTab, setActiveTab] = useState<'PRODUCTS' | 'RAW_MATERIALS'>('PRODUCTS');

  // ==========================================
  // FINISHED PRODUCTS STATE
  // ==========================================
  const [products, setProducts] = useState<Product[]>([]);
  const [productMetrics, setProductMetrics] = useState<ProductMetrics>({
    totalProducts: 0,
    totalActive: 0,
    totalInactive: 0,
    categories: [],
    brands: []
  });
  const [productPagination, setProductPagination] = useState<ProductPagination>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1
  });
  const [prodLoading, setProdLoading] = useState(true);
  const [prodSearch, setProdSearch] = useState('');
  const [prodCategory, setProdCategory] = useState('ALL');
  const [prodBrand, setProdBrand] = useState('ALL');
  const [prodStatus, setProdStatus] = useState('ALL');

  // ==========================================
  // RAW MATERIALS STATE
  // ==========================================
  const [rawMaterials, setRawMaterials] = useState<RawMaterialItem[]>([]);
  const [rmMetrics, setRmMetrics] = useState<RawMaterialMetrics>({
    totalRawMaterials: 0,
    categories: []
  });
  const [rmPagination, setRmPagination] = useState<RawMaterialPagination>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1
  });
  const [rmLoading, setRmLoading] = useState(false);
  const [rmSearch, setRmSearch] = useState('');
  const [rmCategory, setRmCategory] = useState('ALL');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(openAddModalDirectly);
  const [addModalMode, setAddModalMode] = useState<'PRODUCT' | 'RAW_MATERIAL'>('PRODUCT');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [editingRm, setEditingRm] = useState<RawMaterialItem | null>(null);
  const [deletingRm, setDeletingRm] = useState<RawMaterialItem | null>(null);
  const [rmActionMsg, setRmActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleConfirmDeleteProduct = async () => {
    if (!deletingProduct) return;
    try {
      setProdLoading(true);
      await api.delete(`/products/${deletingProduct.id}`);
      setDeletingProduct(null);
      setRmActionMsg({
        type: 'success',
        text: `Product "${deletingProduct.productName}" deleted successfully.`
      });
      fetchProducts(productPagination.page);
    } catch (err: any) {
      setRmActionMsg({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Failed to delete product.'
      });
    } finally {
      setProdLoading(false);
    }
  };

  // ------------------------------------------
  // Fetch Finished Products
  // ------------------------------------------
  const fetchProducts = async (page = 1) => {
    try {
      setProdLoading(true);
      const params: any = {
        page,
        limit: productPagination.limit
      };
      if (prodSearch.trim()) params.search = prodSearch.trim();
      if (prodCategory !== 'ALL') params.category = prodCategory;
      if (prodBrand !== 'ALL') params.brand = prodBrand;
      if (prodStatus !== 'ALL') params.status = prodStatus;

      const res = await api.get('/products', { params });
      setProducts(res.data.products || []);
      setProductPagination(res.data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 });
      setProductMetrics(
        res.data.metrics || {
          totalProducts: 0,
          totalActive: 0,
          totalInactive: 0,
          categories: []
        }
      );
    } catch (err) {
      console.error('Failed to fetch products', err);
    } finally {
      setProdLoading(false);
    }
  };

  // ------------------------------------------
  // Fetch Raw Materials
  // ------------------------------------------
  const fetchRawMaterials = async (page = 1) => {
    try {
      setRmLoading(true);
      const params: any = {
        page,
        limit: rmPagination.limit
      };
      if (rmSearch.trim()) params.search = rmSearch.trim();
      if (rmCategory !== 'ALL') params.category = rmCategory;

      const res = await api.get('/products/raw-materials', { params });
      setRawMaterials(res.data.rawMaterials || []);
      setRmPagination(res.data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 });
      setRmMetrics(
        res.data.metrics || {
          totalRawMaterials: 0,
          categories: []
        }
      );
    } catch (err) {
      console.error('Failed to fetch raw materials', err);
    } finally {
      setRmLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts(1);
  }, [prodCategory, prodBrand, prodStatus]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [prodSearch]);

  useEffect(() => {
    if (activeTab === 'RAW_MATERIALS') {
      fetchRawMaterials(1);
    }
  }, [activeTab, rmCategory]);

  useEffect(() => {
    if (activeTab === 'RAW_MATERIALS') {
      const timer = setTimeout(() => {
        fetchRawMaterials(1);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [rmSearch]);

  // Toggle finished product status (Active / Inactive)
  const handleToggleProductStatus = async (product: Product, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const nextStatus = product.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      await api.patch(`/products/${product.id}/status`, { status: nextStatus });
      fetchProducts(productPagination.page);
    } catch (err) {
      console.error('Failed to update product status', err);
    }
  };

  // Delete / Deactivate Raw Material
  const handleConfirmDeleteRm = async () => {
    if (!deletingRm) return;
    try {
      const res = await api.delete(`/products/raw-materials/${deletingRm.id}`);
      setRmActionMsg({
        type: 'success',
        text: res.data.message || 'Raw material removed successfully'
      });
      setDeletingRm(null);
      fetchRawMaterials(rmPagination.page);
      setTimeout(() => setRmActionMsg(null), 4000);
    } catch (err: any) {
      setRmActionMsg({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Failed to delete raw material'
      });
      setTimeout(() => setRmActionMsg(null), 5000);
    }
  };

  // Recipe Status badge helper
  const renderRecipeBadge = (recipeStatus?: string) => {
    if (recipeStatus === 'Available') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-none text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
          Available
        </span>
      );
    }
    if (recipeStatus === 'Draft') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-none text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <Layers className="w-3 h-3 mr-1 text-amber-600" />
          Draft Recipe
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-none text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
        Not Added
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Primary Sub-Tabs: [ Products ] | [ Raw Materials ] + Action Button */}
      <div className="flex items-center justify-between border-b border-slate-300 bg-white">
        <div className="flex items-center">
          <button
            onClick={() => setActiveTab('PRODUCTS')}
            className={`px-5 py-2.5 text-xs font-bold border-b-2 flex items-center space-x-2 transition-all rounded-none ${
              activeTab === 'PRODUCTS'
                ? 'border-blue-600 text-blue-700 bg-blue-50/40'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Package className="w-4 h-4 text-blue-600" />
            <span>Products</span>
            <span className="ml-1.5 px-2 py-0.5 bg-slate-200/80 text-slate-700 text-[10px] font-mono rounded-none">
              {productMetrics.totalProducts}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('RAW_MATERIALS')}
            className={`px-5 py-2.5 text-xs font-bold border-b-2 flex items-center space-x-2 transition-all rounded-none ${
              activeTab === 'RAW_MATERIALS'
                ? 'border-emerald-600 text-emerald-700 bg-emerald-50/40'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>Raw Materials</span>
            <span className="ml-1.5 px-2 py-0.5 bg-slate-200/80 text-slate-700 text-[10px] font-mono rounded-none">
              {rmMetrics.totalRawMaterials || rawMaterials.length}
            </span>
          </button>
        </div>

        <div className="pr-3 py-1.5">
          <button
            onClick={() => {
              setAddModalMode(activeTab === 'RAW_MATERIALS' ? 'RAW_MATERIAL' : 'PRODUCT');
              setIsAddModalOpen(true);
            }}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-none shadow-xs flex items-center space-x-1.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>
              {activeTab === 'RAW_MATERIALS' ? '+ Add Raw Material' : '+ Add Product'}
            </span>
          </button>
        </div>
      </div>

      {/* Global Action Message (Success/Error) */}
      {rmActionMsg && (
        <div
          className={`p-3 text-xs flex items-center justify-between border rounded-none ${
            rmActionMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          <span>{rmActionMsg.text}</span>
          <button
            onClick={() => setRmActionMsg(null)}
            className="text-slate-500 hover:text-slate-800 text-xs ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 1: FINISHED PRODUCTS VIEW                            */}
      {/* ======================================================== */}
      {activeTab === 'PRODUCTS' && (
        <div className="space-y-4">
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-none border border-slate-300 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Total Products</span>
                <div className="w-8 h-8 rounded-none bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2">{productMetrics.totalProducts}</p>
              <span className="text-[11px] text-slate-400 mt-0.5 block">In catalog</span>
            </div>

            <div className="bg-white p-4 rounded-none border border-slate-300 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Active Products</span>
                <div className="w-8 h-8 rounded-none bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-emerald-700 mt-2">{productMetrics.totalActive}</p>
              <span className="text-[11px] text-emerald-600 font-medium mt-0.5 block">Ready for orders & CRM</span>
            </div>

            <div className="bg-white p-4 rounded-none border border-slate-300 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Inactive Products</span>
                <div className="w-8 h-8 rounded-none bg-slate-100 text-slate-500 flex items-center justify-center">
                  <XCircle className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-700 mt-2">{productMetrics.totalInactive}</p>
              <span className="text-[11px] text-slate-400 mt-0.5 block">Archived / discontinued</span>
            </div>

            <div className="bg-white p-4 rounded-none border border-slate-300 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Formulations Ready</span>
                <div className="w-8 h-8 rounded-none bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-indigo-700 mt-2">
                {products.filter((p) => p.recipeStatus === 'Available').length}
              </p>
              <span className="text-[11px] text-indigo-600 font-medium mt-0.5 block">1 KG formulation ready</span>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="bg-white p-3 rounded-none border border-slate-300 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search by product name, code, or category..."
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center space-x-1.5 bg-slate-50 px-2.5 py-1.5 rounded-none border border-slate-300">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={prodCategory}
                  onChange={(e) => setProdCategory(e.target.value)}
                  className="text-xs text-slate-700 bg-transparent border-0 focus:ring-0 cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  {productMetrics.categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {(productMetrics.brands || []).length > 0 && (
                <div className="flex items-center space-x-1.5 bg-slate-50 px-2.5 py-1.5 rounded-none border border-slate-300">
                  <span className="text-xs text-slate-500">Brand:</span>
                  <select
                    value={prodBrand}
                    onChange={(e) => setProdBrand(e.target.value)}
                    className="text-xs text-slate-700 bg-transparent border-0 focus:ring-0 cursor-pointer"
                  >
                    <option value="ALL">All Brands</option>
                    {(productMetrics.brands || []).map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center space-x-1.5 bg-slate-50 px-2.5 py-1.5 rounded-none border border-slate-300">
                <span className="text-xs text-slate-500">Status:</span>
                <select
                  value={prodStatus}
                  onChange={(e) => setProdStatus(e.target.value)}
                  className="text-xs text-slate-700 bg-transparent border-0 focus:ring-0 cursor-pointer"
                >
                  <option value="ALL">All Status</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>

              <button
                onClick={() => fetchProducts(productPagination.page)}
                title="Refresh"
                className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-none border border-slate-300 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Products Table */}
          <div className="bg-white rounded-none border border-slate-300 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-[11px] font-bold uppercase tracking-wider text-slate-600 bg-slate-100">
                    <th className="py-2.5 px-4 w-32">Product ID</th>
                    <th className="py-2.5 px-4 min-w-[180px]">Product Name</th>
                    <th className="py-2.5 px-4 w-32">Category</th>
                    <th className="py-2.5 px-4 w-24 text-center">Base Unit</th>
                    <th className="py-2.5 px-4 w-28">Price / Unit</th>
                    <th className="py-2.5 px-4 w-28">RM Cost</th>
                    <th className="py-2.5 px-4 w-32 text-center">Recipe Status</th>
                    <th className="py-2.5 px-4 w-24 text-center">Status</th>
                    <th className="py-2.5 px-4 w-28 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {prodLoading ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                        <span>Loading products...</span>
                      </td>
                    </tr>
                  ) : products.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-500">
                        <Package className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                        <p className="font-semibold text-slate-700">No products found</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Get started by adding your first finished good or blend recipe.
                        </p>
                        <button
                          onClick={() => {
                            setAddModalMode('PRODUCT');
                            setIsAddModalOpen(true);
                          }}
                          className="mt-3 inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-none hover:bg-blue-700 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Product</span>
                        </button>
                      </td>
                    </tr>
                  ) : (
                    products.map((product) => (
                      <tr
                        key={product.id}
                        onClick={() => onSelectProduct(product.id)}
                        className="hover:bg-blue-50/40 cursor-pointer transition-colors group"
                      >
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-800">
                          {product.productCode}
                        </td>

                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors flex flex-wrap items-center gap-1.5">
                            <span>{product.productName}</span>
                            {product.brand && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300 rounded-none">
                                {product.brand}
                              </span>
                            )}
                            {product.variants && product.variants.length > 0 && (
                              <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-none">
                                {product.variants.length} Pack{product.variants.length > 1 ? 's' : ''}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-4 text-slate-600">
                          <span className="px-2 py-0.5 bg-slate-100 font-medium text-[11px] text-slate-700 border border-slate-200 rounded-none">
                            {product.category}
                          </span>
                        </td>

                        <td className="py-2.5 px-4 text-center">
                          <span className="font-mono font-bold text-slate-800 bg-blue-50 px-2 py-0.5 rounded-none border border-blue-200">
                            {product.baseUnit}
                          </span>
                        </td>

                        <td className="py-2.5 px-4 font-mono font-bold text-slate-900">
                          {Number(product.sellingPrice) > 0 ? `₹${Number(product.sellingPrice).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                        </td>

                        <td className="py-2.5 px-4 font-mono">
                          {Number(product.rawMaterialCost) > 0 ? (
                            <span className="text-emerald-700 font-semibold">
                              ₹{Number(product.rawMaterialCost).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>

                        <td className="py-2.5 px-4 text-center">
                          {renderRecipeBadge(product.recipeStatus)}
                        </td>

                        <td className="py-2.5 px-4 text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold rounded-none ${
                              product.status === 'ACTIVE'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-slate-100 text-slate-600 border border-slate-300'
                            }`}
                          >
                            {product.status}
                          </span>
                        </td>

                        <td className="py-2.5 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectProduct(product.id);
                              }}
                              title="View & Edit Recipe Formulation"
                              className="px-2 py-1 text-blue-600 hover:bg-blue-100 border border-blue-200 rounded-none transition-colors flex items-center space-x-1 text-[11px] font-semibold"
                            >
                              <Layers className="w-3.5 h-3.5" />
                              <span>Recipe</span>
                            </button>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingProduct(product);
                              }}
                              title="Edit Product Details"
                              className="p-1 text-slate-600 hover:text-blue-700 hover:bg-blue-50 border border-slate-300 rounded-none transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeletingProduct(product);
                              }}
                              title="Delete Product"
                              className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 border border-slate-300 rounded-none transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="p-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 bg-slate-50">
              <div>
                Showing {(productPagination.page - 1) * productPagination.limit + 1} to{' '}
                {Math.min(productPagination.page * productPagination.limit, productPagination.total)} of{' '}
                {productPagination.total} products
              </div>

              <div className="flex items-center space-x-2">
                <button
                  disabled={productPagination.page <= 1}
                  onClick={() => fetchProducts(productPagination.page - 1)}
                  className="p-1 rounded-none border border-slate-300 text-slate-600 hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-semibold text-slate-800">
                  Page {productPagination.page} of {productPagination.totalPages || 1}
                </span>
                <button
                  disabled={productPagination.page >= productPagination.totalPages}
                  onClick={() => fetchProducts(productPagination.page + 1)}
                  className="p-1 rounded-none border border-slate-300 text-slate-600 hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: RAW MATERIALS MANAGEMENT VIEW                     */}
      {/* ======================================================== */}
      {activeTab === 'RAW_MATERIALS' && (
        <div className="space-y-4">
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-none border border-slate-300 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Total Raw Materials</span>
                <div className="w-8 h-8 rounded-none bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2">
                {rmMetrics.totalRawMaterials || rawMaterials.length}
              </p>
              <span className="text-[11px] text-slate-400 mt-0.5 block">Ingredients & catalog items</span>
            </div>

            <div className="bg-white p-4 rounded-none border border-slate-300 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Used in Formulations</span>
                <div className="w-8 h-8 rounded-none bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-blue-700 mt-2">
                {rawMaterials.filter((r) => r._count && r._count.recipeItems > 0).length}
              </p>
              <span className="text-[11px] text-blue-600 font-medium mt-0.5 block">Configured in product recipes</span>
            </div>

            <div className="bg-white p-4 rounded-none border border-slate-300 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Material Categories</span>
                <div className="w-8 h-8 rounded-none bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Filter className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-amber-700 mt-2">
                {rmMetrics.categories?.length || 1}
              </p>
              <span className="text-[11px] text-amber-600 font-medium mt-0.5 block">Spices, Grains, Packaging...</span>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="bg-white p-3 rounded-none border border-slate-300 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search raw material by name or RM code..."
                value={rmSearch}
                onChange={(e) => setRmSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center space-x-1.5 bg-slate-50 px-2.5 py-1.5 rounded-none border border-slate-300">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={rmCategory}
                  onChange={(e) => setRmCategory(e.target.value)}
                  className="text-xs text-slate-700 bg-transparent border-0 focus:ring-0 cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  {rmMetrics.categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => fetchRawMaterials(rmPagination.page)}
                title="Refresh"
                className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-none border border-slate-300 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Raw Materials Table */}
          <div className="bg-white rounded-none border border-slate-300 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-[11px] font-bold uppercase tracking-wider text-slate-600 bg-slate-100">
                    <th className="py-2.5 px-4 w-32">Item Code</th>
                    <th className="py-2.5 px-4 min-w-[200px]">Raw Material Name</th>
                    <th className="py-2.5 px-4 w-36">Category</th>
                    <th className="py-2.5 px-4 w-28 text-center">Unit</th>
                    <th className="py-2.5 px-4 w-32 text-right">Standard Cost</th>
                    <th className="py-2.5 px-4 w-36 text-center">Recipe Usage</th>
                    <th className="py-2.5 px-4 w-28 text-center">Status</th>
                    <th className="py-2.5 px-4 w-28 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {rmLoading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
                        <span>Loading raw materials...</span>
                      </td>
                    </tr>
                  ) : rawMaterials.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500">
                        <Sparkles className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                        <p className="font-semibold text-slate-700">No raw materials found</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Add your raw materials or ingredients to use in recipes.
                        </p>
                        <button
                          onClick={() => {
                            setAddModalMode('RAW_MATERIAL');
                            setIsAddModalOpen(true);
                          }}
                          className="mt-3 inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-none hover:bg-emerald-700 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Raw Material</span>
                        </button>
                      </td>
                    </tr>
                  ) : (
                    rawMaterials.map((rm) => (
                      <tr key={rm.id} className="hover:bg-emerald-50/30 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-800">
                          {rm.itemCode}
                        </td>

                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {rm.name}
                        </td>

                        <td className="py-2.5 px-4 text-slate-600">
                          <span className="px-2 py-0.5 bg-slate-100 font-medium text-[11px] text-slate-700 border border-slate-200 rounded-none">
                            {rm.category?.name || 'Raw Materials'}
                          </span>
                        </td>

                        <td className="py-2.5 px-4 text-center">
                          <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-none border border-emerald-200">
                            {rm.unit}
                          </span>
                        </td>

                        <td className="py-2.5 px-4 text-right font-mono font-medium text-slate-800">
                          ₹ {Number(rm.standardCost || 0).toFixed(2)}
                        </td>

                        <td className="py-2.5 px-4 text-center">
                          {rm._count && rm._count.recipeItems > 0 ? (
                            <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded-none">
                              Used in {rm._count.recipeItems} recipe(s)
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">Unused</span>
                          )}
                        </td>

                        <td className="py-2.5 px-4 text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold rounded-none ${
                              rm.isActive !== false
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-slate-100 text-slate-600 border border-slate-300'
                            }`}
                          >
                            {rm.isActive !== false ? 'ACTIVE' : 'INACTIVE'}
                          </span>
                        </td>

                        <td className="py-2.5 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={() => setEditingRm(rm)}
                              title="Edit Raw Material"
                              className="p-1 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border border-slate-200 rounded-none transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => setDeletingRm(rm)}
                              title="Delete Raw Material"
                              className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 border border-slate-200 rounded-none transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination for Raw Materials */}
            <div className="p-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 bg-slate-50">
              <div>
                Showing {(rmPagination.page - 1) * rmPagination.limit + 1} to{' '}
                {Math.min(rmPagination.page * rmPagination.limit, rmPagination.total)} of{' '}
                {rmPagination.total} raw materials
              </div>

              <div className="flex items-center space-x-2">
                <button
                  disabled={rmPagination.page <= 1}
                  onClick={() => fetchRawMaterials(rmPagination.page - 1)}
                  className="p-1 rounded-none border border-slate-300 text-slate-600 hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-semibold text-slate-800">
                  Page {rmPagination.page} of {rmPagination.totalPages || 1}
                </span>
                <button
                  disabled={rmPagination.page >= rmPagination.totalPages}
                  onClick={() => fetchRawMaterials(rmPagination.page + 1)}
                  className="p-1 rounded-none border border-slate-300 text-slate-600 hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Product / Raw Material Modal */}
      <AddProductModal
        isOpen={isAddModalOpen}
        defaultMode={addModalMode}
        onClose={() => setIsAddModalOpen(false)}
        onProductCreated={(newProd) => {
          fetchProducts(1);
          if (newProd?.id) {
            onSelectProduct(newProd.id);
          }
        }}
        onRawMaterialCreated={() => {
          fetchRawMaterials(1);
          setActiveTab('RAW_MATERIALS');
        }}
      />

      {/* Edit Product Modal */}
      <EditProductModal
        isOpen={!!editingProduct}
        product={editingProduct}
        onClose={() => setEditingProduct(null)}
        onProductUpdated={() => {
          fetchProducts(productPagination.page);
          setRmActionMsg({
            type: 'success',
            text: 'Product updated successfully.'
          });
        }}
      />

      {/* Delete Product Confirmation Dialog */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-sm bg-white rounded-none shadow-2xl border border-slate-300 p-5 space-y-4">
            <div className="flex items-center space-x-3 text-red-600">
              <div className="w-9 h-9 rounded-none bg-red-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Delete Product?</h4>
                <p className="text-xs text-slate-500 font-mono">{deletingProduct.productCode}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600">
              Are you sure you want to permanently delete <strong>{deletingProduct.productName}</strong>? All associated formulation recipes will also be removed.
            </p>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 border border-slate-300 rounded-none hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteProduct}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-none transition-colors"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Raw Material Modal */}
      <EditRawMaterialModal
        isOpen={!!editingRm}
        item={editingRm}
        onClose={() => setEditingRm(null)}
        onItemUpdated={() => {
          fetchRawMaterials(rmPagination.page);
        }}
      />

      {/* Delete / Deactivate Confirmation Dialog */}
      {deletingRm && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-sm bg-white rounded-none shadow-2xl border border-slate-300 p-5 space-y-4">
            <div className="flex items-center space-x-3 text-red-600">
              <div className="w-9 h-9 rounded-none bg-red-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Delete Raw Material?</h4>
                <p className="text-xs text-slate-500 font-mono">{deletingRm.itemCode}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600">
              Are you sure you want to remove <strong>{deletingRm.name}</strong>?
              {deletingRm._count && deletingRm._count.recipeItems > 0 && (
                <span className="block mt-2 text-amber-700 bg-amber-50 p-2 border border-amber-200">
                  Warning: Used in {deletingRm._count.recipeItems} recipe(s). It will be deactivated instead of deleted.
                </span>
              )}
            </p>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setDeletingRm(null)}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 border border-slate-300 rounded-none hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteRm}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-none transition-colors"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
