import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import { useEffect, lazy, Suspense } from "react";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";

const SITE_URL = "https://carbonez.ba";

const ROUTE_META = {
  bs: {
    "/": {
      title: "Carbon.ez | Karbonski Volani, Presvlačenje Volana i Auto Tapaciranje — Visoko, BiH",
      description:
        "Carbon.ez (Visoko, Bosna i Hercegovina) — ručna izrada karbonskih volana, presvlačenje i preoblikovanje volana (karbon, Alcantara, Nappa koža), online konfigurator te tapaciranje auto interijera i nautike.",
    },
    "/shop": {
      title: "Trgovina — Gotovi Volani i Dodaci | Carbon.ez BiH",
      description:
        "Pregledajte ponudu gotovih karbonskih volana, ručica mjenjača (paddles) i dodataka iz radionice Carbon.ez u Visokom (BiH).",
    },
    "/configurator": {
      title: "Online Konfigurator Volana — Dizajnirajte Custom Volan | Carbon.ez BiH",
      description:
        "Dizajnirajte svoj volan u stvarnom vremenu: odaberite oblik (fabrički, ravno dno, sportski), pravi karbon, italijansku Alkantaru, Nappa kožu i boju konca te zatražite cijenu.",
    },
    "/gallery": {
      title: "Galerija Radova — Custom Karbonski i Kožni Volani | Carbon.ez BiH",
      description:
        "Pogledajte galeriju ručno izrađenih karbonskih, Alcantara i kožnih volana ugrađenih u vozila naših klijenata širom BiH i regiona.",
    },
    "/about": {
      title: "O nama, Česta Pitanja i Kontakt — Visoko, BiH | Carbon.ez",
      description:
        "Saznajte više o radionici Carbon.ez iz Visokog (Bosna i Hercegovina) za presvlačenje volana, tapaciranje auto interijera i nautike. Kontakt: +387 61 353 966.",
    },
    "/privacy-policy": {
      title: "Politika Privatnosti | Carbon.ez",
      description: "Politika privatnosti i korištenja kolačića na web stranici Carbon.ez (carbonez.ba).",
    },
  },
  en: {
    "/": {
      title: "Carbon.ez | Custom Carbon Steering Wheels & Auto Upholstery — Bosnia",
      description:
        "Carbon.ez (Visoko, Bosnia & Herzegovina) — handcrafted custom carbon fiber, Italian Alcantara, and Nappa leather steering wheels, real-time configurator, and automotive/marine upholstery.",
    },
    "/shop": {
      title: "Shop — Custom Steering Wheels & Accessories | Carbon.ez",
      description: "Browse custom carbon steering wheels, paddle shifters, and interior performance accessories from Carbon.ez.",
    },
    "/configurator": {
      title: "Wheel Configurator — Design Your Custom Steering Wheel | Carbon.ez",
      description:
        "Customize your steering wheel shape, carbon fiber, Alcantara, leather, and stitching color in real time and request a quote.",
    },
    "/gallery": {
      title: "Gallery — Custom Steering Wheel Builds | Carbon.ez",
      description: "Explore completed custom carbon fiber, Alcantara, and leather steering wheel builds installed in customer cars.",
    },
    "/about": {
      title: "About Us, FAQ & Contact — Visoko, Bosnia & Herzegovina | Carbon.ez",
      description: "Learn about Carbon.ez custom steering wheel and automotive/marine upholstery workshop in Visoko, Bosnia & Herzegovina.",
    },
    "/privacy-policy": {
      title: "Privacy Policy | Carbon.ez",
      description: "Privacy and cookie policy for Carbon.ez (carbonez.ba).",
    },
  },
};

const NOINDEX_PREFIXES = ["/admin", "/dashboard", "/login", "/cart", "/auth/"];

function RouteManager() {
  const { pathname } = useLocation();
  const { lang } = useLanguage();
  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.lang = lang || "bs";

    const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
    const canonicalUrl = `${SITE_URL}${normalizedPath}`;

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", canonicalUrl);

    const metaTable = ROUTE_META[lang] || ROUTE_META.bs;
    const routeMeta = metaTable[normalizedPath];
    if (routeMeta) {
      document.title = routeMeta.title;
      const descEl = document.querySelector('meta[name="description"]');
      if (descEl) descEl.setAttribute("content", routeMeta.description);
    } else if (normalizedPath.startsWith("/product/")) {
      document.title =
        lang === "en" ? "Product Details | Carbon.ez" : "Detalji Proizvoda | Carbon.ez BiH";
    } else {
      document.title = metaTable["/"].title;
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
  }, [pathname, lang]);
  return null;
}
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
      <LanguageProvider>
        <RouteManager />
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
