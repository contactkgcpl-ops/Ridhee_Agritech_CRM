import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, Users, Package, ShoppingCart, FileText, Target, Loader2 } from 'lucide-react';
import { api } from '../../services/api';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setResults(null);
      return;
    }

    if (query.trim().length < 2) {
      setResults(null);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.get(`/common/search?q=${encodeURIComponent(query)}`);
        if (res.data.success) {
          setResults(res.data.data);
        }
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  if (!isOpen) return null;

  const handleSelect = (link: string) => {
    navigate(link);
    onClose();
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'Customer': return <Users className="w-4 h-4 text-blue-500" />;
      case 'Item / SKU': return <Package className="w-4 h-4 text-emerald-500" />;
      case 'Sales Order': return <ShoppingCart className="w-4 h-4 text-purple-500" />;
      case 'Invoice': return <FileText className="w-4 h-4 text-amber-500" />;
      case 'Lead': return <Target className="w-4 h-4 text-rose-500" />;
      default: return <Search className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Search Bar */}
        <div className="relative flex items-center border-b border-slate-100 px-4 py-3">
          <Search className="w-5 h-5 text-slate-400 mr-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search across customers, items, orders, leads, invoices... (Press ESC to exit)"
            className="w-full text-base focus:outline-none text-slate-800 placeholder-slate-400"
            autoFocus
          />
          {loading && <Loader2 className="w-5 h-5 text-blue-600 animate-spin mr-2" />}
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results Area */}
        <div className="max-h-96 overflow-y-auto p-4 space-y-4">
          {!results && !loading && (
            <div className="py-8 text-center text-sm text-slate-400">
              Type at least 2 characters to search entire ERP database...
            </div>
          )}

          {results && Object.keys(results).length === 0 && !loading && (
            <div className="py-8 text-center text-sm text-slate-500">
              No matching records found for "{query}".
            </div>
          )}

          {results && (
            <>
              {['customers', 'items', 'salesOrders', 'invoices', 'leads'].map((category) => {
                const list = results[category] || [];
                if (list.length === 0) return null;

                return (
                  <div key={category} className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-2">
                      {category.replace(/([A-Z])/g, ' $1')} ({list.length})
                    </p>
                    {list.map((item: any, idx: number) => (
                      <div
                        key={idx}
                        onClick={() => handleSelect(item.link)}
                        className="flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-200 transition-colors"
                      >
                        <div className="flex items-center space-x-3">
                          <div className="p-2 bg-slate-100 rounded-lg">
                            {getIcon(item.type)}
                          </div>
                          <div>
                            <div className="text-sm font-medium text-slate-800">{item.title}</div>
                            <div className="text-xs text-slate-500">{item.subtitle}</div>
                          </div>
                        </div>
                        <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                          {item.type}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

