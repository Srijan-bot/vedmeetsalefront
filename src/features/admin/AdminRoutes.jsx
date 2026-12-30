import { useEffect } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import { ADMIN_ONLY, STAFF_ROLES } from '@/config/roles';
import Notice from '@/features/storefront/Notice';
import { lazyPage, preloadWhenIdle } from '@/lib/lazyPage';
import AccessGate from './access/AccessGate';
import ScreenGate from './access/ScreenGate';
import AdminLoginPage from './AdminLoginPage';
import AdminLayout from './layout/AdminLayout';
import { CONSULTATION_ROLES, PRODUCT_ROLES, SALES_ROLES, WRITER_ROLES } from './layout/adminNav';

// Each screen is its own download. The ones used every day follow as soon as the first screen is open.
const AdminHomePage = lazyPage(() => import('./home/AdminHomePage'));
const OrdersPage = lazyPage(() => import('./orders/OrdersPage'));
const OrderDetailsPage = lazyPage(() => import('./orders/OrderDetailsPage'));
const NewSalePage = lazyPage(() => import('./orders/sale/NewSalePage'));
const ProductsPage = lazyPage(() => import('./products/ProductsPage'));
const StockPage = lazyPage(() => import('@/features/inventory/stock/StockPage'));
const DAILY_PAGES = [AdminHomePage, OrdersPage, OrderDetailsPage, NewSalePage, ProductsPage, StockPage];

const RequestPage = lazyPage(() => import('./orders/whatsapp/RequestPage'));
const ReturnsPage = lazyPage(() => import('./orders/returns/ReturnsPage'));
const ReturnFormPage = lazyPage(() => import('./orders/returns/ReturnFormPage'));
const CustomersPage = lazyPage(() => import('./customers/CustomersPage'));
const SuppliersPage = lazyPage(() => import('./suppliers/SuppliersPage'));
const SupplierPage = lazyPage(() => import('./suppliers/SupplierPage'));
const NewPurchasePage = lazyPage(() => import('./suppliers/purchase/NewPurchasePage'));
const PurchasePage = lazyPage(() => import('./suppliers/purchase/PurchasePage'));
const ProductFormPage = lazyPage(() => import('./products/ProductFormPage'));
const CountStockPage = lazyPage(() => import('@/features/inventory/stock/CountStockPage'));
const StockHistoryPage = lazyPage(() => import('@/features/inventory/stock/StockHistoryPage'));
const StockPlanPage = lazyPage(() => import('@/features/inventory/stock/StockPlanPage'));
const StockRegisterPage = lazyPage(() => import('@/features/inventory/stock/StockRegisterPage'));
const LeadsPage = lazyPage(() => import('./leads/LeadsPage'));
const OffersPage = lazyPage(() => import('./offers/OffersPage'));
const CategoriesPage = lazyPage(() => import('./taxonomy/CategoriesPage'));
const AccountsPage = lazyPage(() => import('./accounts/AccountsPage'));
const SalesPage = lazyPage(() => import('./sales/SalesPage'));
const UsersPage = lazyPage(() => import('./users/UsersPage'));
const SettingsPage = lazyPage(() => import('./settings/SettingsPage'));
const WhatsAppSettingsPage = lazyPage(() => import('./settings/whatsapp/WhatsAppSettingsPage'));

const PrescriptionsPage = lazyPage(() => import('./prescriptions/PrescriptionsPage'));
const PrescriptionReviewPage = lazyPage(() => import('./prescriptions/PrescriptionReviewPage'));
const AppointmentsPage = lazyPage(() => import('./appointments/AppointmentsPage'));
const DoctorsPage = lazyPage(() => import('./doctors/DoctorsPage'));
const DoctorFormPage = lazyPage(() => import('./doctors/DoctorFormPage'));
const BlogsPage = lazyPage(() => import('./blogs/BlogsPage'));
const BlogFormPage = lazyPage(() => import('./blogs/BlogFormPage'));
const TeamChat = lazyPage(() => import('./chat/TeamChat'));
const PartnersPage = lazyPage(() => import('./partners/PartnersPage'));
const WarehousesPage = lazyPage(() => import('@/features/inventory/settings/WarehousesPage'));
const ShippingPage = lazyPage(() => import('@/features/inventory/settings/ShippingPage'));
const ReportsPage = lazyPage(() => import('@/features/inventory/reports/ReportsPage'));

