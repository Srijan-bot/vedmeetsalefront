import { Suspense, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import PageLoader from '@/components/PageLoader';

import HomePage from '@/features/storefront/home/HomePage';
import StorefrontLayout from '@/features/storefront/layout/StorefrontLayout';

import ProductPage from '@/features/storefront/product/ProductPage';
import ShopPage from '@/features/storefront/shop/ShopPage';
import { lazyPage, preloadWhenIdle } from '@/lib/lazyPage';
import MaintenanceGate from './MaintenanceGate';
import ScrollToTop from './ScrollToTop';

// Home, the shop and product pages are where people arrive, so they come with the first download.
// The other public pages follow once the first page is on screen.
const CartPage = lazyPage(() => import('@/features/storefront/cart/CartPage'));
const PrescriptionPage = lazyPage(() => import('@/features/storefront/prescription/PrescriptionPage'));
const AboutPage = lazyPage(() => import('@/features/storefront/pages/AboutPage'));
const ContactPage = lazyPage(() => import('@/features/storefront/pages/ContactPage'));
const LoginPage = lazyPage(() => import('@/features/auth/LoginPage'));
const SignupPage = lazyPage(() => import('@/features/auth/SignupPage'));
const ProfilePage = lazyPage(() => import('@/features/account/ProfilePage'));
const SHOPPER_PAGES = [CartPage, PrescriptionPage, AboutPage, ContactPage, LoginPage, SignupPage, ProfilePage];

// Only fetched by the people who open them. Shoppers never download the staff screens.
const NotFoundPage = lazyPage(() => import('@/features/storefront/pages/NotFoundPage'));
const OrderPage = lazyPage(() => import('@/features/orders/OrderPage'));
const InvoicePage = lazyPage(() => import('@/features/orders/InvoicePage'));
const AdminRoutes = lazyPage(() => import('@/features/admin/AdminRoutes'));

/** Pages of features that are switched off. Old links go to the home page. */
const RETIRED_PATHS = [
  '/payment',
  '/offers',
  '/blog',
  '/blog/:slug',
  '/consultation',
  '/consult',
  '/book-appointment',
  '/legacy',
  '/legacy/product/:id',
];

/** The stock screens used to be a separate area. Old bookmarks open the screen that replaced them. */
const MOVED_INVENTORY_PATHS = {
  '/inventory/movement': '/admin/stock/history',
  '/inventory/accounting': '/admin/accounting',
  '/inventory/reports': '/admin/reports',
  '/inventory/settings': '/admin/settings',
  '/inventory/*': '/admin/stock',
};

const isStaffPage = () => /^\/(admin|invoice|inventory)\b/.test(window.location.pathname);

export default function App() {
  useEffect(() => {
    if (!isStaffPage()) preloadWhenIdle(SHOPPER_PAGES);
  }, []);

  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/admin/*" element={<AdminRoutes />} />
          {Object.entries(MOVED_INVENTORY_PATHS).map(([path, newPath]) => (
            <Route key={path} path={path} element={<Navigate to={newPath} replace />} />
          ))}
          <Route path="/invoice/:orderId" element={<InvoicePage />} />

          <Route element={<MaintenanceGate />}>
            {RETIRED_PATHS.map((path) => (
              <Route key={path} path={path} element={<Navigate to="/" replace />} />
            ))}
            <Route element={<StorefrontLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/product/:id" element={<ProductPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<Navigate to="/cart" replace />} />
              <Route path="/prescription" element={<PrescriptionPage />} />
              {['/prescriptions', '/prescriptions/:id'].map((path) => (
                <Route key={path} path={path} element={<Navigate to="/prescription" replace />} />
              ))}
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/complete-profile" element={<ProfilePage />} />
            </Route>
          </Route>

          <Route element={<StorefrontLayout />}>
            <Route path="/order/:orderId" element={<OrderPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
