import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { customerApi } from '../../services/customerApi';
import { Sparkles, Package, ChevronRight } from 'lucide-react';
import ProductCard from '../shared/ProductCard';
import { useLocation as useAppLocation } from '../../context/LocationContext';

const MonthlyBasketSection = () => {
    const [kitData, setKitData] = useState(null);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const { currentLocation } = useAppLocation();

    useEffect(() => {
        const fetchKits = async () => {
            const hasValidLocation =
                Number.isFinite(currentLocation?.latitude) &&
                Number.isFinite(currentLocation?.longitude);

            if (!hasValidLocation) {
                setKitData(null);
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                const response = await customerApi.getKitHomeData({
                    lat: currentLocation.latitude,
                    lng: currentLocation.longitude,
                });
                if (response?.data?.success) {
                    setKitData(response.data.result);
                }
            } catch (err) {
                console.error("Error fetching kit home data:", err);
                setKitData(null);
            } finally {
                setLoading(false);
            }
        };
        fetchKits();
    }, [currentLocation?.latitude, currentLocation?.longitude]);

    if (loading) return null;
    if (!kitData || (!kitData.banners?.length && !kitData.categories?.length && !kitData.kits?.length)) {
        return null;
    }

    const handleBannerClick = (banner) => {
        if (!banner?.linkType || banner.linkType === 'none' || !banner.linkValue) return;

        const rawValue = String(banner.linkValue).trim();
        if (banner.linkType === 'url') {
            window.open(rawValue, '_blank', 'noopener,noreferrer');
        } else if (banner.linkType === 'category') {
            navigate(`/category/${rawValue}`);
        } else if (banner.linkType === 'subcategory') {
            let route = rawValue;
            if (route.startsWith('http://') || route.startsWith('https://')) {
                try {
                    const urlObj = new URL(route);
                    route = urlObj.pathname + urlObj.search;
                } catch {
                    // fall back to raw route string
                }
            }
            if (route.startsWith('/') || route.startsWith('?')) {
                navigate(route);
            } else {
                navigate(`/subcategory/${route}`);
            }
        } else if (banner.linkType === 'product') {
            let route = rawValue;
            if (route.startsWith('http://') || route.startsWith('https://')) {
                try {
                    const urlObj = new URL(route);
                    route = urlObj.pathname + urlObj.search;
                } catch {
                    // fall back to raw route string
                }
            }
            if (route.startsWith('/') || route.startsWith('?')) {
                navigate(route);
            } else {
                navigate(`?product=${route}`);
            }
        } else if (banner.linkType === 'header') {
            navigate(`/?header=${rawValue}`);
        }
    };

    return (
        <div className="w-full py-5 md:py-8 my-2 md:my-4">
            <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-[50px]">

                {/* Section Header */}
                <div className="flex items-center justify-between mb-4 md:mb-5">
                    <h2 className="text-lg sm:text-xl md:text-2xl font-black text-slate-900 tracking-tight">
                        Monthly Baskets
                    </h2>
                </div>
                {/* Banner Grid (2 Banners side-by-side) */}
                {kitData.banners?.length > 0 && (
                    <div className="mt-2 md:mt-4 mb-5 md:mb-6 grid grid-cols-2 gap-2.5 md:gap-4">
                        {kitData.banners.slice(0, 2).map((banner, idx) => {
                            const isClickable = Boolean(banner?.linkType && banner.linkType !== 'none' && banner.linkValue);
                            return (
                                <div
                                    key={idx}
                                    onClick={isClickable ? () => handleBannerClick(banner) : undefined}
                                    className={`w-full aspect-[16/9] sm:aspect-[2/1] rounded-xl md:rounded-2xl overflow-hidden shadow-sm md:shadow-md group bg-slate-50 ${isClickable ? 'cursor-pointer' : ''}`}
                                >
                                    <img
                                        src={banner.imageUrl}
                                        alt={banner.title || `Monthly Basket Banner ${idx + 1}`}
                                        loading="lazy"
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                                    />
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Kit Categories */}
                {kitData.categories?.length > 0 && (
                    <div className="mb-5 md:mb-6">
                        <div className="flex gap-3 md:gap-4 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 md:mx-0 md:px-0 snap-x snap-mandatory scroll-smooth">
                            {kitData.categories.map((cat) => (
                                <div
                                    key={cat._id}
                                    onClick={() => navigate(`/category/${cat._id}`)}
                                    className="flex-shrink-0 w-[86px] sm:w-[96px] md:w-[112px] snap-start cursor-pointer group"
                                >
                                    <div className="relative w-full aspect-square rounded-2xl overflow-hidden border border-slate-100 shadow-sm bg-white group-hover:shadow-md group-hover:-translate-y-1 transition-all duration-300">
                                        {cat.image ? (
                                            <img
                                                src={cat.image}
                                                alt={cat.name}
                                                loading="lazy"
                                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-50 to-orange-100">
                                                <Package className="h-8 w-8 text-orange-400" />
                                            </div>
                                        )}
                                        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/30 to-transparent" />
                                    </div>
                                    <p className="mt-2 text-center text-xs font-bold text-slate-700 line-clamp-2 leading-tight">
                                        {cat.name}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Kit Grid */}
                {kitData.kits?.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
                        {kitData.kits.slice(0, 4).map((kit) => (
                            <ProductCard
                                key={kit._id}
                                product={kit}
                                onClick={() => navigate(`/kit/${kit._id}`)}
                            />
                        ))}
                    </div>
                )}


            </div>
        </div>
    );
};

export default MonthlyBasketSection;
