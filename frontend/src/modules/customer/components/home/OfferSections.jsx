import React from "react";
import { motion } from "framer-motion";

import Lottie from "lottie-react";
import ProductCard from "../shared/ProductCard";
import {
  getBackgroundColorByValue,
  getBackgroundGradientByValue,
} from "@/shared/constants/offerSectionOptions";
import { applyCloudinaryTransform, buildCloudinarySrcSet, getCloudinaryLQIP } from "@/core/utils/imageUtils";

const OfferSections = ({ sections, noServiceData }) => {
  if (!sections || sections.length === 0) return null;

  return (
    <div className="w-full max-w-7xl mx-auto px-0 md:px-8 lg:px-[50px] pt-2 pb-4 md:pb-6 space-y-4 md:space-y-6">
      {[...sections]
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map((section) => {
          const bgColor = getBackgroundColorByValue(section.backgroundColor);
          const sectionProducts = (section.productIds || [])
            .filter((p) => typeof p === "object" && p !== null)
            .map((p) => ({
              id: p._id,
              _id: p._id,
              name: p.name,
              image: p.mainImage || p.image || "",
              price: p.salePrice ?? p.price,
              originalPrice: p.price ?? p.salePrice,
              weight: p.weight,
              deliveryTime: p.deliveryTime,
            }));

          return (
            <motion.div
              key={section._id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4 }}
              className="rounded-none md:rounded-3xl overflow-hidden shadow-[0_12px_28px_rgba(15,23,42,0.10)] bg-white border-y border-slate-100 md:border">
              <div
                className="relative flex items-center justify-between gap-3 px-4 sm:px-5 md:px-8 py-4 sm:py-5 md:py-6 text-black"
                style={{
                  backgroundColor: bgColor,
                  backgroundImage: getBackgroundGradientByValue(section.backgroundColor),
                }}>
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                  <div className="absolute -top-10 -left-10 w-40 h-40 md:w-56 md:h-56 bg-white/20 rounded-full blur-3xl" />
                  <div className="absolute -bottom-10 right-0 w-44 h-44 bg-white/10 rounded-full blur-3xl" />
                </div>
                <div className="flex-1 min-w-0 pr-2 relative z-10">
                  <p className="text-[10px] md:text-[11px] font-bold uppercase tracking-wider text-black/60 mb-1">
                    Trending right now
                  </p>
                  <h3 className="text-lg sm:text-xl md:text-2xl font-bold tracking-tight leading-tight drop-shadow-sm">
                    {section.title}
                  </h3>
                  {((section.categoryIds || [])
                    .map((c) => (typeof c === "object" && c?.name ? c.name : null))
                    .filter(Boolean)
                    .join(", ") || section.categoryId?.name) && (
                    <p className="text-[11px] md:text-xs font-semibold text-black/75 mt-1 line-clamp-1">
                      {(section.categoryIds || [])
                        .map((c) => (typeof c === "object" && c?.name ? c.name : null))
                        .filter(Boolean)
                        .join(", ") || section.categoryId?.name}
                    </p>
                  )}
                </div>
                <div className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 rounded-2xl flex-shrink-0 shadow-[0_12px_24px_rgba(0,0,0,0.2)] border border-black/10 overflow-hidden relative bg-white/40 z-10 transition-transform hover:-translate-y-1 hover:rotate-[-3deg] hover:scale-105">
                  {sectionProducts[0]?.image ? (
                    <>
                      <div
                        className="absolute inset-0 w-full h-full bg-no-repeat bg-center bg-cover scale-110"
                        style={{ backgroundImage: `url(${getCloudinaryLQIP(sectionProducts[0].image)})` }}
                      >
                        <img
                          src={applyCloudinaryTransform(sectionProducts[0].image, "f_auto,q_auto,w_200")}
                          srcSet={buildCloudinarySrcSet(sectionProducts[0].image, [{ w: 120 }, { w: 200 }])}
                          sizes="(max-width: 640px) 64px, 96px"
                          alt={section.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="absolute inset-0 bg-gradient-to-tr from-black/40 via-black/10 to-transparent" />
                    </>
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-amber-400 via-amber-500 to-orange-500" />
                  )}
                </div>
              </div>
              <div className="px-4 py-4 md:px-6 md:py-5">
                <div className="flex overflow-x-auto gap-3 md:gap-4 pb-1 -mx-4 px-4 md:mx-0 md:px-0 no-scrollbar snap-x snap-mandatory">
                  {sectionProducts.length === 0 ? (
                    <div className="w-full py-10 flex flex-col items-center justify-center text-center">
                      <div className="w-28 h-28 mb-3">
                        {noServiceData ? (
                          <Lottie animationData={noServiceData} loop={true} />
                        ) : (
                          <div className="w-28 h-28" />
                        )}
                      </div>
                      <p className="text-sm md:text-base text-slate-400 font-bold">
                        Looking for the best items in this category...
                      </p>
                    </div>
                  ) : (
                    sectionProducts.map((product) => (
                      <div key={product.id} className="w-[152px] sm:w-[172px] md:w-[192px] lg:w-[206px] flex-shrink-0 snap-start">
                        <ProductCard
                          product={product}
                          className="bg-white border border-slate-100 shadow-[0_8px_20px_rgba(15,23,42,0.06)]"
                          compact
                        />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
    </div>
  );
};

export default React.memo(OfferSections);
