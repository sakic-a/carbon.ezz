import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import { useEffect, lazy, Suspense } from "react";

const SITE_URL = "https://carbonez.ba";

const ROUTE_TITLES = {
  "/": "Carbon.ez | Custom Steering Wheels",
  "/shop": "Shop | Carbon.ez",
  "/configurator": "Wheel Configurator | Carbon.ez",
  "/gallery": "Gallery | Carbon.ez",
  "/about": "About Us | Carbon.ez",
  "/privacy-policy": "Privacy Policy | Carbon.ez",
};

const NOINDEX_PREFIXES = ["/admin", "/dashboard", "/login", "/cart", "/auth/"];

function RouteManager() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);

    const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
    const canonicalUrl = `${SITE_URL}${normalizedPath}`;

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", canonicalUrl);

    if (ROUTE_TITLES[normalizedPath]) {
      document.title = ROUTE_TITLES[normalizedPath];
    } else if (normalizedPath.startsWith("/product/")) {
      document.title = "Product Details | Carbon.ez";
    } else {
      document.title = "Carbon.ez | Custom Steering Wheels";
    }

    const shouldNoIndex = NOINDEX_PREFIXES.some((prefix) =>
      normalizedPath === prefix || normalizedPath.startsWith(prefix)
    );
    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (shouldNoIndex) {
      if (!robotsMeta) {
        robotsMeta = document.createElement("meta");
        robotsMeta.setAttribute("name", "robots");
        document.head.appendChild(robotsMeta);
      }
      robotsMeta.setAttribute("content", "noindex, nofollow");
    } else if (robotsMeta) {
      robotsMeta.remove();
    }
  }, [pathname]);
  return null;
}
import { LanguageProvider } from "./context/LanguageContext";
import { AuthProvider } from "./context/AuthContext";
import { ShopProvider } from "./context/ShopContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import CookieBanner from "./components/common/CookieBanner";

const Cart = lazy(() => import("./pages/Cart"));
const Gallery = lazy(() => import("./pages/Gallery"));
const About = lazy(() => import("./pages/About"));
const Login = lazy(() => import("./pages/Login"));
const Admin = lazy(() => import("./pages/Admin"));
const Shop = lazy(() => import("./pages/Shop"));
const ProductDetails = lazy(() => import("./pages/ProductDetails"));
const UserDashboard = lazy(() => import("./pages/UserDashboard"));
const GoogleCallback = lazy(() => import("./pages/GoogleCallback"));
const Configurator = lazy(() => import("./pages/Configurator"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const NotFound = lazy(() => import("./pages/NotFound"));

function App() {
  return (
    <Router>
      <RouteManager />
      <LanguageProvider>
        <AuthProvider>
          <ShopProvider>
            <div className="min-h-screen flex flex-col font-sans text-slate-800">
              <Navbar />
              <main className="flex-grow">
                <Suspense fallback={<div className="min-h-[60vh]" />}>
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/product/:id" element={<ProductDetails />} />
                    <Route path="/cart" element={<Cart />} />
                    <Route path="/shop" element={<Shop />} />
                    <Route path="/gallery" element={<Gallery />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/admin" element={<Admin />} />
                    <Route path="/dashboard" element={<UserDashboard />} />
                    <Route path="/auth/google/callback" element={<GoogleCallback />} />
                    <Route path="/configurator" element={<Configurator />} />
                    <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </main>
              <Footer />
              <CookieBanner />
            </div>
          </ShopProvider>
        </AuthProvider>
      </LanguageProvider>
    </Router>
  );
}

export default App;
