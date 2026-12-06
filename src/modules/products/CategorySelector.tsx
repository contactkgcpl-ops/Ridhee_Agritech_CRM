import React, { useState, useEffect, useMemo } from 'react';

export const PRODUCT_CATEGORIES = [
  'Masala & Blends',
  'Spices & Seasoning',
  'Bakery & Confectionery',
  'Food & Beverages',
  'Agro & Grains',
  'Chemicals & Solvents',
  'Packaging Material',
  'General'
];

export const RAW_MATERIAL_CATEGORIES = [
  'Raw Materials',
  'Spices & Herbs',
  'Grains & Seeds',
  'Packaging Material',
  'Chemicals & Solvents',
  'General'
];

const CUSTOM_OPTION = '__CUSTOM__';

interface CategorySelectorProps {
  value: string;
  onChange: (value: string) => void;
  options?: string[];
  accentColor?: 'blue' | 'emerald';
  placeholder?: string;
}

/**
 * Dropdown category selector with built-in custom category entry
 * (avoids native datalist filtering away options when a default value is filled).
 */
export const CategorySelector: React.FC<CategorySelectorProps> = ({
  value,
  onChange,
  options = PRODUCT_CATEGORIES,
  accentColor = 'blue',
  placeholder = 'Enter custom category'
}) => {
  const normalizedOptions = useMemo(() => {
    const trimmed = value.trim();
    if (trimmed && !options.includes(trimmed)) {
      return [trimmed, ...options];
    }
    return options;
  }, [options, value]);

  const [isCustomMode, setIsCustomMode] = useState(false);

  useEffect(() => {
    if (!value) return;
    if (options.includes(value)) {
      setIsCustomMode(false);
    }
  }, [value, options]);

  const focusClass =
    accentColor === 'emerald'
      ? 'focus:ring-emerald-500 focus:border-emerald-600'
      : 'focus:ring-blue-500 focus:border-blue-600';

  if (isCustomMode) {
    return (
      <div className="flex items-center space-x-1.5">
        <input
          type="text"
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 ${focusClass} transition-all`}
        />
        <button
          type="button"
          onClick={() => {
            if (!value.trim()) onChange(options[options.length - 1] || 'General');
            setIsCustomMode(false);
          }}
          className="px-2.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-none shrink-0"
        >
          List
        </button>
      </div>
    );
  }

  return (
    <select
      value={value}
      onChange={(e) => {
        if (e.target.value === CUSTOM_OPTION) {
          onChange('');
          setIsCustomMode(true);
        } else {
          onChange(e.target.value);
        }
      }}
      className={`w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 ${focusClass} transition-all`}
    >
      {normalizedOptions.map((cat) => (
        <option key={cat} value={cat}>
          {cat}
        </option>
      ))}
      <option value={CUSTOM_OPTION}>+ Add Custom Category...</option>
    </select>
  );
};
