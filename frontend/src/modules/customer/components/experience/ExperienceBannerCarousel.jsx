import React from "react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import {
  applyCloudinaryTransform,
  buildCloudinarySrcSet,
  isCloudinaryUrl,
  getOptimizedVideoUrl,
} from "@/core/utils/imageUtils";

import { useNavigate } from "react-router-dom";
import { isMobileOrWebView } from "@/core/utils/deviceUtils";

const BANNER_CHUNK_SIZE = 20;

// Split so the hooks below never run for an empty list; `items` can go from
// empty to populated once data loads, which would change the hook count.
const ExperienceBannerCarousel = (props) => {
  if (!props.items?.length) return null;
  return <ExperienceBannerCarouselContent {...props} />;
};

const ExperienceBannerCarouselContent = ({ section, items }) => {
  const navigate = useNavigate();
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [visibleCount, setVisibleCount] = React.useState(() =>
    Math.min(items.length, BANNER_CHUNK_SIZE)
  );
  const visibleItems = items.slice(0, visibleCount);
  const totalItems = visibleItems.length;
  const containerRef = React.useRef(null);
  const hasMore = visibleCount < items.length;

  const loadMore = React.useCallback(() => {
    setVisibleCount((prev) => Math.min(items.length, prev + BANNER_CHUNK_SIZE));
  }, [items.length]);

  React.useEffect(() => {
    setVisibleCount(Math.min(items.length, BANNER_CHUNK_SIZE));
    setActiveIndex(0);
  }, [items.length]);

  // Auto-play logic
  React.useEffect(() => {
    if (totalItems <= 1) return;

    const currentSlide = visibleItems[activeIndex];
    if (currentSlide?.isVideo) return;

    const intervalId = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalItems);
    }, 4500);

    return () => clearInterval(intervalId);
  }, [totalItems, activeIndex, visibleItems]);

  React.useEffect(() => {
    if (!hasMore) return;
    if (activeIndex >= totalItems - 2) {
      loadMore();
    }
  }, [activeIndex, totalItems, hasMore, loadMore]);

  const handleDragEnd = (_, info) => {
    const threshold = 50;
    if (info.offset.x < -threshold) {
      setActiveIndex((prev) => (prev + 1) % totalItems);
    } else if (info.offset.x > threshold) {
      setActiveIndex((prev) => (prev - 1 + totalItems) % totalItems);
    }
  };

  const getBannerOptimizedSrc = React.useCallback((url) => {
    if (!url) return url;
    if (!isCloudinaryUrl(url)) return url;
    return applyCloudinaryTransform(url, "f_auto,q_auto,c_scale,w_1248");
  }, []);

  const handleBannerClick = (banner) => {
    if (!banner.linkType || banner.linkType === 'none') return;

    if (banner.linkType === 'url' && banner.linkValue) {
      window.open(banner.linkValue, '_blank');
    } else if (banner.linkType === 'category' && banner.linkValue) {
      navigate(`/category/${banner.linkValue}`);
    } else if (banner.linkType === 'subcategory' && banner.linkValue) {
      let route = banner.linkValue.trim();
      if (route.startsWith('http://') || route.startsWith('https://')) {
        try {
          const urlObj = new URL(route);
          route = urlObj.pathname + urlObj.search;
        } catch (e) {}
      }
      if (route.startsWith('/') || route.startsWith('?')) {
        navigate(route);
      } else {
        navigate(`/subcategory/${route}`);
      }
    } else if (banner.linkType === 'product' && banner.linkValue) {
      let route = banner.linkValue.trim();
      if (route.startsWith('http://') || route.startsWith('https://')) {
        try {
          const urlObj = new URL(route);
          route = urlObj.pathname + urlObj.search;
        } catch (e) {}
      }
      if (route.startsWith('/') || route.startsWith('?')) {
        navigate(route);
      } else {
        navigate(`?product=${route}`);
      }
    } else if (banner.linkType === 'header' && banner.linkValue) {
      navigate(`/?header=${banner.linkValue}`);
    }
  };

  return (
    <div className="relative w-full overflow-hidden touch-pan-y group">
      <motion.div
        ref={containerRef}
        drag={totalItems > 1 ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.2}
        onDragEnd={handleDragEnd}
        animate={{ x: `-${(activeIndex / totalItems) * 100}%` }}
        transition={isMobileOrWebView() ? { type: "tween", ease: "easeInOut", duration: 0.3 } : { type: "spring", stiffness: 300, damping: 30 }}
        className="flex"
        style={{ width: `${totalItems * 100}%` }}
      >
        {visibleItems.map((banner, idx) => (
          <div
            key={idx}
            onClick={() => handleBannerClick(banner)}
            className={cn(
              "relative shrink-0 overflow-hidden bg-slate-100 flex items-center justify-center aspect-[2/1] sm:aspect-[21/9] lg:aspect-[12/4] max-h-[420px] cursor-pointer"
            )}
            style={{ width: `${100 / totalItems}%` }}
          >
            {banner.isVideo ? (
              <video
                ref={(el) => {
                  if (el) {
                    if (activeIndex === idx) el.play().catch(() => {});
                    else el.pause();
                  }
                }}
                src={getOptimizedVideoUrl(banner.videoUrl)}
                preload="metadata"
                muted
                playsInline
                className="w-full h-full object-cover object-center pointer-events-none"
                onEnded={() => {
                  setActiveIndex((prev) => (prev + 1) % totalItems);
                }}
              />
            ) : (
              <img
                src={getBannerOptimizedSrc(banner.imageUrl)}
                srcSet={
                  isCloudinaryUrl(banner.imageUrl)
                    ? buildCloudinarySrcSet(
                        banner.imageUrl,
                        [{ w: 480 }, { w: 824 }, { w: 1248 }],
                        "f_auto,q_auto,c_scale"
                      )
                    : undefined
                }
                sizes="(max-width: 768px) 100vw, (max-width: 1280px) 92vw, 1200px"
                alt={banner.title || section?.title || "Banner"}
                className="w-full h-full object-cover object-center pointer-events-none"
                loading={idx === 0 ? "eager" : "lazy"}
                fetchPriority={idx === 0 ? "high" : "low"}
                decoding="async"
              />
            )}

            {/* Title & Subtitle Overlay */}
            {(banner.title || banner.subtitle) && (
              <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/70 via-black/20 to-transparent p-4 sm:p-6 md:p-8 pointer-events-none">
                {banner.title && <h3 className="text-white font-black text-base sm:text-xl md:text-3xl drop-shadow-md leading-tight">{banner.title}</h3>}
                {banner.subtitle && <p className="text-white/90 font-medium text-xs sm:text-sm md:text-base mt-1 drop-shadow-md line-clamp-2">{banner.subtitle}</p>}
              </div>
            )}
          </div>
        ))}
      </motion.div>
    </div>
  );
};

export default ExperienceBannerCarousel;
