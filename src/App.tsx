import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Navigate, Routes, Route, useLocation } from "react-router-dom";
import { lazy, Suspense, type ReactElement } from "react";
import { AuthProvider } from "./contexts/AuthContext";
import { HelmetProvider } from "react-helmet-async";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";

import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import FAQPage from "./pages/FAQPage";
import PricingPage from "./pages/PricingPage";
import NotFound from "./pages/NotFound";
import { readingPages } from "./reading-pages";
import ArticlesIndex from "./pages/articles/ArticlesIndex";
import PriceCheckerPage from "./pages/PriceCheckerPage";
import CookieBanner from "./components/CookieBanner";
import TawkChat from "./components/TawkChat";
import { FirstListingCoach } from "./components/onboarding/FirstListingCoach";
import ScrollToTop from "./components/ScrollToTop";
import VisitorPing from "./components/useVisitorPing";
import SessionHealthCheck from "./components/SessionHealthCheck";
import PostHogUserSync from "./components/PostHogUserSync";
import RequireAuth from "./components/RequireAuth";
import { OptionalAnalyticsProvider } from './components/OptionalAnalyticsProvider';
import {
  getLocalizedRoutePaths,
  getRoutePath,
  legacyLocalizedRoutes,
  type LocalizedRouteKey,
} from "./lib/localized-routes";

const ConnectAccountsPage = lazy(() => import("./pages/ConnectAccountsPage"));
const AddItemPage = lazy(() => import("./pages/AddItemPage"));
const EditItemPage = lazy(() => import("./pages/EditItemPage"));
const UserItemsPage = lazy(() => import("./pages/UserItemsPage"));
const ItemDetailPage = lazy(() => import("./pages/ItemDetailPage"));
const UserStatisticsPage = lazy(() => import("./pages/UserStatisticsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const PlatformSettingsPage = lazy(() => import("./pages/PlatformSettingsPage"));
const ButtonShowcase = lazy(() => import("./pages/ButtonShowcase"));

const queryClient = new QueryClient();

const localizedRouteElements = (key: LocalizedRouteKey, element: ReactElement) =>
  getLocalizedRoutePaths(key).map((path) => (
    <Route key={path} path={path} element={element} />
  ));

const LegacyLocalizedRedirect = ({ routeKey }: { routeKey: LocalizedRouteKey }) => {
  const location = useLocation();
  const target = getRoutePath(routeKey, 'pl');
  return <Navigate to={`${target}${location.search}${location.hash}`} replace />;
};

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <HelmetProvider>
        <AuthProvider>
          <OptionalAnalyticsProvider>
            <TooltipProvider>
              <Toaster />
              <ScrollToTop />
              <PostHogUserSync />
              <VisitorPing />
              <SessionHealthCheck />
              <div className="flex flex-col min-h-screen">
                <Navbar />
                <main className="flex-grow">
                  <Routes>
                    {localizedRouteElements('home', <HomePage />)}
                    {Object.entries(readingPages).map(([key, element]) =>
                      localizedRouteElements(key as LocalizedRouteKey, element)
                    )}
                    {localizedRouteElements('articles', <ArticlesIndex />)}
                    {localizedRouteElements('priceChecker', <PriceCheckerPage />)}
                    {localizedRouteElements('login', <LoginPage />)}
                    {localizedRouteElements('forgotPassword', <ForgotPasswordPage />)}
                    {localizedRouteElements('resetPassword', <ResetPasswordPage />)}
                    {localizedRouteElements('pricing', <PricingPage />)}
                    {localizedRouteElements('faq', <FAQPage />)}
                    <Route element={<Suspense fallback={null}><RequireAuth /></Suspense>}>
                      {localizedRouteElements('connectAccounts', <ConnectAccountsPage />)}
                      {localizedRouteElements('addItem', <AddItemPage />)}
                      {localizedRouteElements('userItems', <UserItemsPage />)}
                      {localizedRouteElements('itemDetail', <ItemDetailPage />)}
                      {localizedRouteElements('editItem', <EditItemPage />)}
                      {localizedRouteElements('statistics', <UserStatisticsPage />)}
                      {localizedRouteElements('settings', <SettingsPage />)}
                      {localizedRouteElements('platformSettings', <PlatformSettingsPage />)}
                    </Route>
                    {legacyLocalizedRoutes.map((route) => (
                      <Route
                        key={route.path}
                        path={route.path}
                        element={<LegacyLocalizedRedirect routeKey={route.key} />}
                      />
                    ))}
                    {/* Dev/Reference Pages (not linked in navigation) */}
                    <Route path="/dev/buttons" element={<Suspense fallback={null}><ButtonShowcase /></Suspense>} />

                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </main>
                <Footer />
                <CookieBanner />
                <FirstListingCoach />
                {import.meta.env.VITE_ENABLE_TAWK_CHAT !== 'false' && <TawkChat />}
              </div>
            </TooltipProvider>
          </OptionalAnalyticsProvider>
        </AuthProvider>
      </HelmetProvider>
    </QueryClientProvider>
  );
};
export default App;
