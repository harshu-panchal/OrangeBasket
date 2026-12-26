import React, { lazy, useMemo, useEffect, Suspense } from 'react';
import { createBrowserRouter, RouterProvider, Outlet, Navigate } from 'react-router-dom';
import ProtectedRoute from '../guards/ProtectedRoute';
import RoleGuard from '../guards/RoleGuard';
import { UserRole } from '../constants/roles';
import RootErrorBoundary from '../../shared/components/RootErrorBoundary';
import { setActiveRole, ROLES } from '../auth/activeRoleStore';

// Providers for Customer Module
import { WishlistProvider } from '../../modules/customer/context/WishlistContext';
import { CartProvider } from '../../modules/customer/context/CartContext';
import { CartAnimationProvider } from '../../modules/customer/context/CartAnimationContext';
import { ProductDetailProvider } from '../../modules/customer/context/ProductDetailContext';
import { VariantSelectionProvider } from '../../modules/customer/context/VariantSelectionContext';
import { LocationProvider } from '../../modules/customer/context/LocationContext';
import { PageTransitionProvider } from '../../modules/customer/context/PageTransitionContext';
import ScrollToTop from '../../modules/customer/components/shared/ScrollToTop';

// Public Pages (lazy-loaded to reduce initial bundle size)
const Auth = lazy(() => import('../../modules/seller/pages/Auth'));
const ApplicationPending = lazy(() => import('../../modules/seller/pages/ApplicationPending'));
const WarehouseAuth = lazy(() => import('../../modules/warehouse/pages/Auth'));
const WarehouseApplicationPending = lazy(() => import('../../modules/warehouse/pages/ApplicationPending'));
const AdminAuth = lazy(() => import('../../modules/admin/pages/AdminAuth'));
const DeliveryAuth = lazy(() => import('../../modules/delivery/pages/DeliveryAuth'));
const CustomerAuth = lazy(() => import('../../modules/customer/pages/CustomerAuth'));

// Customer Pages (lazy-loaded)
const Home = lazy(() => import('../../modules/customer/pages/Home'));
const CategoriesPage = lazy(() => import('../../modules/customer/pages/CategoriesPage'));
const CategoryProductsPage = lazy(() => import('../../modules/customer/pages/CategoryProductsPage'));
const WishlistPage = lazy(() => import('../../modules/customer/pages/WishlistPage'));
const OffersPage = lazy(() => import('../../modules/customer/pages/OffersPage'));
const ShopByStorePage = lazy(() => import('../../modules/customer/pages/ShopByStorePage'));
const ProfilePage = lazy(() => import('../../modules/customer/pages/ProfilePage'));
const OrdersPage = lazy(() => import('../../modules/customer/pages/OrdersPage'));
const OrderTransactionsPage = lazy(() => import('../../modules/customer/pages/OrderTransactionsPage'));
const AddressesPage = lazy(() => import('../../modules/customer/pages/AddressesPage'));
const SettingsPage = lazy(() => import('../../modules/customer/pages/SettingsPage'));
const SupportPage = lazy(() => import('../../modules/customer/pages/SupportPage'));
const ChatPage = lazy(() => import('../../modules/customer/pages/ChatPage'));
const TermsPage = lazy(() => import('../../modules/customer/pages/TermsPage'));
const PrivacyPage = lazy(() => import('../../modules/customer/pages/PrivacyPage'));
const AboutPage = lazy(() => import('../../modules/customer/pages/AboutPage'));
const EditProfilePage = lazy(() => import('../../modules/customer/pages/EditProfilePage'));
const OrderDetailPage = lazy(() => import('../../modules/customer/pages/OrderDetailPage'));
const ProductDetailPage = lazy(() => import('../../modules/customer/pages/ProductDetailPage'));
const KitDetailPage = lazy(() => import('../../modules/customer/pages/KitDetailPage'));
const CheckoutPage = lazy(() => import('../../modules/customer/pages/CheckoutPage'));
const PaymentStatusPage = lazy(() => import('../../modules/customer/pages/PaymentStatusPage'));
const SearchPage = lazy(() => import('../../modules/customer/pages/SearchPage'));
const WalletPage = lazy(() => import('../../modules/customer/pages/WalletPage'));
const NotificationsPage = lazy(() => import('../../modules/customer/pages/NotificationsPage'));

