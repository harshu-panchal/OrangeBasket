import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import LocationDrawer from "./LocationDrawer";
import StoreClosedBanner from "./StoreClosedBanner";
import { useLocation } from "../../context/LocationContext";
import { useProductDetail } from "../../context/ProductDetailContext";
import { useSettings } from "@core/context/SettingsContext";
import { useAuth } from "@core/context/AuthContext";
import { customerApi } from "../../services/customerApi";
import { cn } from "@/lib/utils";
import { useCart } from "../../context/CartContext";
import { useWishlist } from "../../context/WishlistContext";
import { applyCloudinaryTransform } from "@/core/utils/imageUtils";
import {
  buildHeaderGradient,
  buildMiniCartColor,
  buildSearchBarBackgroundColor,
  shiftHex,
} from "../../utils/headerTheme";
import { CloudRain, Sun, Snowflake, Cloud, CloudLightning, Wind } from 'lucide-react';
import Logo from "@/assets/Logo.png";

const WeatherIconMap = {
    CloudRain,
    Sun,
    Snowflake,
    Cloud,
    CloudLightning,
    Wind
};


// MUI Icons
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import SearchIcon from "@mui/icons-material/Search";
import MicIcon from "@mui/icons-material/Mic";
import ChevronDownIcon from "@mui/icons-material/KeyboardArrowDown";
import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import AccountCircleOutlinedIcon from "@mui/icons-material/AccountCircleOutlined";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import LanguageIcon from "@mui/icons-material/Language";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { useTranslation } from "@core/context/LanguageContext";

/** Full-width bottom stroke + tab curve; l/r are 0–100% of column where the inner bump sits. */
function buildActiveTabPath(l, r) {
  const y = 20;
  const mapX = (x) => l + ((x - 1.5) / (98.5 - 1.5)) * (r - l);
  // Softer shoulders + flatter crown for a cleaner active tab curve.
  return `M 0 ${y} L ${l} ${y} L ${l} 12 C ${mapX(2.6)} 7 ${mapX(8.2)} 1.55 ${mapX(15)} 1.55 L ${mapX(85)} 1.55 C ${mapX(91.8)} 1.55 ${mapX(97.4)} 7 ${mapX(98.5)} 12 V ${y} L 100 ${y}`;
}

