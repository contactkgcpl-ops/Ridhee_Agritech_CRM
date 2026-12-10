import React from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  Package,
  FolderTree,
  Scale,
  Award,
  Tag,
  DollarSign,
  Layers
} from 'lucide-react';
import { ProductListingPage } from '../modules/products/ProductListingPage';
import { ProductDetailPage } from '../modules/products/ProductDetailPage';
import { ProductMastersTab } from '../modules/products/ProductMastersTab';
import { SkuManagementTab } from '../modules/products/SkuManagementTab';
import { SellingPriceTab } from '../modules/products/SellingPriceTab';
import { RecipeBomTab } from '../modules/products/RecipeBomTab';

interface ProductsPageProps {
  activeSection?: 'master' | 'categories' | 'units' | 'brands' | 'skus' | 'pricing' | 'recipes';
}

export const ProductsPage: React.FC<ProductsPageProps> = ({ activeSection = 'master' }) => {
  const params = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const productId = params.id;
  const isAddMode = location.pathname === '/products/new' || location.search.includes('action=new');

  if (productId) {
    return (
      <ProductDetailPage
        productId={productId}
        onBack={() => navigate('/products')}
      />
    );
  }

  const menuTabs = [
    { key: 'master', label: 'Product Master', path: '/products', icon: Package },
    { key: 'categories', label: 'Category Master', path: '/products/categories', icon: FolderTree },
    { key: 'units', label: 'Unit Master', path: '/products/units', icon: Scale },
    { key: 'brands', label: 'Brand Master', path: '/products/brands', icon: Award },
    { key: 'skus', label: 'Pack Size / SKU Management', path: '/products/skus', icon: Tag },
    { key: 'pricing', label: 'Selling Price Management', path: '/products/pricing', icon: DollarSign },
    { key: 'recipes', label: 'Recipe / BOM', path: '/products/recipes', icon: Layers }
  ] as const;

  return (
    <div className="space-y-4">
      {/* 7-Item Product Module Sub-Navigation Bar */}
      <div className="bg-white border border-slate-300 shadow-xs overflow-x-auto">
        <div className="flex border-b border-slate-100 min-w-max">
          {menuTabs.map((t) => {
            const Icon = t.icon;
            const isActive = activeSection === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => navigate(t.path)}
                className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all whitespace-nowrap ${
                  isActive
                    ? 'border-blue-600 text-blue-700 bg-blue-50/40'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeSection === 'master' && (
        <ProductListingPage
          onSelectProduct={(id) => navigate(`/products/${id}`)}
          openAddModalDirectly={isAddMode}
        />
      )}
      {activeSection === 'categories' && <ProductMastersTab mode="categories" />}
      {activeSection === 'units' && <ProductMastersTab mode="units" />}
      {activeSection === 'brands' && <ProductMastersTab mode="brands" />}
      {activeSection === 'skus' && <SkuManagementTab />}
      {activeSection === 'pricing' && <SellingPriceTab />}
      {activeSection === 'recipes' && <RecipeBomTab />}
    </div>
  );
};
