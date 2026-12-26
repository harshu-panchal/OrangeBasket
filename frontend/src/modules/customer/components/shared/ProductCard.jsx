import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Heart, Plus, Minus, Check, Store, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWishlist } from "../../context/WishlistContext";
import { useToast } from "@shared/components/ui/Toast";
import { applyCloudinaryTransform, buildCloudinarySrcSet, getCloudinaryLQIP } from "@/core/utils/imageUtils";
import { motion, AnimatePresence } from "framer-motion";
import { useProductDetail } from "../../context/ProductDetailContext";
import ParticleBurst from "./ParticleBurst";
import { useSettings } from "@core/context/SettingsContext";
import AddToCartButton from "./AddToCartButton";

/**
 * @param {{ product: any, badge?: any, className?: string, compact?: boolean, neutralBg?: boolean, layout?: string, priority?: boolean, onClick?: (e: any) => void }} props
 */
const ProductCard = ({ product, badge, className, compact = false, neutralBg = false, layout = "grid", priority = false, onClick }) => {
    const { toggleWishlist: toggleWishlistGlobal, isInWishlist } =
      useWishlist();
    const { showToast } = useToast();
    const { settings } = useSettings();
    const isClosed = settings?.storeStatus?.isClosed === true;

    const navigate = useNavigate();
    const { openProduct } = useProductDetail();
    const [showHeartPopup, setShowHeartPopup] = React.useState(false);
    const [imgFailed, setImgFailed] = React.useState(false);

    const imageRef = React.useRef(null);
    const productImageUrl = product.mainImage || (product.variants?.[0]?.images?.[0]) || product.image || "";

    React.useEffect(() => {
      setImgFailed(false);
    }, [productImageUrl]);

    const defaultVariant = React.useMemo(() => {
      const variants = Array.isArray(product?.variants) ? product.variants : [];
      if (variants.length === 0) return null;

      const hasSalePrice = product?.salePrice && product.salePrice < product.price;
      const displayed = Number(hasSalePrice ? product.salePrice : (product?.price || 0));
      const displayedOriginal = Number(hasSalePrice ? product.price : (product?.originalPrice || 0));

      const matchesDisplayedPrice = (variant) => {
        const mrp = Number(variant?.price || 0);
        const sale = Number(variant?.salePrice || 0);
        const effective = sale > 0 && sale < mrp ? sale : mrp;

        if (Number.isFinite(displayedOriginal) && displayedOriginal > displayed) {
          if (effective === displayed && (mrp === displayedOriginal || displayedOriginal === 0)) {
            return true;
          }
        }

        return effective === displayed || mrp === displayed;
      };

      const picked = variants.find(matchesDisplayedPrice) || variants[0];
      const key = String(picked?.sku || picked?.name || "").trim();
      return {
        key,
        name: String(picked?.name || "").trim(),
      };
    }, [product]);

    const productId = product.id || product._id;
    const variantKey = String(defaultVariant?.key || "").trim();
    
    const isWishlisted = isInWishlist(product.id || product._id);

    const handleProductClick = React.useCallback(
      (e) => {
        if (onClick) {
          onClick(e);
          return;
        }
        if (openProduct) {
          e.preventDefault();
          openProduct(product);
        }
      },
      [onClick, openProduct, product],
    );

    const toggleWishlist = React.useCallback(
      (e) => {
        e.preventDefault();
        e.stopPropagation();

        if (!isWishlisted) {
          setShowHeartPopup(true);
          setTimeout(() => setShowHeartPopup(false), 1000);
        }

        toggleWishlistGlobal(product);
        showToast(
          isWishlisted
            ? `${product.name} removed from wishlist`
            : `${product.name} added to wishlist`,
          isWishlisted ? "info" : "success",
        );
      },
      [isWishlisted, toggleWishlistGlobal, product, showToast],
    );

    const discountText = React.useMemo(() => {
      if (badge) return badge;
      if (product.discount) return product.discount;
      if (product.salePrice && product.salePrice < product.price) {
        return `-${Math.round(((product.price - product.salePrice) / product.price) * 100)}%`;
      }
      if (product.originalPrice > product.price) {
        return `-${Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)}%`;
      }
      return null;
    }, [badge, product]);

    return (
      <div
        className={cn(
          "group relative flex flex-col justify-between bg-white rounded-2xl border border-slate-100 shadow-2xs hover:shadow-md transition-all duration-300 cursor-pointer min-w-0",
          compact ? "p-2 sm:p-2.5" : "p-2.5 sm:p-3",
          layout === "list" ? "flex-row items-center gap-3 py-3" : "h-full",
          className
        )}
        onClick={handleProductClick}
      >
        {/* Wishlist Heart Button (Now at card level to allow overflow) */}
        <button
          onClick={toggleWishlist}
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className={cn(
            "absolute z-20 rounded-full bg-white/95 backdrop-blur-md shadow-xs border border-slate-100/80 flex items-center justify-center hover:bg-white hover:scale-105 active:scale-90 transition-all",
            compact ? "top-2 right-2 w-6.5 h-6.5 sm:w-7 sm:h-7" : "top-2.5 right-2.5 sm:top-3 sm:right-3 w-7 h-7 sm:w-8 sm:h-8"
          )}
          title="Wishlist"
        >
          <ParticleBurst isActive={showHeartPopup} />
          <motion.div
            whileTap={{ scale: 0.8 }}
            animate={isWishlisted ? { scale: [1, 1.35, 1] } : {}}
            transition={{ type: "spring", stiffness: 400, damping: 10 }}
            className="relative z-10"
          >
            <Heart
              size={compact ? 13 : 15}
              className={cn(
                isWishlisted ? "text-red-500 fill-current" : "text-slate-400"
              )}
            />
          </motion.div>
        </button>

        <AnimatePresence>
          {showHeartPopup && (
            <motion.div
              initial={{ scale: 0.5, opacity: 1, y: 0 }}
              animate={{ scale: 2.5, opacity: 0, y: -65 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: "easeOut" }}
              className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-50 pointer-events-none text-red-500"
            >
              <Heart size={20} fill="currentColor" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top Image Section */}
        <div 
          className={cn(
            "relative w-full overflow-hidden flex items-center justify-center rounded-xl",
            neutralBg ? "bg-slate-50/70" : "bg-slate-50/40",
            layout === "list" ? "w-[88px] h-[88px] shrink-0 p-1.5" : compact ? "aspect-square p-2 sm:p-2.5" : "aspect-square p-2.5 sm:p-3.5"
          )}
        >
          {/* Discount Badge (Top-Left Orange Speech Bubble) */}
          {discountText && (
            <div className="absolute top-0 left-0 z-10 bg-[#FF8200] text-white font-black text-[9px] sm:text-[9.5px] px-2 py-1 rounded-[10px_0px_10px_0px] shadow-3xs tracking-tight leading-none select-none">
              {discountText}
            </div>
          )}

          {/* Product Image */}
          {!imgFailed && productImageUrl ? (
            <img
              ref={imageRef}
              src={applyCloudinaryTransform(productImageUrl, "f_auto,q_auto,w_400")}
              srcSet={buildCloudinarySrcSet(productImageUrl, [{ w: 150 }, { w: 250 }, { w: 400 }])}
              sizes="(max-width: 640px) 160px, (max-width: 1024px) 220px, 280px"
              alt={product.name}
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "auto"}
              onError={() => setImgFailed(true)}
              className={cn(
                "w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-500",
                isClosed ? "blur-xs opacity-75 grayscale" : ""
              )}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-300 text-xs font-bold">
              <Store size={compact ? 22 : 28} className="opacity-40" />
            </div>
          )}
        </div>

        {/* Content Box */}
        <div className={cn("flex flex-col flex-1 min-w-0", layout === "list" ? "mt-0" : "mt-2")}>
          {/* Title & Weight */}
          <div>
            <h4
              className={cn(
                "font-bold text-slate-800 leading-snug line-clamp-2 group-hover:text-slate-900 transition-colors",
                compact ? "text-xs min-h-[32px]" : "text-xs sm:text-sm min-h-[32px] sm:min-h-[38px]"
              )}
            >
              {product.name}
            </h4>
            <div className="flex items-center flex-wrap gap-1 mt-0.5">
              <p className="text-[10.5px] sm:text-[11px] font-semibold text-slate-400 truncate max-w-full">
                {defaultVariant?.name || product.weight || "1 unit"}
              </p>
              {Array.isArray(product?.variants) && product.variants.length > 1 && (
                <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full font-bold whitespace-nowrap">
                  +{product.variants.length - 1} {product.variants.length - 1 === 1 ? 'var' : 'vars'}
                </span>
              )}
            </div>
            {/* Seller / Warehouse Name */}
            {(product.sellerId?.shopName || product.warehouseId?.name) && (
              <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-500 font-medium min-w-0">
                {product.sellerId?.shopName ? (
                  <><Store size={10} className="shrink-0" /> <span className="truncate">{product.sellerId.shopName}</span></>
                ) : (
                  <><Building2 size={10} className="shrink-0" /> <span className="truncate">{product.warehouseId?.name}</span></>
                )}
              </div>
            )}
          </div>

          {/* Bottom Price Row & Plus/Quantity Selector */}
          <div className="flex items-end justify-between gap-1.5 mt-auto pt-2">
            <div className="flex flex-col text-left justify-center min-w-0">
              <span className={cn("font-black text-slate-900 tracking-tight leading-none tabular-nums", compact ? "text-[13px] sm:text-sm" : "text-[13px] sm:text-[15px]")}>
                ₹{product.salePrice && product.salePrice < product.price ? product.salePrice : product.price}
              </span>
              {(product.salePrice && product.salePrice < product.price) ? (
                <span className="text-[10px] text-slate-400 line-through font-semibold mt-0.5 leading-none tabular-nums">
                  ₹{product.price}
                </span>
              ) : product.originalPrice > product.price ? (
                <span className="text-[10px] text-slate-400 line-through font-semibold mt-0.5 leading-none tabular-nums">
                  ₹{product.originalPrice}
                </span>
              ) : null}
            </div>

            {/* ADD / Quantity Selector Button */}
            <div className="shrink-0">
              <AddToCartButton 
                product={product} 
                defaultVariant={defaultVariant} 
                variantKey={variantKey} 
                isClosed={isClosed} 
                imageRef={imageRef}
                compact={compact}
              />
            </div>
          </div>
        </div>
      </div>
    );
  };

export default React.memo(ProductCard);
