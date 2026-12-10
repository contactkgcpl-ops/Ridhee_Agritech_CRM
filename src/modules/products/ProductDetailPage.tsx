import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Package,
  Layers,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Sparkles,
  Info,
  Calendar,
  Check,
  Edit3,
  Loader2,
  Scale,
  Tag,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { Product, ProductRecipe, ProductRecipeItem, ProductVariant, RawMaterialItem } from './types';
import { AddRawMaterialModal } from './AddRawMaterialModal';
import { EditProductModal } from './EditProductModal';
import { calculateRecipeTotal } from './recipeUtils';

interface ProductDetailPageProps {
  productId: string;
  onBack: () => void;
}

interface DraftRow {
  id?: string;
  rawMaterialId: string;
  rawMaterialName?: string;
  unit: string;
  quantity: string | number;
  remarks?: string;
}

const UNITS = ['KG', 'GM', 'LITRE', 'ML', 'PCS', 'BOX', 'BAG'];

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ productId, onBack }) => {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Raw Materials Master list
  const [rawMaterials, setRawMaterials] = useState<RawMaterialItem[]>([]);
  const [isAddRmModalOpen, setIsAddRmModalOpen] = useState(false);
  const [activeRmRowIndex, setActiveRmRowIndex] = useState<number | null>(null);

  // Edit / Delete Product Modals
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteProduct = async () => {
    try {
      setDeleting(true);
      await api.delete(`/products/${productId}`);
      setIsDeleteModalOpen(false);
      onBack();
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Failed to delete product');
    } finally {
      setDeleting(false);
    }
  };

  // Recipe Editing State (Single Final Recipe - No History/Versioning)
  const [recipeEnabled, setRecipeEnabled] = useState(false);
  const [baseQuantity, setBaseQuantity] = useState<number>(1.0);
  const [baseUnit, setBaseUnit] = useState<string>('KG');
  const [recipeStatus, setRecipeStatus] = useState<'ACTIVE' | 'DRAFT' | 'INACTIVE'>('ACTIVE');
  const [recipeRemarks, setRecipeRemarks] = useState<string>('');
  const [rows, setRows] = useState<DraftRow[]>([]);

  // Pack Size / Variant Manager State
  const [isVariantFormOpen, setIsVariantFormOpen] = useState(false);
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [varPackLabel, setVarPackLabel] = useState('');
  const [varWeightValue, setVarWeightValue] = useState('200');
  const [varWeightUnit, setVarWeightUnit] = useState('GM');
  const [varPackUnit, setVarPackUnit] = useState('PACK');
  const [varPackagingCost, setVarPackagingCost] = useState('0');
  const [varIsCustomPrice, setVarIsCustomPrice] = useState(false);
  const [varSellingPrice, setVarSellingPrice] = useState('');
  const [varSku, setVarSku] = useState('');
  const [varSaving, setVarSaving] = useState(false);
  const [varError, setVarError] = useState<string | null>(null);

  const computeVarPackWeightInBase = (val: string, u: string, targetBaseUnit: string): number => {
    const q = parseFloat(val) || 0;
    const fromU = u.toUpperCase();
    const toU = (targetBaseUnit || 'KG').toUpperCase();
    if (toU === 'KG' && (fromU === 'GM' || fromU === 'GRAM' || fromU === 'G')) return q / 1000;
    if (toU === 'GM' && fromU === 'KG') return q * 1000;
    if (toU === 'LITRE' && fromU === 'ML') return q / 1000;
    if (toU === 'ML' && fromU === 'LITRE') return q * 1000;
    return q;
  };

  const resetVariantForm = () => {
    setEditingVariantId(null);
    setVarPackLabel('');
    setVarWeightValue('200');
    setVarWeightUnit(product?.baseUnit === 'LITRE' ? 'ML' : 'GM');
    setVarPackUnit('PACK');
    setVarPackagingCost('0');
    setVarIsCustomPrice(false);
    setVarSellingPrice('');
    setVarSku('');
    setVarError(null);
  };

  const applyPackPreset = (label: string, wVal: string, wUnit: string, pUnit: string) => {
    setEditingVariantId(null);
    setVarPackLabel(label);
    setVarWeightValue(wVal);
    setVarWeightUnit(wUnit);
    setVarPackUnit(pUnit);
    setVarIsCustomPrice(false);
    setVarError(null);
    setIsVariantFormOpen(true);
  };

  const startEditVariant = (v: ProductVariant) => {
    setEditingVariantId(v.id);
    setVarPackLabel(v.packLabel);
    const bUnit = (product?.baseUnit || 'KG').toUpperCase();
    const pw = Number(v.packWeight || 0);
    if (bUnit === 'KG' && pw > 0 && pw < 1) {
      setVarWeightValue(String(Math.round(pw * 1000 * 100) / 100));
      setVarWeightUnit('GM');
    } else if (bUnit === 'LITRE' && pw > 0 && pw < 1) {
      setVarWeightValue(String(Math.round(pw * 1000 * 100) / 100));
      setVarWeightUnit('ML');
    } else {
      setVarWeightValue(String(pw));
      setVarWeightUnit(bUnit);
    }
    setVarPackUnit(v.packUnit || 'PACK');
    setVarPackagingCost(String(Number(v.packagingCost || 0)));
    setVarIsCustomPrice(Boolean(v.isCustomPrice));
    setVarSellingPrice(String(Number(v.sellingPrice || 0)));
    setVarSku(v.sku || '');
    setVarError(null);
    setIsVariantFormOpen(true);
  };

  const handleSaveVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!varPackLabel.trim()) {
      setVarError('Pack Label is required (e.g. 200 GM Pouch)');
      return;
    }
    const wNum = parseFloat(varWeightValue);
    if (!wNum || wNum <= 0) {
      setVarError('Pack Weight must be greater than 0');
      return;
    }
    try {
      setVarSaving(true);
      setVarError(null);
      const payload = {
        packLabel: varPackLabel.trim(),
        weightValue: wNum,
        weightUnit: varWeightUnit,
        packUnit: varPackUnit.trim().toUpperCase() || 'PACK',
        packagingCost: parseFloat(varPackagingCost) || 0,
        isCustomPrice: varIsCustomPrice,
        sellingPrice: varIsCustomPrice ? (parseFloat(varSellingPrice) || 0) : undefined,
        sku: varSku.trim() || undefined
      };
      if (editingVariantId) {
        await api.put(`/products/${productId}/variants/${editingVariantId}`, payload);
        setSuccessMsg('Pack size updated successfully');
      } else {
        await api.post(`/products/${productId}/variants`, payload);
        setSuccessMsg('Pack size added successfully');
      }
      resetVariantForm();
      setIsVariantFormOpen(false);
      await fetchProduct();
    } catch (err: any) {
      setVarError(err.response?.data?.message || err.message || 'Failed to save pack size');
    } finally {
      setVarSaving(false);
    }
  };

  const handleDeleteVariant = async (variantId: string) => {
    try {
      await api.delete(`/products/${productId}/variants/${variantId}`);
      setSuccessMsg('Pack size removed');
      await fetchProduct();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to delete pack size');
    }
  };

  // Load product and raw materials
  const fetchProduct = async () => {
    try {
      setLoading(true);
      setError(null);
      const [prodRes, rmRes] = await Promise.all([
        api.get(`/products/${productId}`),
        api.get('/products/raw-materials')
      ]);

      const p: Product = prodRes.data.data;
      setProduct(p);
      setRawMaterials(rmRes.data.data || []);
      setBaseUnit(p.baseUnit || 'KG');

      // Setup recipe state (single final recipe - whichever is saved last is final)
      const currentRecipe =
        p.recipes?.find((r) => r.status === 'ACTIVE') || (p.recipes && p.recipes[0]);

      if (currentRecipe) {
        setRecipeEnabled(true);
        setBaseQuantity(Number(currentRecipe.baseQuantity) || 1.0);
        setBaseUnit(currentRecipe.baseUnit || p.baseUnit || 'KG');
        setRecipeStatus(currentRecipe.status);
        setRecipeRemarks(currentRecipe.remarks || '');
        setRows(
          currentRecipe.items.map((i) => ({
            id: i.id,
            rawMaterialId: i.rawMaterialId,
            rawMaterialName: i.rawMaterial?.name,
            unit: i.unit || 'KG',
            quantity: i.quantity,
            remarks: i.remarks || ''
          }))
        );
      } else {
        setRecipeEnabled(false);
        // Initial empty row if user turns Recipe ON
        setRows([
          { rawMaterialId: '', unit: p.baseUnit === 'KG' ? 'KG' : 'PCS', quantity: '' }
        ]);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to load product');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProduct();
  }, [productId]);

  // Add row
  const handleAddRow = () => {
    if (error) setError(null);
    if (successMsg) setSuccessMsg(null);
    setRows([
      ...rows,
      { rawMaterialId: '', unit: baseUnit === 'KG' ? 'KG' : 'PCS', quantity: '', remarks: '' }
    ]);
  };

  // Remove row
  const handleRemoveRow = (idx: number) => {
    if (error) setError(null);
    if (successMsg) setSuccessMsg(null);
    setRows(rows.filter((_, i) => i !== idx));
  };

  // Update row
  const handleRowChange = (idx: number, field: keyof DraftRow, value: any) => {
    if (error) setError(null);
    if (successMsg) setSuccessMsg(null);
    const updated = [...rows];
    updated[idx] = { ...updated[idx], [field]: value };

    // If raw material changed, sync default unit
    if (field === 'rawMaterialId') {
      const rm = rawMaterials.find((r) => r.id === value);
      if (rm) {
        updated[idx].unit = rm.unit || 'KG';
        updated[idx].rawMaterialName = rm.name;
      }
    }

    setRows(updated);
  };

  // Unit conversion & sum calculation
  const totalCalculatedQuantity = useMemo(
    () => calculateRecipeTotal(rows, baseUnit),
    [rows, baseUnit]
  );

  // Variance check against baseQuantity
  const variance = Math.round((totalCalculatedQuantity - baseQuantity) * 10000) / 10000;
  const isBalanced = Math.abs(variance) < 0.0001;
  const isOverLimit = totalCalculatedQuantity > baseQuantity + 0.0001;

  // Handle Save Recipe
  const handleSaveRecipe = async (targetStatus?: 'ACTIVE' | 'DRAFT') => {
    try {
      setSaving(true);
      setError(null);
      setSuccessMsg(null);

      // Validation
      const validRows = rows.filter((r) => r.rawMaterialId && parseFloat(String(r.quantity)) > 0);
      if (validRows.length === 0) {
        throw new Error('Please select at least one raw material with a valid quantity');
      }

      if (isOverLimit) {
        throw new Error(
          `Warning: Total ingredient quantity (${totalCalculatedQuantity.toFixed(3)} ${baseUnit}) exceeds the Finished Product Base (${baseQuantity.toFixed(3)} ${baseUnit}). Reduce ingredient quantities or increase the Finished Product Base.`
        );
      }

      // Check duplicate raw materials in recipe
      const rmIds = validRows.map((r) => r.rawMaterialId);
      const uniqueRmIds = new Set(rmIds);
      if (uniqueRmIds.size !== rmIds.length) {
        throw new Error('Duplicate raw material detected. Please combine multiple entries of the same ingredient.');
      }

      const payload = {
        baseQuantity,
        baseUnit,
        status: targetStatus || recipeStatus || 'ACTIVE',
        remarks: recipeRemarks.trim() || undefined,
        items: validRows.map((r) => ({
          rawMaterialId: r.rawMaterialId,
          quantity: parseFloat(String(r.quantity)),
          unit: r.unit.toUpperCase(),
          remarks: r.remarks?.trim() || undefined
        }))
      };

      const res = await api.post(`/products/${productId}/recipe`, payload);
      setSuccessMsg(res.data.message || 'Recipe saved successfully!');
      await fetchProduct();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to save recipe');
    } finally {
      setSaving(false);
    }
  };

  // Newly created Raw Material callback
  const handleRawMaterialCreated = (newRm: RawMaterialItem) => {
    setRawMaterials((prev) => [newRm, ...prev]);
    if (activeRmRowIndex !== null && activeRmRowIndex < rows.length) {
      handleRowChange(activeRmRowIndex, 'rawMaterialId', newRm.id);
    }
    setActiveRmRowIndex(null);
  };

  if (loading) {
    return (
      <div className="min-h-[500px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
        <p className="text-sm text-slate-600">Product not found</p>
        <button
          onClick={onBack}
          className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg"
        >
          Back to Products
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Bar Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <button
          onClick={onBack}
          className="inline-flex items-center space-x-2 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Product Listing</span>
        </button>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsEditModalOpen(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-none shadow-xs transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5 text-blue-600" />
            <span>Edit Product</span>
          </button>

          <button
            onClick={() => setIsDeleteModalOpen(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 bg-white hover:bg-red-50 border border-red-300 rounded-none shadow-xs transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5 text-red-600" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Product Summary Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start space-x-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Package className="w-7 h-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  {product.productName}
                </h1>
                {product.brand && (
                  <span className="text-xs px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-800 font-bold border border-amber-200">
                    {product.brand}
                  </span>
                )}
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                  {product.productCode}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Category: <span className="font-semibold text-slate-700">{product.category}</span> • Base
                Unit: <span className="font-semibold text-slate-700">{product.baseUnit}</span> • Created:{' '}
                {new Date(product.createdAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric'
                })}
              </p>
              {product.description && (
                <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  {product.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 border-t md:border-t-0 md:border-l border-slate-200 pt-4 md:pt-0 md:pl-6 text-xs text-slate-500">
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-slate-400">
                Selling Price
              </span>
              <span className="text-base font-bold font-mono text-slate-900">
                ₹{Number(product.sellingPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-[10px] text-slate-400 block">per {product.baseUnit}</span>
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-slate-400">
                Formulation RM Cost
              </span>
              <span className="text-base font-bold font-mono text-emerald-700">
                ₹{Number(product.rawMaterialCost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-[10px] text-slate-400 block">per {product.baseUnit}</span>
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-slate-400">
                Gross Margin
              </span>
              <span className="text-base font-bold font-mono text-blue-700">
                ₹{Number(product.margin || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                <span className="text-xs font-normal ml-1 text-slate-500">
                  ({Number(product.sellingPrice) > 0 ? (((Number(product.sellingPrice) - Number(product.rawMaterialCost || 0)) / Number(product.sellingPrice)) * 100).toFixed(1) : '0'}%)
                </span>
              </span>
              <span className="text-[10px] text-slate-400 block">profit per {product.baseUnit}</span>
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-slate-400">
                CRM Leads
              </span>
              <span className="text-base font-bold text-slate-900">
                {product._count?.leadProducts || 0}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Alert Messages */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center space-x-3 text-xs text-red-700">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center space-x-3 text-xs text-emerald-800">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* ============================================================== */}
      {/* PACK SIZES & PACKAGING CHARGES (RETAIL / PACKET SKUS)          */}
      {/* ============================================================== */}
      {(() => {
        const bUnit = (product.baseUnit || 'KG').toUpperCase();
        const basePrice = Number(product.sellingPrice || 0);
        const rmCostPerBase = Number(product.rawMaterialCost || 0);
        const previewWeight = computeVarPackWeightInBase(varWeightValue, varWeightUnit, bUnit);
        const previewPackCost = parseFloat(varPackagingCost) || 0;
        const previewAutoPrice = Math.round((previewWeight * basePrice + previewPackCost) * 100) / 100;
        const previewFinalPrice = varIsCustomPrice ? (parseFloat(varSellingPrice) || 0) : previewAutoPrice;
        const previewRmCost = Math.round(previewWeight * rmCostPerBase * 100) / 100;
        const previewTotalCost = Math.round((previewRmCost + previewPackCost) * 100) / 100;
        const previewNetProfit = Math.round((previewFinalPrice - previewTotalCost) * 100) / 100;

        return (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-slate-50/60">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Pack Sizes &amp; Packaging Charges
                  </h2>
                  <p className="text-xs text-slate-500">
                    Base 1 {bUnit} Price: <span className="font-mono font-bold text-slate-800">₹{basePrice.toFixed(2)}</span> • Auto Pack Price = (Pack Weight × Base Price) + Packaging Charge
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 mr-1">Quick Add:</span>
                {bUnit === 'KG' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => applyPackPreset('200 GM Pouch', '200', 'GM', 'PACK')}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md transition-colors"
                    >
                      + 200 GM
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPackPreset('250 GM Pouch', '250', 'GM', 'PACK')}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md transition-colors"
                    >
                      + 250 GM
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPackPreset('500 GM Pouch', '500', 'GM', 'PACK')}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md transition-colors"
                    >
                      + 500 GM
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPackPreset('1 KG Pack', '1', 'KG', 'PACK')}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md transition-colors"
                    >
                      + 1 KG
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPackPreset('2.5 KG (2500 GM) Bag', '2500', 'GM', 'PACK')}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md transition-colors"
                    >
                      + 2500 GM
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    resetVariantForm();
                    setIsVariantFormOpen(true);
                  }}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors ml-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Custom Pack</span>
                </button>
              </div>
            </div>

            {isVariantFormOpen && (
              <form onSubmit={handleSaveVariant} className="p-5 bg-indigo-50/40 border-b border-indigo-100 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-950 uppercase tracking-wider">
                    {editingVariantId ? 'Edit Pack Size & Packaging' : 'Add New Pack Size'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsVariantFormOpen(false);
                      resetVariantForm();
                    }}
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {varError && (
                  <div className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
                    {varError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Pack Label <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={varPackLabel}
                      onChange={(e) => setVarPackLabel(e.target.value)}
                      placeholder="e.g. 200 GM Pouch, 2.5 KG Jar"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Net Weight <span className="text-red-500">*</span>
                    </label>
                    <div className="flex">
                      <input
                        type="number"
                        step="any"
                        min="0.001"
                        required
                        value={varWeightValue}
                        onChange={(e) => setVarWeightValue(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-l-md font-mono font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                      <select
                        value={varWeightUnit}
                        onChange={(e) => setVarWeightUnit(e.target.value)}
                        className="px-2 py-1.5 text-xs bg-slate-100 border border-l-0 border-slate-300 rounded-r-md font-semibold text-slate-700"
                      >
                        <option value="GM">GM</option>
                        <option value="KG">KG</option>
                        <option value="ML">ML</option>
                        <option value="LITRE">LTR</option>
                        <option value="PCS">PCS</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Billing Unit
                    </label>
                    <select
                      value={varPackUnit}
                      onChange={(e) => setVarPackUnit(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-semibold"
                    >
                      <option value="PACK">PACK</option>
                      <option value="POUCH">POUCH</option>
                      <option value="JAR">JAR</option>
                      <option value="BOX">BOX</option>
                      <option value="BAG">BAG</option>
                      <option value="PCS">PCS</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Packaging Charge (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={varPackagingCost}
                      onChange={(e) => setVarPackagingCost(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-mono font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Final Price (₹)
                      </label>
                      <label className="inline-flex items-center space-x-1 text-[10px] font-semibold text-indigo-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={varIsCustomPrice}
                          onChange={(e) => {
                            setVarIsCustomPrice(e.target.checked);
                            if (e.target.checked && !varSellingPrice) {
                              setVarSellingPrice(String(previewAutoPrice));
                            }
                          }}
                          className="rounded border-slate-300 text-indigo-600"
                        />
                        <span>Custom</span>
                      </label>
                    </div>
                    {varIsCustomPrice ? (
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={varSellingPrice}
                        onChange={(e) => setVarSellingPrice(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-indigo-400 rounded-md font-mono font-bold text-indigo-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    ) : (
                      <div className="px-2.5 py-1.5 text-xs bg-emerald-50 border border-emerald-200 rounded-md font-mono font-bold text-emerald-800">
                        ₹{previewAutoPrice.toFixed(2)} <span className="text-[10px] font-normal">(Auto)</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-indigo-100/80">
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
                    <span>
                      Weight in Base: <strong className="font-mono text-slate-900">{previewWeight.toFixed(3)} {bUnit}</strong>
                    </span>
                    <span>
                      Material Cost: <strong className="font-mono text-slate-900">₹{previewRmCost.toFixed(2)}</strong>
                    </span>
                    <span>
                      + Packaging: <strong className="font-mono text-slate-900">₹{previewPackCost.toFixed(2)}</strong>
                    </span>
                    <span>
                      = Total Cost: <strong className="font-mono text-slate-900">₹{previewTotalCost.toFixed(2)}</strong>
                    </span>
                    <span>
                      Net Profit:{' '}
                      <strong className={`font-mono ${previewNetProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                        ₹{previewNetProfit.toFixed(2)} / {varPackUnit}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsVariantFormOpen(false);
                        resetVariantForm();
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={varSaving}
                      className="inline-flex items-center space-x-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md disabled:opacity-50"
                    >
                      {varSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      <span>{editingVariantId ? 'Update Pack' : 'Save Pack'}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                    <th className="py-2.5 px-5">Pack Size &amp; SKU</th>
                    <th className="py-2.5 px-4 text-right">Net Weight ({bUnit})</th>
                    <th className="py-2.5 px-4 text-right">Material Cost</th>
                    <th className="py-2.5 px-4 text-right">Packaging Charge</th>
                    <th className="py-2.5 px-4 text-right">Total Cost</th>
                    <th className="py-2.5 px-4 text-right">Selling Price / Pack</th>
                    <th className="py-2.5 px-4 text-right">Net Profit</th>
                    <th className="py-2.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {(!product.variants || product.variants.length === 0) ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No pack sizes configured yet. Customers can still order in loose <strong>{bUnit}</strong>, or click <strong>+ 200 GM / + 250 GM / + 2500 GM</strong> above to add retail packets with packaging charges.
                      </td>
                    </tr>
                  ) : (
                    product.variants.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-5">
                          <div className="font-bold text-slate-900">{v.packLabel}</div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {v.sku || 'No SKU'} • Unit: {v.packUnit}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-700">
                          {Number(v.packWeight).toFixed(3)} {bUnit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-600">
                          ₹{Number(v.rawMaterialCost || 0).toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-amber-700 font-semibold">
                          ₹{Number(v.packagingCost || 0).toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-800">
                          ₹{Number(v.totalCost || 0).toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span className="font-mono font-bold text-slate-900">
                            ₹{Number(v.sellingPrice || 0).toFixed(2)}
                          </span>
                          <span
                            className={`ml-1.5 text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                              v.isCustomPrice
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {v.isCustomPrice ? 'Custom' : 'Auto'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold">
                          <span className={Number(v.netProfit || 0) >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                            ₹{Number(v.netProfit || 0).toFixed(2)}
                          </span>
                          <span className="block text-[10px] font-normal text-slate-400">
                            {Number(v.marginPct || 0).toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              type="button"
                              onClick={() => startEditVariant(v)}
                              className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-md border border-slate-200 transition-colors"
                              title="Edit Pack Size"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteVariant(v.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md border border-slate-200 transition-colors"
                              title="Delete Pack Size"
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
          </div>
        );
      })()}

      {/* ============================================================== */}
      {/* PRODUCT RECIPE MANAGEMENT SECTION */}
      {/* ============================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Section Header */}
        <div className="p-6 border-b border-slate-100 bg-slate-50/70 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/10 border border-indigo-200 flex items-center justify-center text-indigo-700">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Product Recipe (Bill of Materials)</h2>
              <p className="text-xs text-slate-500">
                {recipeEnabled ? (
                  <>
                    Default defined on a <span className="font-semibold text-slate-800">{baseQuantity} {baseUnit} Finished Product</span> basis
                  </>
                ) : (
                  'Recipe formulation is turned OFF for this product. Turn ON to define ingredients.'
                )}
              </p>
            </div>
          </div>

          {/* Recipe Controls (ON/OFF Toggle + Status) */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center space-x-3 bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-2xs">
              <span className="text-xs font-semibold text-slate-700">
                Recipe: <span className={recipeEnabled ? 'text-blue-600' : 'text-slate-400'}>{recipeEnabled ? 'ON' : 'OFF'}</span>
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={recipeEnabled}
                  onChange={(e) => {
                    if (error) setError(null);
                    setRecipeEnabled(e.target.checked);
                  }}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>

            {recipeEnabled && (
              <div className="flex items-center space-x-2 bg-white px-3 py-1.5 rounded-none border border-slate-300 shadow-2xs">
                <span className="text-xs text-slate-600 font-medium">Status:</span>
                <select
                  value={recipeStatus}
                  onChange={(e) => setRecipeStatus(e.target.value as any)}
                  className="text-xs font-semibold text-slate-800 bg-transparent border-0 focus:ring-0 cursor-pointer"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            )}
          </div>
        </div>

        {recipeEnabled && (
          <>
        {/* Recipe Configuration Bar (Base Finished Good Quantity) */}
        <div className="px-6 py-4 bg-blue-50/50 border-b border-blue-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <Scale className="w-4 h-4 text-blue-700" />
              <span className="text-xs font-semibold text-blue-900">Finished Product Base:</span>
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="number"
                step="any"
                min="0.001"
                value={baseQuantity}
                onChange={(e) => {
                  if (error) setError(null);
                  if (successMsg) setSuccessMsg(null);
                  setBaseQuantity(parseFloat(e.target.value) || 1.0);
                }}
                className="w-24 px-2.5 py-1 text-xs font-bold text-center bg-white border border-blue-200 rounded-md shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <span className="text-xs font-bold text-blue-900">{baseUnit}</span>
            </div>
          </div>

          <div className="text-xs text-slate-500 flex items-center space-x-1">
            <Info className="w-3.5 h-3.5 text-blue-500" />
            <span>All ingredient quantities are calculated to produce this base quantity.</span>
          </div>
        </div>

        {/* Ingredients Table */}
        <div className="overflow-x-auto p-6">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500 bg-slate-50/50">
                <th className="py-3 px-3 w-12 text-center">#</th>
                <th className="py-3 px-3 min-w-[240px]">Raw Material / Item Name</th>
                <th className="py-3 px-3 w-36">Unit</th>
                <th className="py-3 px-3 w-40 text-right">Quantity Required</th>
                <th className="py-3 px-3 min-w-[180px]">Remarks</th>
                <th className="py-3 px-3 w-16 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-3 text-center text-slate-400 font-medium">{idx + 1}</td>

                  {/* Raw Material Selector */}
                  <td className="py-3 px-3">
                    <div className="flex items-center space-x-2">
                      <select
                        value={row.rawMaterialId}
                        onChange={(e) => {
                          if (e.target.value === '__NEW__') {
                            setActiveRmRowIndex(idx);
                            setIsAddRmModalOpen(true);
                          } else {
                            handleRowChange(idx, 'rawMaterialId', e.target.value);
                          }
                        }}
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
                      >
                        <option value="">-- Select Raw Material --</option>
                        {rawMaterials.map((rm) => (
                          <option key={rm.id} value={rm.id}>
                            {rm.name} ({rm.itemCode}) [{rm.unit}]
                          </option>
                        ))}
                        <option value="__NEW__" className="text-emerald-700 font-semibold bg-emerald-50">
                          + Add New Raw Material...
                        </option>
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveRmRowIndex(idx);
                          setIsAddRmModalOpen(true);
                        }}
                        title="Add New Raw Material"
                        className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg border border-emerald-200 transition-colors flex-shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>

                  {/* Unit Selector */}
                  <td className="py-3 px-3">
                    <select
                      value={row.unit}
                      onChange={(e) => handleRowChange(idx, 'unit', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </td>

                  {/* Quantity Input */}
                  <td className="py-3 px-3 text-right">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      placeholder="0.000"
                      value={row.quantity}
                      onChange={(e) => handleRowChange(idx, 'quantity', e.target.value)}
                      className="w-full px-3 py-1.5 text-xs font-mono font-semibold text-right bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                  </td>

                  {/* Remarks */}
                  <td className="py-3 px-3">
                    <input
                      type="text"
                      placeholder="Optional notes, moisture factor..."
                      value={row.remarks || ''}
                      onChange={(e) => handleRowChange(idx, 'remarks', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </td>

                  {/* Remove Row */}
                  <td className="py-3 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(idx)}
                      disabled={rows.length === 1}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Add Row Button */}
          <div className="mt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Ingredient Row</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveRmRowIndex(rows.length);
                setIsAddRmModalOpen(true);
              }}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>+ Add New Raw Material to Master</span>
            </button>
          </div>
        </div>

        {/* ============================================================== */}
        {/* RECIPE CALCULATION SUMMARY & VARIANCE CARD */}
        {/* ============================================================== */}
        <div className="m-6 p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <span className="text-xs uppercase font-bold tracking-wider text-slate-500">
                Recipe Calculation Summary
              </span>
              <div className="flex items-baseline space-x-3 mt-1">
                <span className="text-2xl font-black text-slate-900 font-mono">
                  {totalCalculatedQuantity.toFixed(3)} {baseUnit}
                </span>
                <span className="text-xs text-slate-500">
                  Total of {rows.filter((r) => r.rawMaterialId).length} ingredient(s)
                </span>
              </div>
            </div>

            {/* Formulation Balance Indicator */}
            <div>
              {isBalanced ? (
                <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-bold shadow-2xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Balanced Formulation ({baseQuantity.toFixed(3)} {baseUnit})</span>
                </div>
              ) : isOverLimit ? (
                <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-rose-100 border border-rose-300 text-rose-800 text-xs font-bold shadow-2xs">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>
                    Exceeds Limit: +{variance.toFixed(3)} {baseUnit}
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-xs font-bold shadow-2xs">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>
                    Variance: {variance > 0 ? `+${variance.toFixed(3)}` : variance.toFixed(3)} {baseUnit}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Over-Limit Red Warning */}
          {isOverLimit && (
            <div className="p-4 bg-rose-50 rounded-xl border border-rose-300 flex items-start space-x-2.5 text-xs text-rose-800">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong>Warning — Recipe Limit Exceeded:</strong> Total ingredient quantity (
                <strong>{totalCalculatedQuantity.toFixed(3)} {baseUnit}</strong>) is more than the configured Finished Product Base (
                <strong>{baseQuantity.toFixed(3)} {baseUnit}</strong>). Please reduce ingredient quantities or increase the Finished Product Base before saving.
              </div>
            </div>
          )}

          {/* Variance Explanation Alert & Input */}
          {!isBalanced && !isOverLimit && (
            <div className="p-4 bg-amber-50/80 rounded-xl border border-amber-200 space-y-2">
              <div className="flex items-start space-x-2 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <p>
                  <strong>Note on Recipe Total:</strong> The total recipe quantity ({totalCalculatedQuantity.toFixed(3)}{' '}
                  {baseUnit}) does not equal the target finished base ({baseQuantity.toFixed(3)} {baseUnit}).
                  If this variance is due to moisture loss, scrap/baking process loss, or intentional blend density, you
                  may proceed by adding an explanation remark below.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-amber-900 mb-1">
                  Explanation / Process Loss Remark
                </label>
                <input
                  type="text"
                  value={recipeRemarks}
                  onChange={(e) => setRecipeRemarks(e.target.value)}
                  placeholder="e.g. 50g moisture evaporation during roasting / milling process"
                  className="w-full px-3 py-1.5 text-xs bg-white border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
            </div>
          )}

          {isBalanced && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Recipe Version Notes (Optional)
              </label>
              <input
                type="text"
                value={recipeRemarks}
                onChange={(e) => setRecipeRemarks(e.target.value)}
                placeholder="e.g. Standard production formula v1 with approved spice blend ratio"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-6 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-500">
            {product.recipes && product.recipes.length > 0
              ? 'Saving an active recipe will automatically increment the formulation version (preserving historical batch integrity).'
              : 'Saving will establish the initial Version 1 recipe formulation for this product.'}
          </div>

          <div className="flex items-center space-x-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveRecipe('DRAFT')}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg shadow-2xs transition-colors disabled:opacity-50"
            >
              Save as Draft
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveRecipe('ACTIVE')}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm shadow-blue-500/20 flex items-center space-x-2 transition-all disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving Recipe...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save & Activate Recipe</span>
                </>
              )}
            </button>
          </div>
        </div>
          </>
        )}
      </div>

      {/* Edit Product Modal */}
      <EditProductModal
        isOpen={isEditModalOpen}
        product={product}
        onClose={() => setIsEditModalOpen(false)}
        onProductUpdated={(updated) => {
          setProduct((prev) => (prev ? { ...prev, ...updated } : updated));
          fetchProduct();
        }}
      />

      {/* Delete Product Confirmation Dialog */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-sm bg-white rounded-none shadow-2xl border border-slate-300 p-5 space-y-4">
            <div className="flex items-center space-x-3 text-red-600">
              <div className="w-9 h-9 rounded-none bg-red-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Delete Product?</h4>
                <p className="text-xs text-slate-500 font-mono">{product.productCode}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600">
              Are you sure you want to permanently delete <strong>{product.productName}</strong>? All associated formulation recipes will also be removed.
            </p>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={deleting}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 border border-slate-300 rounded-none hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteProduct}
                disabled={deleting}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-none transition-colors disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Raw Material Modal */}
      <AddRawMaterialModal
        isOpen={isAddRmModalOpen}
        onClose={() => setIsAddRmModalOpen(false)}
        onItemCreated={handleRawMaterialCreated}
      />
    </div>
  );
};