function CategoryNavColumn({
  cat,
  isActive,
  categoryAccent,
  onCategorySelect,
  headerFontColor,
  headerIconColor,
}) {
  const iconColor = headerIconColor || "#111111";
  const colRef = useRef(null);
  const labelRef = useRef(null);
  const [lr, setLr] = useState({ l: 22, r: 78 });

  const measure = () => {
    if (!isActive || !colRef.current || !labelRef.current) return;
    const col = colRef.current.getBoundingClientRect();
    const lab = labelRef.current.getBoundingClientRect();
    if (col.width < 4) return;
    const pad = 5;
    const l = Math.max(0, ((lab.left - col.left - pad) / col.width) * 100);
    const r = Math.min(100, ((lab.right - col.left + pad) / col.width) * 100);
    if (r - l > 6) setLr({ l, r });
  };

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (colRef.current) ro.observe(colRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [isActive, cat.name]);

  const pathD = isActive ? buildActiveTabPath(lr.l, lr.r) : "";

  return (
    <motion.div
      ref={colRef}
      layout
      whileTap={{ scale: 0.96 }}
      transition={{
        layout: { type: "spring", stiffness: 520, damping: 38, mass: 0.55 },
      }}
      onClick={() => onCategorySelect && onCategorySelect(cat)}
      className="relative z-[2] flex min-w-[56px] shrink-0 cursor-pointer flex-col items-center gap-1 px-1.5 pb-1 pt-0.5 snap-start md:min-w-[68px]">
      <div 
        className={cn(
          "relative z-10 flex items-center justify-center rounded-full transition-all duration-300",
          isActive ? "h-11 w-11 md:h-12 md:w-12 shadow-sm" : "h-10 w-10 md:h-11 md:w-11 opacity-90"
        )}
        style={{
          backgroundColor: `${iconColor}15`,
        }}
      >
        {typeof cat.icon === "function" ||
          (typeof cat.icon === "object" && cat.icon.$$typeof) ? (
          <cat.icon
            sx={{
              fontSize: isActive ? { xs: 22, md: 24 } : { xs: 19, md: 21 },
              color: iconColor,
              transition: "color 0.2s, font-size 0.2s",
            }}
          />
        ) : typeof cat.icon === "string" && !cat.icon.startsWith("http") && !cat.icon.includes("/") ? (
          <span 
            className="transition-all duration-300 drop-shadow-sm" 
            style={{ 
              fontSize: isActive ? '22px' : '19px', 
              filter: isActive ? 'none' : 'grayscale(15%) opacity(90%)' 
            }}
          >
            {cat.icon}
          </span>
        ) : (
          <img
            src={applyCloudinaryTransform(cat.icon, "f_auto,q_auto,w_100")}
            alt={cat.name}
            loading="lazy"
            className="h-6 w-6 md:h-7 md:w-7 object-contain drop-shadow-sm transition-all duration-300"
            style={{ filter: isActive ? 'none' : 'brightness(0.95)' }}
          />
        )}
      </div>
      <div className="relative mt-px w-full">
        <span
          ref={labelRef}
          className={cn(
            "relative z-10 mx-auto block max-w-[74px] truncate px-0.5 pb-0.5 text-center text-[10px] leading-tight tracking-tight md:max-w-[92px] md:text-[11px]",
            isActive ? "font-black" : "font-semibold",
          )}
          style={{
            color: isActive ? iconColor : (headerFontColor || "#111111"),
            opacity: isActive ? 1 : 0.72,
          }}>
          {cat.name}
        </span>
      </div>

    </motion.div>
  );
}