/** The gates here decide who can open a screen. The menu in layout/adminNav.js repeats them. */
export default function AdminRoutes() {
  useEffect(() => preloadWhenIdle(DAILY_PAGES), []);

  return (
    <Routes>
      <Route path="login" element={<AdminLoginPage />} />

      <Route element={<AccessGate />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminHomePage />} />

          <Route element={<ScreenGate roles={SALES_ROLES} />}>
            <Route path="orders" element={<OrdersPage />} />
            <Route path="orders/new" element={<NewSalePage />} />
            <Route path="orders/returns" element={<ReturnsPage />} />
            <Route path="orders/request/:requestId" element={<RequestPage />} />
            <Route path="orders/:orderId" element={<OrderDetailsPage />} />
            <Route path="orders/:orderId/return" element={<ReturnFormPage />} />
            <Route path="customers" element={<CustomersPage />} />
          </Route>

          <Route element={<ScreenGate roles={PRODUCT_ROLES} />}>
            <Route path="products" element={<ProductsPage />} />
            <Route path="products/new" element={<ProductFormPage />} />
            <Route path="products/edit/:id" element={<ProductFormPage />} />
          </Route>

          <Route element={<ScreenGate roles={ADMIN_ONLY} />}>
            <Route path="stock" element={<StockPage />} />
            <Route path="stock/count" element={<CountStockPage />} />
            <Route path="stock/history" element={<StockHistoryPage />} />
            <Route path="stock/plan" element={<StockPlanPage />} />
            <Route path="stock/register" element={<StockRegisterPage />} />
            <Route path="suppliers" element={<SuppliersPage />} />
            <Route path="suppliers/purchase" element={<NewPurchasePage />} />
            <Route path="suppliers/bills/:billId" element={<PurchasePage />} />
            <Route path="suppliers/:supplierKey" element={<SupplierPage />} />
            <Route path="leads" element={<LeadsPage />} />
            <Route path="offers" element={<OffersPage />} />
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="accounting" element={<AccountsPage />} />
            <Route path="sales" element={<SalesPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="settings/whatsapp" element={<WhatsAppSettingsPage />} />
          </Route>

          {/* Extra screens: off until an admin turns them on in Settings. See config/features.js. */}
          <Route element={<ScreenGate roles={CONSULTATION_ROLES} feature="prescriptions" />}>
            <Route path="prescriptions" element={<PrescriptionsPage />} />
            <Route path="prescriptions/:id" element={<PrescriptionReviewPage />} />
          </Route>
          <Route element={<ScreenGate roles={CONSULTATION_ROLES} feature="appointments" />}>
            <Route path="appointments" element={<AppointmentsPage />} />
          </Route>
          <Route element={<ScreenGate roles={ADMIN_ONLY} feature="doctors" />}>
            <Route path="doctors" element={<DoctorsPage />} />
            <Route path="doctors/new" element={<DoctorFormPage />} />
            <Route path="doctors/edit/:id" element={<DoctorFormPage />} />
          </Route>
          <Route element={<ScreenGate roles={WRITER_ROLES} feature="blogs" />}>
            <Route path="blogs" element={<BlogsPage />} />
            <Route path="blogs/new" element={<BlogFormPage />} />
            <Route path="blogs/edit/:id" element={<BlogFormPage />} />
          </Route>
          <Route element={<ScreenGate roles={STAFF_ROLES} feature="teamChat" />}>
            <Route path="chat" element={<TeamChat />} />
          </Route>
          <Route element={<ScreenGate roles={ADMIN_ONLY} feature="partners" />}>
            <Route path="partners" element={<PartnersPage />} />
          </Route>
          <Route element={<ScreenGate roles={ADMIN_ONLY} feature="warehouses" />}>
            <Route path="warehouses" element={<WarehousesPage />} />
          </Route>
          <Route element={<ScreenGate roles={ADMIN_ONLY} feature="shipping" />}>
            <Route path="shipping" element={<ShippingPage />} />
          </Route>
          <Route element={<ScreenGate roles={ADMIN_ONLY} feature="stockReports" />}>
            <Route path="reports" element={<ReportsPage />} />
          </Route>

          {/* Bookmarks from before these three became one screen. */}
          <Route path="brands" element={<Navigate to="/admin/categories?show=brands" replace />} />
          <Route path="concerns" element={<Navigate to="/admin/categories?show=concerns" replace />} />

          <Route
            path="*"
            element={
              <Notice as="h1" title="This page does not exist" text="The link may be old, or mistyped.">
                <Link to="/admin/dashboard" className={buttonClass()}>Go to Home</Link>
              </Notice>
            }
          />
        </Route>
      </Route>
    </Routes>
  );
}