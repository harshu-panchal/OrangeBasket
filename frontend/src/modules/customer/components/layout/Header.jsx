import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Search, ShoppingCart, Heart, User, MapPin, CloudRain, Sun, Snowflake, Cloud, CloudLightning, Wind } from 'lucide-react';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { useLocation as useAppLocation } from "../../context/LocationContext";
import { useSettings } from '@core/context/SettingsContext';
import LocationDrawer from '../shared/LocationDrawer';

const WeatherIconMap = {
    CloudRain,
    Sun,
    Snowflake,
    Cloud,
    CloudLightning,
    Wind
};

const Header = () => {
    const { settings } = useSettings();
    const { count: wishlistCount } = useWishlist();
    const { cartCount } = useCart();
    const location = useLocation();
    const navigate = useNavigate();
    const isCheckoutPage = location.pathname === '/checkout';
    const [isLocationOpen, setIsLocationOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const { currentLocation, refreshLocation } = useAppLocation();

    // Search placeholder animation
    const [searchPlaceholder, setSearchPlaceholder] = useState('Search ');
    const [typingState, setTypingState] = useState({
        textIndex: 0,
        charIndex: 0,
        isDeleting: false,
        isPaused: false
    });

    const staticText = "Search ";
    const typingPhrases = ['"bread"', '"milk"', '"chocolate"', '"eggs"', '"chips"'];

    React.useEffect(() => {
        const { textIndex, charIndex, isDeleting, isPaused } = typingState;
        const currentPhrase = typingPhrases[textIndex];

        if (isPaused) {
            const timeout = setTimeout(() => {
                setTypingState(prev => ({ ...prev, isPaused: false, isDeleting: true }));
            }, 2000);
            return () => clearTimeout(timeout);
        }

        const timeout = setTimeout(() => {
            if (!isDeleting) {
                if (charIndex < currentPhrase.length) {
                    setSearchPlaceholder(staticText + currentPhrase.substring(0, charIndex + 1));
                    setTypingState(prev => ({ ...prev, charIndex: prev.charIndex + 1 }));
                } else {
                    setTypingState(prev => ({ ...prev, isPaused: true }));
                }
            } else {
                if (charIndex > 0) {
                    setSearchPlaceholder(staticText + currentPhrase.substring(0, charIndex - 1));
                    setTypingState(prev => ({ ...prev, charIndex: prev.charIndex - 1 }));
                } else {
                    setTypingState(prev => ({
                        ...prev,
                        isDeleting: false,
                        textIndex: (prev.textIndex + 1) % typingPhrases.length
                    }));
                }
            }
        }, isDeleting ? 50 : 100);

        return () => clearTimeout(timeout);
    }, [typingState]);

    const weatherEnabled = settings?.weather?.isEnabled !== false;
    const ActiveWeatherIcon = settings?.weather?.icon ? WeatherIconMap[settings.weather.icon] : CloudRain;

    return (
        <header className="absolute top-3 md:top-6 left-0 right-0 z-[200] px-3 sm:px-4">
            <div className="container mx-auto max-w-6xl">
                {/* Mobile Top Row: Location */}
                <div className="md:hidden flex items-center justify-between mb-2.5 px-1">
                    <button
                        type="button"
                        data-lenis-prevent
                        data-lenis-prevent-touch
                        onClick={() => {
                            refreshLocation();
                            setIsLocationOpen(true);
                        }}
                        className="flex items-center gap-2.5 cursor-pointer active:scale-95 transition-transform border-0 bg-transparent p-0 text-left min-w-0"
                    >
                        <div className="h-9 w-9 bg-slate-100 rounded-xl flex items-center justify-center border border-slate-200 shadow-xs shrink-0">
                            <MapPin size={18} className="text-[var(--primary)]" />
                        </div>
                        <div className="flex flex-col leading-tight min-w-0">
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1">
                                <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></svg>
                                {currentLocation.time}
                            </span>
                            <div className="flex items-center gap-1 font-black text-slate-900 text-sm min-w-0">
                                <span className="max-w-[200px] truncate">{currentLocation.name}</span> <span className="text-[10px] opacity-60 shrink-0">▼</span>
                            </div>
                        </div>
                    </button>
                </div>

                {/* Main Header Capsule */}
                <div className="px-3.5 sm:px-5 md:px-6 lg:px-8 h-14 md:h-16 bg-white/95 backdrop-blur-sm rounded-full shadow-lg md:shadow-2xl flex items-center justify-between gap-2 md:gap-4 border border-slate-100/80">
                    {/* Logo + Weather + Location */}
                    <div className="flex items-center gap-2.5 md:gap-4 lg:gap-5 min-w-0 shrink-0">
                        <Link to="/" className="flex items-center gap-1 shrink-0">
                            <span className="text-lg sm:text-xl md:text-2xl font-black tracking-tight whitespace-nowrap" style={{ color: settings?.primaryColor || 'var(--primary)' }}>{settings?.appName || 'App'}</span>
                        </Link>

                        {/* Weather Widget */}
                        {weatherEnabled && (
                            <div className="hidden md:flex items-center gap-1 bg-blue-50/80 border border-blue-100/50 px-2.5 py-1 rounded-full text-blue-700 font-bold text-xs shadow-xs shrink-0">
                                {ActiveWeatherIcon && <ActiveWeatherIcon size={14} className="fill-current text-blue-500" />}
                                <span>{settings?.weather?.condition || 'Rain'}</span>
                            </div>
                        )}

                        {/* Location Selector (Desktop ONLY) */}
                        <button
                            type="button"
                            data-lenis-prevent
                            data-lenis-prevent-touch
                            onClick={() => {
                                refreshLocation();
                                setIsLocationOpen(true);
                            }}
                            className="hidden md:flex items-center gap-1.5 pl-3 lg:pl-4 border-l border-slate-200 cursor-pointer active:scale-95 transition-transform bg-transparent p-0 text-left min-w-0"
                        >
                            <div className="flex flex-col items-start leading-tight group min-w-0">
                                <span className="text-[9px] lg:text-[10px] font-bold text-slate-400 uppercase tracking-wider group-hover:text-[var(--primary)] transition-colors whitespace-nowrap">
                                    Delivery in {currentLocation.time}
                                </span>
                                <div className="flex items-center gap-1 font-bold text-slate-700 text-xs lg:text-sm group-hover:text-[var(--primary)] transition-colors min-w-0">
                                    <span className="max-w-[100px] lg:max-w-[140px] truncate">{currentLocation.name}</span> <MapPin size={13} className="shrink-0" />
                                </div>
                            </div>
                        </button>
                    </div>

                    {/* Desktop Navigation */}
                    <nav className="hidden md:flex items-center gap-3 lg:gap-5 shrink-0">
                        <Link to="/" className="text-xs lg:text-sm font-medium transition-colors hover:text-[var(--primary)] whitespace-nowrap">Home</Link>
                        <Link to="/categories" className="text-xs lg:text-sm font-medium transition-colors hover:text-[var(--primary)] whitespace-nowrap">Categories</Link>
                        <Link to="/offers" className="text-xs lg:text-sm font-medium transition-colors hover:text-[var(--primary)] whitespace-nowrap">Offers</Link>
                    </nav>

                    {/* Search Bar - Hidden on checkout page */}
                    {!isCheckoutPage && (
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                const trimmed = searchQuery.trim();
                                navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search', {
                                    state: trimmed ? { query: trimmed } : undefined,
                                });
                            }}
                            className="flex-1 min-w-0 flex items-center max-w-xs lg:max-w-sm"
                        >
                            <div className="relative w-full">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                                <input
                                    type="search"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={searchPlaceholder}
                                    className="w-full h-9 md:h-10 rounded-full border border-slate-200/80 bg-slate-100/60 md:bg-white pl-9 pr-3 text-xs sm:text-sm focus:ring-2 focus:ring-primary transition-all outline-none"
                                />
                            </div>
                        </form>
                    )}

                    {/* Desktop Right Icons */}
                    <div className="hidden md:flex items-center gap-1.5 lg:gap-3 shrink-0">
                        <Link to="/wishlist" className="relative flex items-center justify-center p-1.5 lg:p-2 hover:bg-slate-50 rounded-full transition-colors group">
                            <Heart className="h-5 w-5 text-slate-600 group-hover:text-[var(--primary)] transition-colors" />
                            {wishlistCount > 0 && (
                                <span className="absolute top-0 right-0 h-4.5 min-w-[18px] px-1 rounded-full bg-primary text-[9px] font-bold text-white flex items-center justify-center border-2 border-white shadow-sm">
                                    {wishlistCount}
                                </span>
                            )}
                        </Link>

                        <Link to="/checkout" id="header-cart-icon" className="relative flex items-center justify-center p-1.5 lg:p-2 hover:bg-slate-50 rounded-full transition-colors group">
                            <ShoppingCart className="h-5 w-5 text-slate-600 group-hover:text-[var(--primary)] transition-colors" />
                            {cartCount > 0 && (
                                <span className="absolute top-0 right-0 h-4.5 min-w-[18px] px-1 rounded-full bg-primary text-[9px] font-bold text-white flex items-center justify-center border-2 border-white shadow-sm">
                                    {cartCount}
                                </span>
                            )}
                        </Link>

                        <Link to="/profile" className="flex items-center justify-center p-1.5 lg:p-2 hover:bg-slate-50 rounded-full transition-colors">
                            <User className="h-5 w-5 text-slate-600 hover:text-[var(--primary)] transition-colors" />
                        </Link>
                    </div>
                </div>
            </div>

            {/* Location Selection Drawer */}
            <LocationDrawer
                isOpen={isLocationOpen}
                onClose={() => setIsLocationOpen(false)}
            />
        </header>
    );
};

export default Header;