// Lazy load heavy modules
const SellerModule = lazy(() => import('../../modules/seller/routes/index'));
const AdminModule = lazy(() => import('../../modules/admin/routes/index'));
const DeliveryModule = lazy(() => import('../../modules/delivery/routes/index'));
const WarehouseModule = lazy(() => import('../../modules/warehouse/routes/index'));
const DynamicLegalPage = lazy(() => import('../../shared/components/DynamicLegalPage'));

import CustomerLayout from '../../modules/customer/components/layout/CustomerLayout';

const CustomerLayoutWrapper = () => {
    useEffect(() => {
        setActiveRole(ROLES.CUSTOMER);
    }, []);

    return (
        <LocationProvider>
            <PageTransitionProvider>
                <WishlistProvider>
                    <CartProvider>
                        <CartAnimationProvider>
                            <ProductDetailProvider>
                                <VariantSelectionProvider>
                                    <ScrollToTop />
                                    <CustomerLayout>
                                        <Suspense fallback={<div className="flex h-screen items-center justify-center font-outfit">Loading...</div>}>
                                            <Outlet />
                                        </Suspense>
                                    </CustomerLayout>
                                </VariantSelectionProvider>
                            </ProductDetailProvider>
                        </CartAnimationProvider>
                    </CartProvider>
                </WishlistProvider>
            </PageTransitionProvider>
        </LocationProvider>
    );
};

