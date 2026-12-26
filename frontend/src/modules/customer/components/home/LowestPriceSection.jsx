import React from "react";
import { ChevronRight, ShoppingBag } from "lucide-react";
import ProductCard from "../shared/ProductCard";

const LowestPriceSection = ({ products, onSeeAll }) => {
  const [timeLeft, setTimeLeft] = React.useState("00 : 00 : 00");

  React.useEffect(() => {
    const updateTimer = () => {
      const now = new Date();
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);
      const diff = endOfDay - now;
      if (diff <= 0) {
        setTimeLeft("00 : 00 : 00");
        return;
      }
      const hrs = String(Math.floor(diff / (1000 * 60 * 60))).padStart(2, "0");
      const mins = String(Math.floor((diff / (1000 * 60)) % 60)).padStart(2, "0");
      const secs = String(Math.floor((diff / 1000) % 60)).padStart(2, "0");
      setTimeLeft(`${hrs} : ${mins} : ${secs}`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!products || products.length === 0) return null;

  return (
    <div className="mt-2 mb-4 md:mt-4 md:mb-8">
      <div className="relative overflow-hidden bg-white py-5 md:py-8 border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-[50px] relative z-10">
          <div className="flex justify-between items-center gap-2 mb-4 md:mb-6">
            <div className="flex items-center flex-wrap gap-2 min-w-0">
              <div className="w-7 h-7 rounded-full bg-orange-50 flex items-center justify-center text-[#FF8200] shrink-0">
                <ShoppingBag size={14} className="fill-current" />
              </div>
              <h3 className="text-base sm:text-lg md:text-xl font-black text-[#1A1A1A] tracking-tight leading-none">
                Today's Deals
              </h3>
              <div className="bg-[#FFF7F0] text-slate-800 text-[10px] md:text-xs font-extrabold px-2.5 py-1 rounded-full flex items-center justify-center tracking-wide leading-none border border-orange-100 select-none tabular-nums">
                {timeLeft}
              </div>
            </div>
            <button
              onClick={onSeeAll}
              className="flex items-center gap-0.5 text-[#FF8200] hover:text-orange-600 font-bold text-xs md:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer">
              See All
              <ChevronRight size={14} strokeWidth={3} />
            </button>
          </div>
          <div className="relative z-10 flex overflow-x-auto gap-3 md:gap-4 pb-3 no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 snap-x snap-mandatory scroll-smooth scroll-pl-4 md:scroll-pl-0 after:content-[''] after:w-1 after:shrink-0">
            {[...products].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 12).map((product) => (
              <div key={product.id} className="w-[152px] sm:w-[172px] md:w-[192px] lg:w-[206px] shrink-0 snap-start smooth-transform">
                <ProductCard
                  product={product}
                  className="bg-white shadow-[0_6px_18px_-8px_rgba(0,0,0,0.08)] md:shadow-[0_10px_24px_rgba(0,0,0,0.05)] border-slate-100 transition-all"
                  compact={true}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(LowestPriceSection);
