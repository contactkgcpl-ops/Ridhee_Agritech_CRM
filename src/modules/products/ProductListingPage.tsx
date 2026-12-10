import React, { useState, useEffect } from 'react';
import {
  Package,
  Search,
  Filter,
  Plus,
  Eye,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Loader2,
  Power,
  Edit3,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import { api } from '../../services/api';
import { Product, ProductMetrics, ProductPagination } from './types';
import { AddProductModal } from './AddProductModal';
import { EditProductModal } from './EditProductModal';

interface ProductListingPageProps {
  onSelectProduct: (productId: string) => void;
  openAddModalDirectly?: boolean;
}

export const ProductListingPage: React.FC<ProductListingPageProps> = ({
  onSelectProduct,
  openAddModalDirectly = false
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [productMetrics, setProductMetrics] = useState<ProductMetrics>({
    totalProducts: 0,
    totalRM: 0,
    totalPM: 0,
    totalFG: 0,
    totalActive: 0,
    totalInactive: 0,
    categories: [],
    brands: []
  });
  const [productPagination, setProductPagination] = useState<ProductPagination>({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [isAddModalOpen, setIsAddModalOpen] = useState(openAddModalDirectly);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchProducts = async (page = 1) => {
    try {
      setLoading(true);
      const params: any = { page, limit: productPagination.limit };
      if (search.trim()) params.search = search.trim();
      if (typeFilter !== 'ALL') params.productType = typeFilter;
      if (categoryFilter !== 'ALL') params.category = categoryFilter;
      if (brandFilter !== 'ALL') params.brand = brandFilter;
      if (statusFilter !== 'ALL') params.status = statusFilter;

      const res = await api.get('/products', { params });
      setProducts(res.data.products || []);
      setProductPagination(res.data.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 });
      setProductMetrics(
        res.data.metrics || {
          totalProducts: 0,
          totalRM: 0,
          totalPM: 0,
          totalFG: 0,
          totalActive: 0,
          totalInactive: 0,
          categories: [],
          brands: []
        }
      );
    } catch (err) {
      console.error('Failed to fetch products', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts(1);
  }, [typeFilter, categoryFilter, brandFilter, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => fetchProducts(1), 250);
    return () => clearTimeout(t);
  }, [search]);

  const handleToggleStatus = async (product: Product, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextStatus = product.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.patch(`/products/${product.id}/status`, { status: nextStatus });
      setActionMsg({ type: 'success', text: `"${product.productName}" marked ${nextStatus}.` });
      fetchProducts(productPagination.page);
    } catch (err: any) {
      setActionMsg({ type: 'error', text: err.response?.data?.message || 'Failed to update status' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    try {
      await api.delete(`/products/${deletingProduct.id}`);
      setActionMsg({ type: 'success', text: `Product "${deletingProduct.productName}" deleted.` });
      setDeletingProduct(null);
      fetchProducts(productPagination.page);
    } catch (err: any) {
      setActionMsg({ type: 'error', text: err.response?.data?.message || 'Failed to delete product' });
      setDeletingProduct(null);
    }
  };

  const renderTypeBadge = (t: string) => {
    if (t === 'RM') return <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">RM</span>;
    if (t === 'PM') return <span className="px-2 py-0.5 text-[10px] font-bold bg-purple-50 text-purple-800 border border-purple-300">PM</span>;
    return <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-300">FG</span>;
  };

  return (
    <div className="space-y-4">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 border border-slate-300 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase">Total Products</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{productMetrics.totalProducts}</p>
          <span className="text-[11px] text-slate-400">
            Active: {productMetrics.totalActive} • Inactive: {productMetrics.totalInactive}
          </span>
        </div>
        <div
          onClick={() => setTypeFilter(typeFilter === 'RM' ? 'ALL' : 'RM')}
          className={`bg-white p-3.5 border shadow-xs cursor-pointer transition-colors ${typeFilter === 'RM' ? 'border-amber-500 bg-amber-50/30' : 'border-slate-300 hover:bg-slate-50'}`}
        >
          <span className="text-[11px] font-semibold text-amber-800 uppercase">Raw Materials (RM)</span>
          <p className="text-2xl font-bold text-amber-700 mt-1">{productMetrics.totalRM}</p>
          <span className="text-[11px] text-slate-500">Click to filter RM</span>
        </div>
        <div
          onClick={() => setTypeFilter(typeFilter === 'PM' ? 'ALL' : 'PM')}
          className={`bg-white p-3.5 border shadow-xs cursor-pointer transition-colors ${typeFilter === 'PM' ? 'border-purple-500 bg-purple-50/30' : 'border-slate-300 hover:bg-slate-50'}`}
        >
          <span className="text-[11px] font-semibold text-purple-800 uppercase">Packaging Materials (PM)</span>
          <p className="text-2xl font-bold text-purple-700 mt-1">{productMetrics.totalPM}</p>
          <span className="text-[11px] text-slate-500">Click to filter PM</span>
        </div>
        <div
          onClick={() => setTypeFilter(typeFilter === 'FG' ? 'ALL' : 'FG')}
          className={`bg-white p-3.5 border shadow-xs cursor-pointer transition-colors ${typeFilter === 'FG' ? 'border-blue-500 bg-blue-50/30' : 'border-slate-300 hover:bg-slate-50'}`}
        >
          <span className="text-[11px] font-semibold text-blue-800 uppercase">Finished Goods (FG)</span>
          <p className="text-2xl font-bold text-blue-700 mt-1">{productMetrics.totalFG}</p>
          <span className="text-[11px] text-slate-500">Click to filter FG</span>
        </div>
      </div>

      {actionMsg && (
        <div className={`p-3 text-xs border flex items-center justify-between ${actionMsg.type === 'success' ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-red-50 border-red-300 text-red-800'}`}>
          <span>{actionMsg.text}</span>
          <button onClick={() => setActionMsg(null)} className="ml-4 text-xs font-bold">✕</button>
        </div>
      )}

      {/* Search, Filters & Add Product Toolbar */}
      <div className="bg-white p-3 border border-slate-300 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by product name or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs bg-white border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-1 bg-slate-50 px-2.5 py-1.5 border border-slate-300">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="text-xs text-slate-700 bg-transparent border-0 focus:ring-0 cursor-pointer font-semibold"
            >
              <option value="ALL">All Types (RM/PM/FG)</option>
              <option value="RM">RM — Raw Material</option>
              <option value="PM">PM — Packaging Material</option>
              <option value="FG">FG — Finished Goods</option>
            </select>
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 text-slate-700"
          >
            <option value="ALL">All Categories</option>
            {productMetrics.categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 text-slate-700"
          >
            <option value="ALL">All Brands</option>
            {productMetrics.brands.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 text-slate-700"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          <button
            type="button"
            onClick={() => fetchProducts(productPagination.page)}
            className="p-2 text-slate-600 hover:bg-slate-100 border border-slate-300"
            title="Refresh"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Product Listing Table (Exact Requested Columns, Zero Cost Columns) */}
      <div className="bg-white border border-slate-300 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-300 text-[11px] font-bold uppercase tracking-wider text-slate-600 bg-slate-100">
                <th className="py-2.5 px-4">Product Code</th>
                <th className="py-2.5 px-4 min-w-[180px]">Product Name</th>
                <th className="py-2.5 px-4 text-center">Product Type</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Brand</th>
                <th className="py-2.5 px-4 text-center">Base Unit</th>
                <th className="py-2.5 px-4">Pack Size</th>
                <th className="py-2.5 px-4 text-right">Selling Price</th>
                <th className="py-2.5 px-4 text-center">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                    Loading products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-500">
                    <Package className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-700">No products found</p>
                    <button
                      type="button"
                      onClick={() => setIsAddModalOpen(true)}
                      className="mt-3 inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Product</span>
                    </button>
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const activeSkus = (product.variants || []).filter((v) => v.isActive);
                  const packDisplay =
                    product.productType === 'FG'
                      ? activeSkus.length > 0
                        ? activeSkus.map((v) => v.packLabel).join(', ')
                        : '-'
                      : '-';

                  const priceDisplay =
                    product.productType === 'FG'
                      ? activeSkus.length > 0
                        ? activeSkus
                            .map((v) => `₹${Number(v.sellingPrice).toLocaleString('en-IN')}`)
                            .join(' / ')
                        : Number(product.sellingPrice) > 0
                        ? `₹${Number(product.sellingPrice).toLocaleString('en-IN')}`
                        : '-'
                      : '-';

                  return (
                    <tr
                      key={product.id}
                      onClick={() => onSelectProduct(product.id)}
                      className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono font-bold text-slate-800">{product.productCode}</td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900 hover:text-blue-600">
                        {product.productName}
                      </td>
                      <td className="py-2.5 px-4 text-center">{renderTypeBadge(product.productType || 'FG')}</td>
                      <td className="py-2.5 px-4 text-slate-700">{product.category}</td>
                      <td className="py-2.5 px-4 text-slate-700">{product.brand || '-'}</td>
                      <td className="py-2.5 px-4 text-center font-mono font-bold text-slate-800">{product.baseUnit}</td>
                      <td className="py-2.5 px-4 text-slate-700 text-[11px] max-w-[200px] truncate" title={packDisplay}>
                        {packDisplay}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">
                        {priceDisplay}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold border ${
                            product.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : 'bg-slate-100 text-slate-600 border-slate-300'
                          }`}
                        >
                          {product.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectProduct(product.id);
                            }}
                            title="View Product Details"
                            className="p-1 text-blue-600 hover:bg-blue-50 border border-slate-300"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingProduct(product);
                            }}
                            title="Edit Product"
                            className="p-1 text-slate-600 hover:text-blue-700 hover:bg-blue-50 border border-slate-300"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleToggleStatus(product, e)}
                            title={product.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                            className={`p-1 border border-slate-300 ${product.status === 'ACTIVE' ? 'text-emerald-700 hover:bg-emerald-50' : 'text-slate-400 hover:bg-slate-100'}`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeletingProduct(product);
                            }}
                            title="Delete"
                            className="p-1 text-slate-400 hover:text-red-600 border border-slate-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {productPagination.totalPages > 1 && (
          <div className="px-4 py-2.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 bg-slate-50">
            <span>
              Page {productPagination.page} of {productPagination.totalPages} ({productPagination.total} total)
            </span>
            <div className="flex space-x-1">
              <button
                type="button"
                disabled={productPagination.page <= 1}
                onClick={() => fetchProducts(productPagination.page - 1)}
                className="p-1 border border-slate-300 bg-white disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={productPagination.page >= productPagination.totalPages}
                onClick={() => fetchProducts(productPagination.page + 1)}
                className="p-1 border border-slate-300 bg-white disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <AddProductModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onProductCreated={() => fetchProducts(1)}
      />

      <EditProductModal
        isOpen={Boolean(editingProduct)}
        product={editingProduct}
        onClose={() => setEditingProduct(null)}
        onProductUpdated={() => fetchProducts(productPagination.page)}
      />

      {deletingProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 shadow-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center space-x-2 text-red-600">
              <AlertTriangle className="w-5 h-5" />
              <h4 className="text-sm font-bold text-slate-900">Delete Product?</h4>
            </div>
            <p className="text-xs text-slate-600">
              Are you sure you want to delete <strong>{deletingProduct.productName}</strong> ({deletingProduct.productCode})?
            </p>
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <button type="button" onClick={() => setDeletingProduct(null)} className="px-3 py-1.5 text-xs border border-slate-300">
                Cancel
              </button>
              <button type="button" onClick={handleConfirmDelete} className="px-3 py-1.5 text-xs bg-red-600 text-white font-semibold">
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