const MainLocationHeader = ({
  categories = [],
  activeCategory,
  onCategorySelect,
  heroConfig,
  onHeightChange,
}) => {
  const { scrollY } = useScroll();
  const { t, language, setLanguage, languages } = useTranslation();
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const headerContainerRef = useRef(null);
  const desktopLangDropdownRef = useRef(null);
  const mobileLangDropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      const clickedInDesktop = desktopLangDropdownRef.current && desktopLangDropdownRef.current.contains(event.target);
      const clickedInMobile = mobileLangDropdownRef.current && mobileLangDropdownRef.current.contains(event.target);
      
      if (!clickedInDesktop && !clickedInMobile) {
        setIsLangDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isMobileView = typeof window !== "undefined" && window.innerWidth < 768;
  const [isLocationOpen, setIsLocationOpen] = useState(false);
  const [cartAnimData, setCartAnimData] = useState(null);

  // Dynamically load shopping-cart Lottie on mount
  useEffect(() => {
    import("../../../../assets/lottie/shopping-cart.json")
      .then((m) => setCartAnimData(m.default))
      .catch(() => { });
  }, []);
  const { currentLocation, refreshLocation, isFetchingLocation } =
    useLocation();
  const { isOpen: isProductDetailOpen } = useProductDetail();
  const { settings } = useSettings();
  const { isAuthenticated } = useAuth();
  const { cartCount } = useCart();
  const { count: wishlistCount } = useWishlist();
  const [unreadCount, setUnreadCount] = useState(0);
  const appName = settings?.appName || "App";
  const logoUrl = settings?.logoUrl || Logo;
  const isClosed = settings?.storeStatus?.isClosed === true;
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    customerApi
      .getNotifications({ limit: 1 })
      .then((res) => {
        if (!active) return;
        const count = Number(res?.data?.data?.unreadCount ?? res?.data?.result?.unreadCount ?? 0);
        setUnreadCount(Number.isFinite(count) && count > 0 ? count : 0);
      })
      .catch(() => {
        if (active) setUnreadCount(0);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrl]);

  useEffect(() => {
    if (!onHeightChange || !headerContainerRef.current) return;
    const node = headerContainerRef.current;
    const emitHeight = () => {
      if (window.scrollY > 10) return;
      const h = Math.ceil(node.getBoundingClientRect().height);
      if (h > 0) onHeightChange(h);
    };
    emitHeight();
    const ro = new ResizeObserver(emitHeight);
    ro.observe(node);
    window.addEventListener("resize", emitHeight);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", emitHeight);
    };
  }, [onHeightChange, isClosed, categories.length]);

  // Horizontal scroll for categories navigation
  const navRef = useRef(null);
  const mobileNavRef = useRef(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);

  const checkScroll = () => {
    if (navRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = navRef.current;
      setShowLeftArrow(scrollLeft > 5);
      setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 5);
    }
  };

  useEffect(() => {
    const el = navRef.current;
    if (el) {
      el.addEventListener("scroll", checkScroll);
      checkScroll();
      window.addEventListener("resize", checkScroll);
      const timer = setTimeout(checkScroll, 300);
      return () => {
        el.removeEventListener("scroll", checkScroll);
        window.removeEventListener("resize", checkScroll);
        clearTimeout(timer);
      };
    }
  }, [categories]);

  const handleScroll = (direction) => {
    if (navRef.current) {
      const scrollAmount = direction === "left" ? -180 : 180;
      navRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  // Search Logic
  const handleSearchClick = () => {
    navigate("/search");
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "Enter") {
      navigate("/search", { state: { query: e.target.value } });
    }
  };

  // Search placeholder animation
  const [searchPlaceholder, setSearchPlaceholder] = useState("Search ");
  const [typingState, setTypingState] = useState({
    textIndex: 0,
    charIndex: 0,
    isDeleting: false,
    isPaused: false,
  });

  const staticText = "Search ";
  const typingPhrases = [
    '"bread"',
    '"milk"',
    '"chocolate"',
    '"eggs"',
    '"chips"',
  ];

  useEffect(() => {
    const { textIndex, charIndex, isDeleting, isPaused } = typingState;
    const currentPhrase = typingPhrases[textIndex];

    if (isPaused) {
      const timeout = setTimeout(() => {
        setTypingState((prev) => ({
          ...prev,
          isPaused: false,
          isDeleting: true,
        }));
      }, 2000); // Pause after full phrase
      return () => clearTimeout(timeout);
    }

    const timeout = setTimeout(
      () => {
        if (!isDeleting) {
          // Typing
          if (charIndex < currentPhrase.length) {
            setSearchPlaceholder(
              staticText + currentPhrase.substring(0, charIndex + 1),
            );
            setTypingState((prev) => ({
              ...prev,
              charIndex: prev.charIndex + 1,
            }));
          } else {
            // Finished typing
            setTypingState((prev) => ({ ...prev, isPaused: true }));
          }
        } else {
          // Deleting
          if (charIndex > 0) {
            setSearchPlaceholder(
              staticText + currentPhrase.substring(0, charIndex - 1),
            );
            setTypingState((prev) => ({
              ...prev,
              charIndex: prev.charIndex - 1,
            }));
          } else {
            // Finished deleting
            setTypingState((prev) => ({
              ...prev,
              isDeleting: false,
              textIndex: (prev.textIndex + 1) % typingPhrases.length,
            }));
          }
        }
      },
      isDeleting ? 50 : 100,
    ); // 50ms deleting speed, 100ms typing speed

    return () => clearTimeout(timeout);
  }, [typingState]);

  // Mobile Search Placeholder Animation (Vertical Flip)
  const mobileSearchPhrases = [
    'Search "Atta, Rice, Oil, Maggi..."',
    'Search "Fresh Fruits & Veggies..."',
    'Search "Dairy, Bread & Eggs..."',
    'Search "Snacks & Munchies..."',
    'Search "Sweet Cravings..."',
    'Search "Cold Drinks & Juices..."',
  ];
  const [mobilePhraseIndex, setMobilePhraseIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setMobilePhraseIndex((prev) => (prev + 1) % mobileSearchPhrases.length);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  // Smooth scroll interpolations
  const headerTopPadding = useTransform(scrollY, [0, 160], [10, 10]);
  const headerBottomPadding = useTransform(scrollY, [0, 160], [4, 4]);
  const headerRoundness = useTransform(scrollY, [0, 160], [0, 0]);
  const bgOpacity = useTransform(scrollY, [0, 160], [1, 1]);

  // Content animations
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const mobileTopMaxHeight = useTransform(scrollY, [0, 80], [130, 0]);
  const mobileTopOpacity = useTransform(scrollY, [0, 80], [1, 0]);

  const contentHeight = useTransform(scrollY, [0, 160], ["64px", "64px"]);
  const contentOpacity = useTransform(scrollY, [0, 160], [1, 1]);
  const navHeight = useTransform(scrollY, [0, 200], ["82px", "82px"]);
  const navOpacity = useTransform(scrollY, [0, 200], [1, 1]);
  const navMargin = useTransform(scrollY, [0, 200], [6, 6]);
  const categorySpacing = useTransform(scrollY, [0, 200], [3, 3]);
  const cartOpacity = useTransform(scrollY, [0, 110, 150], [1, 1, 1]);
  const cartScale = useTransform(scrollY, [0, 110, 150], [1, 1, 1]);

  // Helper to hide elements completely when collapsed to prevent clicks
  const displayContent = useTransform(scrollY, (value) => "block");
  const displayNav = useTransform(scrollY, (value) => "flex");
  const displayCart = useTransform(scrollY, (value) => "block");

  const baseHeaderColor = activeCategory?.headerColor || "var(--primary)";
  const headerFontColor = "#111827";
  const headerIconColor = "#111111";

  const headerGradient = buildHeaderGradient(baseHeaderColor);
  const searchBarBg = buildSearchBarBackgroundColor(baseHeaderColor);
  const categoryAccent = headerIconColor;

  useEffect(() => {
    const c = buildMiniCartColor(baseHeaderColor);
    document.documentElement.style.setProperty("--customer-mini-cart-color", c);
    return () => {
      document.documentElement.style.removeProperty(
        "--customer-mini-cart-color",
      );
    };
  }, [baseHeaderColor]);

  const weatherEnabled = settings?.weather?.isEnabled !== false;
  const ActiveWeatherIcon = settings?.weather?.icon ? WeatherIconMap[settings.weather.icon] : CloudRain;

  const dynamicBgColor = heroConfig?.bannerType === "promotional" && heroConfig?.promotionalBanners?.bgColor
    ? heroConfig.promotionalBanners.bgColor
    : null;

  return (
    <>
      <div ref={headerContainerRef} className="fixed top-0 left-0 right-0 z-[200] flex flex-col pointer-events-auto">
        <StoreClosedBanner />
        <motion.div
          initial={false}
          style={{
            paddingTop: headerTopPadding,
            paddingBottom: headerBottomPadding,
            borderBottomLeftRadius: headerRoundness,
            borderBottomRightRadius: headerRoundness,
            opacity: bgOpacity,
            background: dynamicBgColor || "linear-gradient(to bottom, color-mix(in srgb, var(--primary) 8%, white) 0%, white 60%, white 100%)",
          }}
          className={cn(
            "px-3 sm:px-4 md:px-6 lg:px-[50px] overflow-visible transform-gpu will-change-transform border-none shadow-none",
            !dynamicBgColor && "border-b border-slate-100/70 shadow-[0_2px_15px_rgba(0,0,0,0.03)]"
          )}>
          {/* Subtle Glow Overlay */}
          <div className="absolute inset-0 bg-white/8 pointer-events-none" />

          <div className="max-w-7xl mx-auto relative z-20">
          {/* Desktop/Tablet Header Layout (md and above) */}
          <div className="hidden md:flex items-center justify-between gap-3 lg:gap-5 relative z-20 mb-2 mt-0.5">
            {/* Left Section: Logo + Location row */}
            <div className="flex items-center gap-3 lg:gap-5 min-w-0 shrink-0">
              <div
                onClick={() => navigate("/")}
                className="flex items-center gap-2 cursor-pointer group shrink-0">
                <div className="group-hover:scale-105 transition-transform duration-300">
                  {!logoFailed && logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={`${appName} Logo`}
                      onError={() => setLogoFailed(true)}
                      className="h-11 lg:h-12 w-auto max-w-[140px] object-contain"
                    />
                  ) : (
                    <span className="text-xl font-black tracking-tight text-primary whitespace-nowrap">{appName}</span>
                  )}
                </div>
              </div>

              {/* Weather Widget (Desktop) */}
              {weatherEnabled && (
                <div className="flex items-center gap-1 bg-blue-50/80 border border-blue-100/50 px-2 lg:px-2.5 py-1 rounded-full text-blue-700 font-bold text-xs shadow-sm shrink-0">
                    {ActiveWeatherIcon && <ActiveWeatherIcon size={14} className="fill-current text-blue-500" />}
                    <span>{settings?.weather?.condition || 'Rain'}</span>
                </div>
              )}

              {/* Location Block (Desktop inline row) */}
              <div className="flex flex-col border-l border-black/10 pl-3 lg:pl-4 h-10 justify-center min-w-0">
                <div className="flex items-center gap-1 opacity-70">
                  <AccessTimeIcon sx={{ fontSize: 13, color: headerFontColor }} />
                  <span
                    className="text-[10px] lg:text-[11px] font-bold uppercase tracking-wider leading-none whitespace-nowrap"
                    style={{ color: headerFontColor }}
                  >
                    {currentLocation.time}
                  </span>
                </div>
                <button
                  type="button"
                  data-lenis-prevent
                  data-lenis-prevent-touch
                  onClick={() => {
                    setIsLocationOpen(true);
                  }}
                  className="flex items-center gap-1 text-slate-900 hover:text-slate-700 cursor-pointer group active:scale-95 transition-all border-0 bg-transparent p-0 text-left min-w-0">
                  <LocationOnIcon sx={{ fontSize: 14, color: "inherit" }} />
                  <div
                    className="text-xs lg:text-[13px] font-bold leading-tight max-w-[130px] lg:max-w-[200px] xl:max-w-[260px] truncate"
                    style={{ color: headerFontColor }}
                  >
                    {isFetchingLocation
                      ? "Detecting location..."
                      : currentLocation.name}
                  </div>
                  <ChevronDownIcon
                    sx={{ fontSize: 12, opacity: 0.5, color: headerFontColor }}
                  />
                </button>
              </div>
            </div>

            {/* Center Section: Search Bar */}
            <div className="flex-1 min-w-0 max-w-xl px-1 lg:px-4">
              <motion.div
                onClick={handleSearchClick}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                className="bg-white rounded-full px-3.5 h-10 lg:h-11 border border-[#FF8200]/70 shadow-[0_0_10px_rgba(255,130,0,0.16)] flex items-center transition-all duration-200 focus-within:ring-2 focus-within:ring-[#FF8200]/40 cursor-pointer hover:shadow-[0_0_14px_rgba(255,130,0,0.28)]">
                <SearchIcon sx={{ color: "#FF8200", fontSize: 20 }} />
                <input
                  type="text"
                  placeholder={searchPlaceholder || "Search Products..."}
                  readOnly
                  className="flex-1 min-w-0 bg-transparent border-none outline-none pl-2 text-slate-800 font-semibold placeholder:text-slate-400 text-sm cursor-pointer"
                />
                <div className="flex items-center gap-2 border-l border-slate-200/60 pl-2.5 shrink-0">
                  <MicIcon sx={{ color: "#64748b", fontSize: 19 }} />
                </div>
              </motion.div>
            </div>

            {/* Right Section: Action Icons */}
            <div className="flex items-center gap-2.5 lg:gap-4 shrink-0">
              {/* Language Selector Dropdown */}
              <div className="relative" ref={desktopLangDropdownRef}>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-slate-200/60 bg-slate-50/70 hover:bg-slate-100/80 transition-all text-slate-700 hover:text-slate-900 cursor-pointer text-xs font-bold shadow-3xs"
                >
                  <LanguageIcon sx={{ fontSize: 15 }} className="text-slate-500" />
                  <span className="hidden lg:inline">{languages.find(l => l.code === language)?.flag}</span>
                  <span className="uppercase text-[11px]">{language}</span>
                  <ChevronDownIcon sx={{ fontSize: 14, opacity: 0.5 }} className={cn("transition-transform duration-200", isLangDropdownOpen ? "rotate-180" : "")} />
                </motion.button>

                {isLangDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-40 bg-white rounded-2xl border border-slate-100 shadow-xl py-1.5 z-[250] animate-in fade-in slide-in-from-top-1 duration-150">
                    {languages.map((lang) => (
                      <button
                        key={lang.code}
                        onClick={() => {
                          setLanguage(lang.code);
                          setIsLangDropdownOpen(false);
                        }}
                        className={cn(
                          "w-full text-left px-4 py-2 text-xs font-bold transition-colors flex items-center justify-between",
                          language === lang.code
                            ? "bg-orange-50 text-orange-600"
                            : "text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <span className="text-base">{lang.flag}</span>
                          <span>{lang.name}</span>
                        </span>
                        {language === lang.code && (
                          <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => navigate("/wishlist")}
                aria-label="Wishlist"
                className="p-1.5 rounded-full hover:bg-slate-100/70 transition-all relative group"
                style={{ color: headerFontColor }}
              >
                <FavoriteBorderOutlinedIcon sx={{ fontSize: 22 }} />
                {wishlistCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-rose-500 text-white text-[9px] font-black min-w-[17px] h-[17px] px-1 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                    {wishlistCount}
                  </span>
                )}
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => navigate("/notifications")}
                aria-label="Notifications"
                className="p-1.5 rounded-full hover:bg-slate-100/70 transition-all relative group"
                style={{ color: headerFontColor }}
              >
                <NotificationsNoneOutlinedIcon sx={{ fontSize: 22 }} />
                {isAuthenticated && unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-[#FF8200] text-white text-[9px] font-black min-w-[17px] h-[17px] px-1 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => navigate("/checkout")}
                aria-label="Cart"
                className="p-1.5 rounded-full hover:bg-slate-100/70 transition-all relative group"
                style={{ color: headerFontColor }}
              >
                <ShoppingCartOutlinedIcon sx={{ fontSize: 22 }} />
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-yellow-400 text-brand-900 text-[9px] font-black min-w-[17px] h-[17px] px-1 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                    {cartCount}
                  </span>
                )}
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                onClick={() => navigate("/profile")}
                aria-label="Profile"
                className="bg-slate-100/70 p-1 rounded-full hover:bg-slate-200/70 transition-all"
                style={{ color: headerFontColor }}
              >
                <AccountCircleOutlinedIcon sx={{ fontSize: 26 }} />
              </motion.button>
            </div>
          </div>

          {/* Mobile Header Layout (MOBILE ONLY) */}
          <div className="md:hidden pt-0.5 pb-1 space-y-1.5 select-none">
            {/* Top row: Logo/Branding + Bell Button */}
            <motion.div
              style={{
                maxHeight: mobileTopMaxHeight,
                opacity: mobileTopOpacity,
                overflow: "hidden"
              }}
              className="flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-2">
              {/* Brand Logo & Name */}
              <div onClick={() => navigate("/")} className="flex items-center gap-2 cursor-pointer min-w-0">
                {!logoFailed && logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={appName}
                    onError={() => setLogoFailed(true)}
                    className="h-11 w-11 object-contain shrink-0"
                  />
                ) : null}
                <div className="flex flex-col justify-center text-left min-w-0">
                  <div className="flex items-center gap-1.5 leading-none">
                    <span className="text-[16px] font-black text-[#FF8200] leading-none tracking-tight">Orange</span>
                    <span className="text-[16px] font-black text-[#2E7D32] leading-none tracking-tight">Basket</span>
                    {weatherEnabled && (
                      <div className="flex items-center gap-1 bg-blue-50/80 border border-blue-100/50 px-1.5 py-0.5 rounded-full shadow-3xs shrink-0">
                        {ActiveWeatherIcon && <ActiveWeatherIcon size={10} className="text-blue-500" />}
                        <span className="text-[8.5px] font-bold text-blue-700 leading-none">{settings?.weather?.condition || 'Rain'}</span>
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] font-black text-[#5D7E68] tracking-wide mt-0.5 leading-none">
                    Fresh. Fast. Reliable.
                  </span>
                </div>
              </div>

              {/* Right actions: Language Dropdown + Notification Bell Button */}
              <div className="flex items-center gap-2.5">
                {/* Language Selector Dropdown (Mobile) */}
                <div className="relative" ref={mobileLangDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)}
                    className="w-10 h-10 rounded-full bg-white border border-slate-100 flex items-center justify-center relative cursor-pointer active:scale-95 transition-all text-slate-800 shadow-3xs"
                  >
                    <LanguageIcon sx={{ fontSize: 20 }} className="text-slate-500" />
                  </button>

                  {isLangDropdownOpen && (
                    <div className="absolute right-0 mt-2 w-36 bg-white rounded-2xl border border-slate-100 shadow-xl py-1.5 z-[250] animate-in fade-in slide-in-from-top-1 duration-150">
                      {languages.map((lang) => (
                        <button
                          key={lang.code}
                          onClick={() => {
                            setLanguage(lang.code);
                            setIsLangDropdownOpen(false);
                          }}
                          className={cn(
                            "w-full text-left px-3.5 py-2 text-xs font-bold transition-colors flex items-center justify-between",
                            language === lang.code
                              ? "bg-orange-50 text-orange-600"
                              : "text-slate-600 hover:bg-slate-50"
                          )}
                        >
                          <span className="flex items-center gap-2">
                            <span className="text-base">{lang.flag}</span>
                            <span>{lang.name}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Notification Bell Button */}
                <button
                  onClick={() => navigate("/notifications")}
                  aria-label="Notifications"
                  className="w-10 h-10 rounded-full bg-white border border-slate-100 flex items-center justify-center relative cursor-pointer active:scale-95 transition-all text-slate-800 shadow-3xs"
                >
                  <NotificationsNoneOutlinedIcon sx={{ fontSize: 22 }} />
                  {isAuthenticated && unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-[#FF8200] text-white text-[9px] font-black min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center border border-white">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Middle row: Deliver to Address capsule (w-fit) */}
            <div className="flex justify-start">
              <div
                onClick={() => setIsLocationOpen(true)}
                className="w-fit max-w-[90%] flex items-center gap-1.5 bg-white border border-slate-100 rounded-full py-1 px-3 cursor-pointer shadow-3xs active:scale-[0.99] transition-all"
              >
                <LocationOnIcon sx={{ color: "#FF8200", fontSize: 18 }} className="shrink-0" />
                <div className="flex flex-col text-left min-w-0">
                  <span className="text-[8.5px] font-bold text-slate-400 uppercase tracking-wider leading-none">Deliver to</span>
                  <span className="text-[11.5px] font-black text-slate-800 truncate max-w-[190px] mt-0.5 leading-none">
                    {isFetchingLocation ? "Detecting location..." : currentLocation.name}
                  </span>
                </div>
                <ChevronDownIcon sx={{ color: "#64748b", fontSize: 15 }} className="shrink-0 ml-0.5" />
              </div>
            </div>
            </motion.div>

            {/* Bottom row: Unified Search Bar with Mic and Scanner SVG */}
            <motion.div
              onClick={handleSearchClick}
              animate={{ 
                borderColor: ["rgba(255, 130, 0, 0.7)", "rgba(255, 130, 0, 0.1)", "rgba(255, 130, 0, 0.7)"],
                boxShadow: ["0 0 10px rgba(255,130,0,0.2)", "0 0 0px rgba(255,130,0,0)", "0 0 10px rgba(255,130,0,0.2)"]
              }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
              className="w-full bg-white border-[1.5px] rounded-full px-4 h-10 flex items-center cursor-pointer overflow-hidden relative"
            >
              <SearchIcon sx={{ color: "#FF8200", fontSize: 20 }} className="shrink-0 relative z-10" />
              
              <div className="flex-1 relative h-full ml-2 flex items-center overflow-hidden">
                 <AnimatePresence mode="popLayout">
                    <motion.div
                       key={mobilePhraseIndex}
                       initial={{ y: -25, opacity: 0 }}
                       animate={{ y: 0, opacity: 1 }}
                       exit={{ y: 25, opacity: 0 }}
                       transition={{ duration: 0.5, ease: "anticipate" }}
                       className="absolute inset-0 flex items-center text-[12.5px] font-bold text-slate-400 whitespace-nowrap pointer-events-none"
                    >
                       {mobileSearchPhrases[mobilePhraseIndex]}
                    </motion.div>
                 </AnimatePresence>
              </div>
              
              <div className="flex items-center gap-3.5 shrink-0 ml-1 relative z-10 bg-white pl-2 h-full">
                <MicIcon sx={{ color: "#78909c", fontSize: 20 }} className="cursor-pointer" />
              </div>
            </motion.div>
          </div>

          {/* Categories Navigation Row (Shared for Desktop & Mobile) */}
          <div className="relative w-full overflow-visible">
            {/* Scroll arrows: desktop only */}
            {showLeftArrow && (
              <button
                onClick={() => handleScroll("left")}
                className="absolute left-0 z-30 hidden md:flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow-md border border-slate-100 hover:bg-white active:scale-90 transition-all cursor-pointer -ml-1.5"
                style={{ top: "calc(50% - 14px)" }}
              >
                <ChevronLeftIcon sx={{ fontSize: 18 }} />
              </button>
            )}

            {/* Mobile wrapper */}
            <div className="md:hidden w-full">
              <motion.div
                ref={mobileNavRef}
                style={{ height: navHeight, opacity: navOpacity, marginTop: navMargin }}
                className="relative z-10 flex items-end gap-1 overflow-x-auto overflow-y-visible px-2 pb-0 no-scrollbar"
              >
                {categories.map((cat) => (
                  <CategoryNavColumn
                    key={cat.id || cat._id}
                    cat={cat}
                    isActive={activeCategory?.id === (cat.id || cat._id)}
                    categoryAccent={categoryAccent}
                    onCategorySelect={onCategorySelect}
                    headerFontColor={headerFontColor}
                    headerIconColor={headerIconColor}
                  />
                ))}
              </motion.div>
            </div>

            {/* Desktop wrapper: full scrollable row */}
            <motion.div
              ref={navRef}
              style={{ height: navHeight, opacity: navOpacity, marginTop: navMargin }}
              className="relative z-10 hidden md:flex items-end gap-3 lg:gap-4 overflow-x-auto overflow-y-visible px-1 pb-0 no-scrollbar"
            >
              {categories.map((cat) => (
                <CategoryNavColumn
                  key={cat.id || cat._id}
                  cat={cat}
                  isActive={activeCategory?.id === (cat.id || cat._id)}
                  categoryAccent={categoryAccent}
                  onCategorySelect={onCategorySelect}
                  headerFontColor={headerFontColor}
                  headerIconColor={headerIconColor}
                />
              ))}
            </motion.div>

            {showRightArrow && (
              <button
                onClick={() => handleScroll("right")}
                className="absolute right-0 z-30 hidden md:flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow-md border border-slate-100 hover:bg-white active:scale-90 transition-all cursor-pointer -mr-1.5"
                style={{ top: "calc(50% - 14px)" }}
              >
                <ChevronRightIcon sx={{ fontSize: 18 }} />
              </button>
            )}
          </div>
          </div>

          {/* Background Decorative patterns */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-white/5 rounded-full blur-[100px] -mr-40 -mt-40 pointer-events-none" />
        </motion.div>
      </div>

      <LocationDrawer
        isOpen={isLocationOpen}
        onClose={() => setIsLocationOpen(false)}
      />
    </>
  );
};

export default MainLocationHeader;

