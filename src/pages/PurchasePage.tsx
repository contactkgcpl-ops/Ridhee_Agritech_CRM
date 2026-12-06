import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Tags,
  FileText,
  ShoppingBag,
  PackageCheck,
  ShieldCheck,
  RotateCcw,
  DollarSign,
  FileBarChart,
  AlertTriangle
} from 'lucide-react';

import { StockShortageAlertsBanner } from '../modules/purchase/StockShortageAlertsBanner';
import { OrderRequirementsTab } from '../modules/purchase/OrderRequirementsTab';
import { PurchaseDashboardTab } from '../modules/purchase/PurchaseDashboardTab';
import { VendorsTab } from '../modules/purchase/VendorsTab';
import { VendorProductsTab } from '../modules/purchase/VendorProductsTab';
import { PurchaseRequisitionsTab } from '../modules/purchase/PurchaseRequisitionsTab';
import { PurchaseOrdersTab } from '../modules/purchase/PurchaseOrdersTab';
import { GoodsReceiptTab } from '../modules/purchase/GoodsReceiptTab';
import { QualityInspectionTab } from '../modules/purchase/QualityInspectionTab';
import { PurchaseReturnsTab } from '../modules/purchase/PurchaseReturnsTab';
import { VendorRefundsTab } from '../modules/purchase/VendorRefundsTab';
import { PurchaseReportsTab } from '../modules/purchase/PurchaseReportsTab';

export const PurchasePage: React.FC = () => {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();

  // Active tab state
  const validTabs = [
    'dashboard',
    'shortages',
    'vendors',
    'vendor-products',
    'requisitions',
    'orders',
    'grn',
    'inspections',
    'returns',
    'refunds',
    'reports'
  ];

  const currentTab = tab && validTabs.includes(tab) ? tab : 'dashboard';
  const [navParams, setNavParams] = useState<any>(null);

  const handleTabChange = (tabKey: string, params?: any) => {
    if (params) setNavParams(params);
    navigate(`/purchase/${tabKey}`);
  };

  const tabsConfig = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'shortages', label: 'Order Shortages & MRP', icon: AlertTriangle },
    { key: 'vendors', label: 'Vendors', icon: Users },
    { key: 'vendor-products', label: 'Vendor Products & Prices', icon: Tags },
    { key: 'requisitions', label: 'Purchase Requisitions', icon: FileText },
    { key: 'orders', label: 'Purchase Orders', icon: ShoppingBag },
    { key: 'grn', label: 'Goods Receipt (GRN)', icon: PackageCheck },
    { key: 'inspections', label: 'Quality Inspection', icon: ShieldCheck },
    { key: 'returns', label: 'Purchase Returns', icon: RotateCcw },
    { key: 'refunds', label: 'Vendor Refunds', icon: DollarSign },
    { key: 'reports', label: 'Purchase Reports', icon: FileBarChart }
  ];

  return (
    <div className="p-6 space-y-4 max-w-[1600px] mx-auto min-h-screen">
      {/* Stock Shortage & Low Stock Alerts Banner */}
      <StockShortageAlertsBanner onViewFullScreen={() => handleTabChange('shortages')} />

      {/* 10-Tab Navigation Bar */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <div className="flex border-b border-slate-100 min-w-max">
          {tabsConfig.map((t) => {
            const Icon = t.icon;
            const isActive = currentTab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => handleTabChange(t.key)}
                className={`flex items-center space-x-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all whitespace-nowrap ${
                  isActive
                    ? 'border-blue-600 text-blue-700 bg-blue-50/40'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Contents */}
      <div className="transition-all">
        {currentTab === 'dashboard' && <PurchaseDashboardTab onNavigateTab={handleTabChange} />}
        {currentTab === 'shortages' && <OrderRequirementsTab onNavigateTab={handleTabChange} />}
        {currentTab === 'vendors' && <VendorsTab />}
        {currentTab === 'vendor-products' && <VendorProductsTab />}
        {currentTab === 'requisitions' && <PurchaseRequisitionsTab onNavigateTab={handleTabChange} />}
        {currentTab === 'orders' && <PurchaseOrdersTab onNavigateTab={handleTabChange} />}
        {currentTab === 'grn' && <GoodsReceiptTab onNavigateTab={handleTabChange} navigationParams={navParams} />}
        {currentTab === 'inspections' && <QualityInspectionTab />}
        {currentTab === 'returns' && <PurchaseReturnsTab onNavigateTab={handleTabChange} navigationParams={navParams} />}
        {currentTab === 'refunds' && <VendorRefundsTab onNavigateTab={handleTabChange} navigationParams={navParams} />}
        {currentTab === 'reports' && <PurchaseReportsTab />}
      </div>
    </div>
  );
};

export default PurchasePage;
