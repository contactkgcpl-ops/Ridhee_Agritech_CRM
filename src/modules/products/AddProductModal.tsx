import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Package,
  Check,
  AlertCircle,
  Loader2,
  Sparkles,
  Layers,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Scale,
  CheckCircle2
} from 'lucide-react';
import { api } from '../../services/api';
import { Product, RawMaterialItem } from './types';
import { AddRawMaterialModal } from './AddRawMaterialModal';
import { CategorySelector, PRODUCT_CATEGORIES, RAW_MATERIAL_CATEGORIES } from './CategorySelector';
import { calculateRecipeTotal } from './recipeUtils';

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProductCreated?: (product: Product) => void;
  onRawMaterialCreated?: (rawMaterial: RawMaterialItem) => void;
  initialCategory?: string;
  defaultMode?: 'PRODUCT' | 'RAW_MATERIAL';
}

interface RecipeDraftItem {
  rawMaterialId: string;
  quantity: string | number;
  unit: string;
  remarks?: string;
}

const COMMON_UNITS = [
  { value: 'KG', label: 'Kilogram (KG)' },
  { value: 'GM', label: 'Gram (GM)' },
  { value: 'LITRE', label: 'Litre (LTR)' },
  { value: 'ML', label: 'Millilitre (ML)' },
  { value: 'PCS', label: 'Piece (PCS)' },
  { value: 'BOX', label: 'Box (BOX)' },
  { value: 'BAG', label: 'Bag (BAG)' }
];

