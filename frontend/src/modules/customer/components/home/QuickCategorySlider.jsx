import React, { useRef } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { QUICK_CATEGORY_PALETTES } from "../../constants/homeConstants";
import { applyCloudinaryTransform, buildCloudinarySrcSet, getCloudinaryLQIP } from "@/core/utils/imageUtils";
// @ts-ignore
import QuickCategoriesBg from "@/assets/Catagorysection_bg.png";

const QuickCategorySlider = ({ categories, onCategoryClick }) => {
  const scrollRef = useRef(null);

  const scroll = (direction) => {
    if (scrollRef.current) {
      const scrollAmount = direction === "left" ? -300 : 300;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  if (!categories || categories.length === 0) return null;

  return (
    <div className="w-full overflow-hidden relative group z-20 bg-transparent">
      <div className="max-w-7xl mx-auto relative md:px-8 lg:px-[50px]">
        {/* Left Scroll Button */}
        <div className="absolute left-2 lg:left-6 top-[40%] -translate-y-1/2 z-20 hidden md:flex">
          <button
            type="button"
            aria-label="Scroll categories left"
            onClick={() => scroll("left")}
            className="h-9 w-9 bg-white/95 backdrop-blur-md shadow-lg rounded-full flex items-center justify-center border border-slate-100 cursor-pointer hover:bg-white text-primary transition-all active:scale-90">
            <ChevronLeft size={20} strokeWidth={3} />
          </button>
        </div>

        <div
          ref={scrollRef}
          className="relative z-10 flex items-start gap-3 sm:gap-4 md:gap-5 overflow-x-auto no-scrollbar px-4 md:px-0 pb-2 pt-2 snap-x scroll-smooth">
          {categories.map((cat, index) => {
            return (
              <div
                key={cat.id}
                onClick={() => onCategoryClick(cat.id)}
                className="flex flex-col items-center gap-2 w-[78px] sm:w-[90px] md:w-[104px] lg:w-[112px] shrink-0 cursor-pointer group/item snap-start transition-all active:scale-95 text-center">
                {/* White Card Box Container */}
                <div
                  className="w-[74px] h-[74px] sm:w-[86px] sm:h-[86px] md:w-[98px] md:h-[98px] lg:w-[106px] lg:h-[106px] bg-slate-50/70 border border-slate-100 rounded-2xl overflow-hidden flex items-center justify-center p-1.5 shadow-2xs transition-all duration-300 group-hover/item:-translate-y-1 group-hover/item:shadow-sm group-hover/item:bg-white"
                >
                  <img
                    src={applyCloudinaryTransform(cat.image, "f_auto,q_auto,w_220,dpr_auto")}
                    srcSet={buildCloudinarySrcSet(cat.image, [{ w: 120 }, { w: 220 }])}
                    sizes="(max-width: 768px) 90px, 110px"
                    alt={cat.name}
                    loading={index < 6 ? "eager" : "lazy"}
                    fetchPriority={index < 6 ? "high" : "auto"}
                    className="w-full h-full object-contain group-hover/item:scale-105 transition-transform duration-300 mix-blend-multiply"
                  />
                </div>
                {/* Label text */}
                <span className="block text-[11px] sm:text-xs md:text-[13px] font-bold text-slate-700 leading-tight group-hover/item:text-[#FF8200] transition-colors line-clamp-2 w-full">
                  {cat.name}
                </span>
              </div>
            );
          })}
        </div>

        {/* Right Scroll Button */}
        <div className="absolute right-2 lg:right-6 top-[40%] -translate-y-1/2 z-20 hidden md:flex">
          <button
            type="button"
            aria-label="Scroll categories right"
            onClick={() => scroll("right")}
            className="h-9 w-9 bg-white/95 backdrop-blur-md shadow-lg rounded-full flex items-center justify-center border border-slate-100 cursor-pointer hover:bg-white text-primary transition-all active:scale-90">
            <ChevronRight size={20} strokeWidth={3} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default React.memo(QuickCategorySlider);