const AppRouter = () => {
    const router = useMemo(() => createBrowserRouter([
        {
            path: '/',
            element: <Outlet />,
            errorElement: <RootErrorBoundary />,
            children: [
                {
                    path: 'login',
                    element: <CustomerAuth />,
                },
                {
                    path: 'signup',
                    element: <CustomerAuth />,
                },
                {
                    path: 'seller/auth',
                    element: <Auth />,
                },
                {
                    path: 'seller/pending-approval',
                    element: <ApplicationPending />,
                },
                {
                    path: 'warehouse/auth',
                    element: <WarehouseAuth />,
                },
                {
                    path: 'warehouse/pending-approval',
                    element: <WarehouseApplicationPending />,
                },
                {
                    path: 'admin/auth',
                    element: <AdminAuth />,
                },
                {
                    path: 'delivery/auth',
                    element: <DeliveryAuth />,
                },
                // Public legal pages for each module
                {
                    path: 'seller/terms',
                    element: <Suspense fallback={<div className="flex h-screen items-center justify-center">Loading...</div>}><DynamicLegalPage type="terms" audience="seller" onBack={() => window.history.back()} /></Suspense>,
                },
                {
                    path: 'seller/privacy',
                    element: <Suspense fallback={<div className="flex h-screen items-center justify-center">Loading...</div>}><DynamicLegalPage type="privacy" audience="seller" onBack={() => window.history.back()} /></Suspense>,
                },
                {
                    path: 'warehouse/terms',
                    element: <Suspense fallback={<div className="flex h-screen items-center justify-center">Loading...</div>}><DynamicLegalPage type="terms" audience="warehouse" onBack={() => window.history.back()} /></Suspense>,
                },
                {
                    path: 'warehouse/privacy',
                    element: <Suspense fallback={<div className="flex h-screen items-center justify-center">Loading...</div>}><DynamicLegalPage type="privacy" audience="warehouse" onBack={() => window.history.back()} /></Suspense>,
                },
                {
                    path: 'delivery/support',
                    element: <Suspense fallback={<div className="flex h-screen items-center justify-center">Loading...</div>}><DynamicLegalPage type="terms" audience="delivery" onBack={() => window.history.back()} /></Suspense>,
                },
                {
                    path: 'delivery/privacy',
                    element: <Suspense fallback={<div className="flex h-screen items-center justify-center">Loading...</div>}><DynamicLegalPage type="privacy" audience="delivery" onBack={() => window.history.back()} /></Suspense>,
                },
                {
                    path: 'seller/*',
                    element: (
                        <ProtectedRoute>
                            <RoleGuard allowedRoles={[UserRole.SELLER]}>
                                <SellerModule />
                            </RoleGuard>
                        </ProtectedRoute>
                    ),
                },
                {
                    path: 'admin/*',
                    element: (
                        <ProtectedRoute>
                            <RoleGuard allowedRoles={[UserRole.ADMIN]}>
                                <AdminModule />
                            </RoleGuard>
                        </ProtectedRoute>
                    ),
                },
                {
                    path: 'delivery/*',
                    element: (
                        <ProtectedRoute>
                            <RoleGuard allowedRoles={[UserRole.DELIVERY]}>
                                <DeliveryModule />
                            </RoleGuard>
                        </ProtectedRoute>
                    ),
                },
                {
                    path: 'warehouse/*',
                    element: (
                        <ProtectedRoute>
                            <RoleGuard allowedRoles={[UserRole.WAREHOUSE]}>
                                <WarehouseModule />
                            </RoleGuard>
                        </ProtectedRoute>
                    ),
                },
                {
                    path: 'unauthorized',
                    element: <div className="flex h-screen items-center justify-center font-outfit">Unauthorized Access</div>,
                },
                {
                    // Public customer pages: legal pages (store compliance) and the payment gateway return page.
                    element: <CustomerLayoutWrapper />,
                    children: [
                        { path: 'support', element: <TermsPage /> },
                        { path: 'terms', element: <TermsPage /> },
                        { path: 'privacy', element: <PrivacyPage /> },
                        { path: 'about', element: <AboutPage /> },
                        { path: 'payment-status', element: <PaymentStatusPage /> },
                    ]
                },
                {
                    // Everything else in the customer panel requires login.
                    element: <ProtectedRoute><CustomerLayoutWrapper /></ProtectedRoute>,
                    children: [
                        { index: true, element: <Home /> },
                        { path: 'categories', element: <CategoriesPage /> },
                        { path: 'category/:categoryName', element: <CategoryProductsPage /> },
                        { path: 'subcategory/:subcategoryId', element: <CategoryProductsPage /> },
                        { path: 'product/:id', element: <ProductDetailPage /> },
                        { path: 'kit/:id', element: <KitDetailPage /> },
                        { path: 'offers', element: <OffersPage /> },
                        { path: 'shop-by-store', element: <ShopByStorePage /> },
                        { path: 'search', element: <SearchPage /> },
                        { path: 'wishlist', element: <WishlistPage /> },
                        { path: 'orders', element: <OrdersPage /> },
                        { path: 'orders/:orderId', element: <OrderDetailPage /> },
                        { path: 'transactions', element: <OrderTransactionsPage /> },
                        { path: 'addresses', element: <AddressesPage /> },
                        { path: 'settings', element: <SettingsPage /> },
                        { path: 'help', element: <SupportPage /> },
                        { path: 'chat', element: <ChatPage /> },
                        { path: 'checkout', element: <CheckoutPage /> },
                        { path: 'profile', element: <ProfilePage /> },
                        { path: 'profile/edit', element: <EditProfilePage /> },
                        { path: 'wallet', element: <WalletPage /> },
                        { path: 'notifications', element: <NotificationsPage /> },
                    ]
                },
                {
                    path: '*',
                    element: <Navigate to="/" replace />
                }
            ]
        }
    ]), []);

    return <RouterProvider router={router} />;
};

export default AppRouter;
