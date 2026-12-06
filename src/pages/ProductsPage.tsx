import React from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ProductListingPage } from '../modules/products/ProductListingPage';
import { ProductDetailPage } from '../modules/products/ProductDetailPage';

export const ProductsPage: React.FC = () => {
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

  return (
    <ProductListingPage
      onSelectProduct={(id) => navigate(`/products/${id}`)}
      openAddModalDirectly={isAddMode}
    />
  );
};