export const AddProductModal: React.FC<AddProductModalProps> = ({
  isOpen,
  onClose,
  onProductCreated,
  onRawMaterialCreated,
  initialCategory = '',
  defaultMode = 'PRODUCT'
}) => {
  // Mode selection: 1. Finished Product vs 2. Raw Material
  const [itemType, setItemType] = useState<'PRODUCT' | 'RAW_MATERIAL'>(defaultMode);

  // Screen/step in Product creation: 1 = Product details, 2 = Recipe items
  const [productStep, setProductStep] = useState<1 | 2>(1);

  // ----------------------------------------------------
  // Product Fields
  // ----------------------------------------------------
  const [productName, setProductName] = useState('');
  const [brand, setBrand] = useState('');
  const [productCode, setProductCode] = useState('');
  const [category, setCategory] = useState(initialCategory || 'General');
  const [baseUnit, setBaseUnit] = useState('KG');
  const [sellingPrice, setSellingPrice] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [hasRecipe, setHasRecipe] = useState(true); // Recipe toggle (ON by default)

  // ----------------------------------------------------
  // Raw Material Fields (when itemType === 'RAW_MATERIAL')
  // ----------------------------------------------------
  const [rmName, setRmName] = useState('');
  const [rmUnit, setRmUnit] = useState('KG');
  const [rmStandardCost, setRmStandardCost] = useState('');
  const [rmCategory, setRmCategory] = useState('Raw Materials');

  // ----------------------------------------------------
  // Recipe formulation fields (Step 2)
  // ----------------------------------------------------
  const [recipeItems, setRecipeItems] = useState<RecipeDraftItem[]>([
    { rawMaterialId: '', quantity: '', unit: 'KG', remarks: '' }
  ]);
  const [recipeRemarks, setRecipeRemarks] = useState('');
  const [rawMaterialsList, setRawMaterialsList] = useState<RawMaterialItem[]>([]);
  const [isQuickRmModalOpen, setIsQuickRmModalOpen] = useState(false);

  // General state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync mode when defaultMode changes or opened
  useEffect(() => {
    if (isOpen) {
      setItemType(defaultMode);
      setProductStep(1);
      setError(null);
      fetchRawMaterials();
    }
  }, [isOpen, defaultMode]);

  const fetchRawMaterials = async () => {
    try {
      const res = await api.get('/products/raw-materials');
      setRawMaterialsList(res.data.data || []);
    } catch (err) {
      console.error('Failed to load raw materials list', err);
    }
  };

  // Recipe calculation for Step 2
  const totalRecipeWeight = useMemo(
    () => calculateRecipeTotal(recipeItems, baseUnit),
    [recipeItems, baseUnit]
  );
  const isRecipeOverLimit = totalRecipeWeight > 1.0001;

  // Live Raw Material formulation cost calculation for 1 baseUnit
  const totalRawMaterialCost = useMemo(() => {
    let sum = 0;
    for (const item of recipeItems) {
      const q = parseFloat(String(item.quantity)) || 0;
      const rm = rawMaterialsList.find((r) => r.id === item.rawMaterialId);
      const cost = Number(rm?.standardCost) || 0;
      const u = (item.unit || baseUnit).toUpperCase();
      const rmU = (rm?.unit || 'KG').toUpperCase();
      let effectiveQ = q;
      if (rmU === 'KG' && (u === 'GRAM' || u === 'GM' || u === 'G')) {
        effectiveQ = q / 1000;
      } else if (rmU === 'GM' && (u === 'KG')) {
        effectiveQ = q * 1000;
      } else if (rmU === 'LITRE' && (u === 'ML')) {
        effectiveQ = q / 1000;
      } else if (rmU === 'ML' && (u === 'LITRE')) {
        effectiveQ = q * 1000;
      }
      sum += effectiveQ * cost;
    }
    return Math.round(sum * 100) / 100;
  }, [recipeItems, rawMaterialsList, baseUnit]);

  if (!isOpen) return null;

  const resetForm = () => {
    setProductName('');
    setBrand('');
    setProductCode('');
    setCategory('General');
    setBaseUnit('KG');
    setSellingPrice('');
    setStatus('ACTIVE');
    setHasRecipe(true);
    setProductStep(1);

    setRmName('');
    setRmUnit('KG');
    setRmStandardCost('');
    setRmCategory('Raw Materials');

    setRecipeItems([{ rawMaterialId: '', quantity: '', unit: 'KG', remarks: '' }]);
    setRecipeRemarks('');
    setError(null);
  };

  // ----------------------------------------------------
  // SUBMIT HANDLER: RAW MATERIAL ("e khali store thay name")
  // ----------------------------------------------------
  const handleSaveRawMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rmName.trim()) {
      setError('Raw Material Name is required');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const res = await api.post('/products/raw-materials', {
        name: rmName.trim(),
        unit: rmUnit.toUpperCase(),
        standardCost: rmStandardCost ? Number(rmStandardCost) : 0,
        categoryName: rmCategory.trim() || 'Raw Materials'
      });

      const created: RawMaterialItem = res.data.data;
      if (onRawMaterialCreated) {
        onRawMaterialCreated(created);
      }
      resetForm();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to save raw material');
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------
  // STEP 1 PROCEED: PRODUCT
  // ----------------------------------------------------
  const handleProceedProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) {
      setError('Product Name is required');
      return;
    }

    // If recipe is OFF, directly create the product and finish!
    if (!hasRecipe) {
      try {
        setLoading(true);
        setError(null);

        const payload = {
          productName: productName.trim(),
          brand: brand.trim() || undefined,
          productCode: productCode.trim() || undefined,
          category: category.trim() || 'General',
          baseUnit: baseUnit.toUpperCase(),
          sellingPrice: sellingPrice ? Number(sellingPrice) : 0,
          status
        };

        const res = await api.post('/products', payload);
        const created: Product = res.data.data;

        if (onProductCreated) {
          onProductCreated(created);
        }
        resetForm();
        onClose();
      } catch (err: any) {
        setError(err.response?.data?.message || err.message || 'Failed to create product');
      } finally {
        setLoading(false);
      }
      return;
    }

    // If recipe is ON, go to Step 2 (Recipe Items formulation)
    setError(null);
    setProductStep(2);
  };

  // ----------------------------------------------------
  // STEP 2 SUBMIT: PRODUCT + RECIPE ITEMS FORMULATION
  // ----------------------------------------------------
  const handleSaveProductWithRecipe = async () => {
    // Validate recipe items
    const validItems = recipeItems.filter((i) => i.rawMaterialId && Number(i.quantity) > 0);
    if (validItems.length === 0) {
      setError('Please add at least one raw material item with a valid quantity');
      return;
    }

    if (isRecipeOverLimit) {
      setError(
        `Warning: Total ingredient quantity (${totalRecipeWeight.toFixed(3)} ${baseUnit}) cannot exceed 1.000 ${baseUnit}. Please reduce the ingredient quantities.`
      );
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // 1. Create Finished Product
      const prodPayload = {
        productName: productName.trim(),
        brand: brand.trim() || undefined,
        productCode: productCode.trim() || undefined,
        category: category.trim() || 'General',
        baseUnit: baseUnit.toUpperCase(),
        sellingPrice: sellingPrice ? Number(sellingPrice) : 0,
        status
      };
      const prodRes = await api.post('/products', prodPayload);
      const createdProduct: Product = prodRes.data.data;

      // 2. Save Active Recipe for 1 KG Base
      const recipePayload = {
        baseQuantity: 1.0,
        baseUnit: baseUnit.toUpperCase(),
        status: 'ACTIVE',
        remarks: recipeRemarks.trim() || undefined,
        items: validItems.map((i) => ({
          rawMaterialId: i.rawMaterialId,
          quantity: Number(i.quantity),
          unit: (i.unit || baseUnit).toUpperCase(),
          remarks: i.remarks?.trim() || undefined
        }))
      };

      await api.post(`/products/${createdProduct.id}/recipe`, recipePayload);

      if (onProductCreated) {
        onProductCreated(createdProduct);
      }
      resetForm();
      onClose();
    } catch (err: any) {
      setError(
        err.response?.data?.message || err.message || 'Failed to save product and recipe formulation'
      );
    } finally {
      setLoading(false);
    }
  };

  // Recipe row mutations
  const handleRecipeItemChange = (index: number, field: keyof RecipeDraftItem, value: any) => {
    if (error) setError(null);
    const updated = [...recipeItems];
    updated[index] = { ...updated[index], [field]: value };

    // Auto-sync unit if selecting raw material
    if (field === 'rawMaterialId') {
      const selected = rawMaterialsList.find((r) => r.id === value);
      if (selected) {
        updated[index].unit = selected.unit || baseUnit;
      }
    }
    setRecipeItems(updated);
  };

  const handleAddRecipeRow = () => {
    if (error) setError(null);
    setRecipeItems([...recipeItems, { rawMaterialId: '', quantity: '', unit: baseUnit, remarks: '' }]);
  };

  const handleRemoveRecipeRow = (index: number) => {
    if (error) setError(null);
    if (recipeItems.length <= 1) {
      setRecipeItems([{ rawMaterialId: '', quantity: '', unit: baseUnit, remarks: '' }]);
      return;
    }
    setRecipeItems(recipeItems.filter((_, i) => i !== index));
  };

  const handleQuickRmCreated = (newRm: RawMaterialItem) => {
    setRawMaterialsList((prev) => [newRm, ...prev]);
    // Optionally assign to the last empty row
    const emptyIdx = recipeItems.findIndex((r) => !r.rawMaterialId);
    if (emptyIdx !== -1) {
      handleRecipeItemChange(emptyIdx, 'rawMaterialId', newRm.id);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div
          className={`relative w-full ${
            itemType === 'PRODUCT' && productStep === 2 ? 'max-w-3xl' : 'max-w-2xl'
          } bg-white rounded-none shadow-2xl border border-slate-300 overflow-hidden animate-in fade-in zoom-in-95 duration-150 transition-all`}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white rounded-none">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-none bg-blue-600/30 border border-blue-400/30 flex items-center justify-center text-blue-300">
                {itemType === 'PRODUCT' ? (
                  <Package className="w-5 h-5" />
                ) : (
                  <Sparkles className="w-5 h-5 text-emerald-400" />
                )}
              </div>
              <div>
                <h2 className="text-base font-semibold">
                  {itemType === 'PRODUCT'
                    ? productStep === 1
                      ? 'Add Product'
                      : 'Configure Product Recipe (Screen 2)'
                    : 'Add Raw Material'}
                </h2>
                <p className="text-xs text-slate-300">
                  {itemType === 'PRODUCT'
                    ? productStep === 1
                      ? 'Add a new product into catalog & enable recipe if formulated'
                      : `Recipe formulation for 1 ${baseUnit} finished product`
                    : 'Add raw material into the catalog'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              type="button"
              className="p-1.5 rounded-none text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Type Selector (Option 1: Product vs Option 2: Raw Material) */}
          {productStep === 1 && (
            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => setItemType('PRODUCT')}
                className={`py-3 text-xs font-semibold flex items-center justify-center space-x-2 border-b-2 transition-colors ${
                  itemType === 'PRODUCT'
                    ? 'border-blue-600 text-blue-700 bg-white shadow-xs'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Package className="w-4 h-4 text-blue-600" />
                <span>1. Product (With Recipe Option)</span>
              </button>

              <button
                type="button"
                onClick={() => setItemType('RAW_MATERIAL')}
                className={`py-3 text-xs font-semibold flex items-center justify-center space-x-2 border-b-2 transition-colors ${
                  itemType === 'RAW_MATERIAL'
                    ? 'border-emerald-600 text-emerald-700 bg-white shadow-xs'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>2. Raw Material</span>
              </button>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded-none flex items-center space-x-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {/* ======================================================== */}
          {/* OPTION 2: RAW MATERIAL FORM ("khali store thay name")     */}
          {/* ======================================================== */}
          {itemType === 'RAW_MATERIAL' && (
            <form onSubmit={handleSaveRawMaterial} className="p-6 space-y-4">
              <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-none text-xs text-emerald-800">
                <strong>Raw Material Mode:</strong> Stores raw ingredient directly without recipe. You can select this raw material later in any product's recipe.
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Raw Material / Item Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={rmName}
                  onChange={(e) => setRmName(e.target.value)}
                  placeholder="e.g. Red Chilli Powder, Salt, Black Pepper, Edible Oil"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600 transition-all"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Measurement Unit <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={rmUnit}
                    onChange={(e) => setRmUnit(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600 transition-all"
                  >
                    {COMMON_UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Standard Cost (₹ / unit) <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={rmStandardCost}
                    onChange={(e) => setRmStandardCost(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <CategorySelector
                  value={rmCategory}
                  onChange={setRmCategory}
                  options={RAW_MATERIAL_CATEGORIES}
                  accentColor="emerald"
                  placeholder="e.g. Spices, Grains, Packaging"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 border border-slate-300 rounded-none hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-none flex items-center space-x-2 transition-all disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Raw Material...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Save Raw Material</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* ======================================================== */}
          {/* OPTION 1 - STEP 1: FINISHED PRODUCT DETAILS              */}
          {/* ======================================================== */}
          {itemType === 'PRODUCT' && productStep === 1 && (
            <form onSubmit={handleProceedProduct} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Product Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="e.g. Red Chilli Powder, Garam Masala"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-600 transition-all"
                  />
                </div>

                {/* Brand Name (Multi-Brand Support) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brand <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g. Salvin, Royal Spice"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-600 transition-all"
                  />
                </div>

                {/* Base Unit */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Base Unit of Measurement <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={baseUnit}
                    onChange={(e) => setBaseUnit(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-600 transition-all"
                  >
                    {COMMON_UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Selling Price / Per Unit Price */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Per {baseUnit || 'KG'} Selling Price (₹) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    placeholder="e.g. 350.00"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-600 transition-all font-mono font-bold text-slate-900"
                  />
                </div>

                {/* Product Code */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Code <span className="text-slate-400 font-normal">(Auto if blank)</span>
                  </label>
                  <input
                    type="text"
                    value={productCode}
                    onChange={(e) => setProductCode(e.target.value)}
                    placeholder="e.g. PRD-0001"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-600 transition-all font-mono"
                  />
                </div>

                {/* Category */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <CategorySelector
                    value={category}
                    onChange={setCategory}
                    options={PRODUCT_CATEGORIES}
                    accentColor="blue"
                  />
                </div>

                {/* Status */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-600 transition-all"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>

                {/* Recipe Toggle Switch */}
                <div className="sm:col-span-2 p-3.5 bg-blue-50/70 border border-blue-200 rounded-none flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-900 block flex items-center space-x-1.5">
                      <Layers className="w-4 h-4 text-blue-600" />
                      <span>Recipe Applicable / Has Recipe (Formulation)</span>
                    </span>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Turn ON if this product is made by combining/formulating multiple raw materials (e.g. Masala, Sauces, Blends).
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer ml-4">
                    <input
                      type="checkbox"
                      checked={hasRecipe}
                      onChange={(e) => setHasRecipe(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-none peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-none after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 border border-slate-300 rounded-none hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-none flex items-center space-x-2 transition-all disabled:opacity-50"
                >
                  {hasRecipe ? (
                    <>
                      <span>Next: Add Recipe Items (Screen 2)</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  ) : loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Product...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Save Product</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* ======================================================== */}
          {/* OPTION 1 - STEP 2: RECIPE FORMULATION (Screen 2)         */}
          {/* ======================================================== */}
          {itemType === 'PRODUCT' && productStep === 2 && (
            <div className="p-6 space-y-4">
              {/* Product and Base Summary Banner */}
              <div className="p-3.5 bg-slate-900 text-white rounded-none flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border border-slate-800">
                <div>
                  <span className="text-[11px] text-blue-400 font-semibold uppercase tracking-wider">
                    Product Formulation (Screen 2)
                  </span>
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <span>{productName}</span>
                    {brand.trim() && (
                      <span className="text-[11px] px-2 py-0.5 bg-amber-500/20 text-amber-200 border border-amber-400/40 rounded-none font-semibold">
                        {brand.trim()}
                      </span>
                    )}
                    <span className="text-xs px-2 py-0.5 bg-blue-600/40 text-blue-300 border border-blue-400/30 rounded-none font-mono">
                      Base: 1 {baseUnit} Finished Product
                    </span>
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsQuickRmModalOpen(true)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-none transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Quick Add Raw Material</span>
                </button>
              </div>

              {/* Costing & Margin Comparison Card */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-blue-50/70 border border-blue-200 rounded-none">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Formulation RM Cost</span>
                  <span className="text-base font-bold font-mono text-slate-900">
                    ₹{totalRawMaterialCost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                  <span className="text-[10px] text-slate-500 block">Total raw material cost / {baseUnit}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Selling Price</span>
                  <div className="flex items-center space-x-1 mt-0.5">
                    <span className="text-xs font-bold text-slate-700">₹</span>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={sellingPrice}
                      onChange={(e) => setSellingPrice(e.target.value)}
                      placeholder="0.00"
                      className="w-24 px-2 py-0.5 text-xs font-mono font-bold bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    <span className="text-[10px] text-slate-500">/ {baseUnit}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Edit anytime for this product</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Gross Profit Margin</span>
                  <span className={`text-base font-bold font-mono ${(Number(sellingPrice) - totalRawMaterialCost) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    ₹{(Number(sellingPrice) - totalRawMaterialCost).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    <span className="text-xs font-normal ml-1">
                      ({Number(sellingPrice) > 0 ? (((Number(sellingPrice) - totalRawMaterialCost) / Number(sellingPrice)) * 100).toFixed(1) : '0'}%)
                    </span>
                  </span>
                  <span className="text-[10px] text-slate-500 block">profit per {baseUnit}</span>
                </div>
              </div>

              <div className="text-xs text-slate-600 bg-slate-50 p-2.5 border border-slate-200 rounded-none flex items-center justify-between">
                <span>Select raw materials from dropdown and enter the required weights for 1 {baseUnit} finished product:</span>
                <span className="font-semibold text-slate-800">
                  Total Weight:{' '}
                  <span
                    className={`font-bold ${
                      isRecipeOverLimit
                        ? 'text-rose-600'
                        : Math.abs(totalRecipeWeight - 1.0) < 0.0001
                          ? 'text-emerald-600'
                          : 'text-blue-700'
                    }`}
                  >
                    {totalRecipeWeight.toFixed(3)} {baseUnit}
                  </span>{' '}
                  / 1.000 {baseUnit}
                </span>
              </div>

              {/* Recipe Items Table */}
              <div className="border border-slate-200 overflow-x-auto rounded-none max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2 w-10 text-center">#</th>
                      <th className="px-3 py-2">Raw Material / Ingredient <span className="text-red-500">*</span></th>
                      <th className="px-3 py-2 w-28">Std Rate (₹)</th>
                      <th className="px-3 py-2 w-28">Weight / Qty <span className="text-red-500">*</span></th>
                      <th className="px-3 py-2 w-20">Unit</th>
                      <th className="px-3 py-2 w-24 text-right">Line RM Cost</th>
                      <th className="px-3 py-2">Remarks</th>
                      <th className="px-2 py-2 w-10 text-center"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recipeItems.map((row, idx) => {
                      const rm = rawMaterialsList.find((r) => r.id === row.rawMaterialId);
                      const q = parseFloat(String(row.quantity)) || 0;
                      let effectiveQ = q;
                      const u = (row.unit || baseUnit).toUpperCase();
                      const rmU = (rm?.unit || 'KG').toUpperCase();
                      if (rmU === 'KG' && (u === 'GRAM' || u === 'GM' || u === 'G')) effectiveQ = q / 1000;
                      else if (rmU === 'GM' && (u === 'KG')) effectiveQ = q * 1000;
                      else if (rmU === 'LITRE' && (u === 'ML')) effectiveQ = q / 1000;
                      else if (rmU === 'ML' && (u === 'LITRE')) effectiveQ = q * 1000;
                      const lineCost = effectiveQ * (Number(rm?.standardCost) || 0);

                      return (
                        <tr key={idx} className="hover:bg-slate-50/80">
                          <td className="px-3 py-2 text-center text-slate-400 font-mono text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={row.rawMaterialId}
                              onChange={(e) => handleRecipeItemChange(idx, 'rawMaterialId', e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                              <option value="">-- Select Raw Material --</option>
                              {rawMaterialsList.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name} ({item.itemCode}) [{item.unit}] {Number(item.standardCost) > 0 ? `• ₹${Number(item.standardCost).toFixed(2)}` : ''}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-2 text-slate-600 font-mono text-[11px]">
                            {rm ? (Number(rm.standardCost) > 0 ? `₹${Number(rm.standardCost).toFixed(2)}/${rm.unit}` : '₹0.00') : '-'}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              placeholder="0.000"
                              value={row.quantity}
                              onChange={(e) => handleRecipeItemChange(idx, 'quantity', e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono text-right"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={row.unit}
                              onChange={(e) => handleRecipeItemChange(idx, 'unit', e.target.value)}
                              className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono text-center"
                            >
                              {COMMON_UNITS.map((u) => (
                                <option key={u.value} value={u.value}>
                                  {u.value}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-slate-800 text-[11px]">
                            {rm && q > 0 ? `₹${lineCost.toFixed(2)}` : '-'}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              placeholder="Optional remark"
                              value={row.remarks || ''}
                              onChange={(e) => handleRecipeItemChange(idx, 'remarks', e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                          </td>
                          <td className="px-2 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveRecipeRow(idx)}
                              className="p-1 text-slate-400 hover:text-red-600 rounded-none transition-colors"
                              title="Remove row"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Add Row Button */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleAddRecipeRow}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 border border-blue-300 bg-blue-50/50 hover:bg-blue-100 rounded-none transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add Ingredient Row</span>
                </button>

                {Math.abs(totalRecipeWeight - 1.0) < 0.0001 ? (
                  <span className="inline-flex items-center text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 border border-emerald-200 rounded-none font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                    Ingredients balanced to 1.000 {baseUnit}
                  </span>
                ) : isRecipeOverLimit ? (
                  <span className="inline-flex items-center text-xs text-rose-700 bg-rose-50 px-2.5 py-1 border border-rose-300 rounded-none font-semibold">
                    <AlertCircle className="w-3.5 h-3.5 mr-1 text-rose-600" />
                    Exceeds 1.000 {baseUnit} limit ({totalRecipeWeight.toFixed(3)} {baseUnit})
                  </span>
                ) : (
                  <span className="text-[11px] text-amber-700 bg-amber-50 px-2.5 py-1 border border-amber-200 rounded-none">
                    Current total: {totalRecipeWeight.toFixed(3)} {baseUnit} (Standard base: 1.000 {baseUnit})
                  </span>
                )}
              </div>

              {isRecipeOverLimit && (
                <div className="p-3 bg-rose-50 border border-rose-300 rounded-none flex items-start space-x-2 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Warning:</strong> Total ingredient quantity (<strong>{totalRecipeWeight.toFixed(3)} {baseUnit}</strong>) is more than the <strong>1.000 {baseUnit}</strong> formulation base. Reduce ingredient quantities to 1.000 {baseUnit} or less to save.
                  </span>
                </div>
              )}

              {/* Remarks */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Recipe Formulation Remarks <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={recipeRemarks}
                  onChange={(e) => setRecipeRemarks(e.target.value)}
                  placeholder="e.g. Mixing instructions, roasting order, special temperature..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setProductStep(1);
                  }}
                  disabled={loading}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-300 rounded-none hover:bg-slate-50 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>← Back to Product Info</span>
                </button>

                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={loading}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 border border-slate-300 rounded-none hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveProductWithRecipe}
                    disabled={loading}
                    className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-none flex items-center space-x-2 transition-all disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving Product & Recipe...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Save Product & Recipe</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Add Raw Material Modal inside Step 2 */}
      <AddRawMaterialModal
        isOpen={isQuickRmModalOpen}
        onClose={() => setIsQuickRmModalOpen(false)}
        onItemCreated={handleQuickRmCreated}
      />
    </>
  );
};
