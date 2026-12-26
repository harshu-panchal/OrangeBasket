import React from "react";
import { Plus, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCart } from "../../context/CartContext";
import { useCartAnimation } from "../../context/CartAnimationContext";
import { useVariantSelection } from "../../context/VariantSelectionContext";

const AddToCartButton = ({ product, defaultVariant, variantKey, isClosed, imageRef, compact = false }) => {
  const { cart, addToCart, updateQuantity, removeFromCart } = useCart();
  const { animateAddToCart } = useCartAnimation();
  const { openVariantSelection } = useVariantSelection();

  const productId = product.id || product._id;
  const cartKey = `${productId}::${variantKey || ""}`;

  const cartItem = React.useMemo(
    () =>
      cart.find(
        (item) =>
          `${item.id || item._id}::${String(item.variantSku || "").trim()}` ===
          cartKey,
      ),
    [cart, cartKey],
  );
  
  const quantity = cartItem ? cartItem.quantity : 0;

  const handleAddToCart = React.useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      
      if (isClosed) return;
      
      if (Array.isArray(product?.variants) && product.variants.length > 1) {
          if (openVariantSelection) {
              openVariantSelection(product);
          }
          return;
      }

      if (imageRef?.current) {
        animateAddToCart(
          imageRef.current.getBoundingClientRect(),
          product.mainImage || product.image,
        );
      }
      addToCart({
        ...product,
        variantSku: variantKey,
        variantName: defaultVariant?.name || "",
      });
    },
    [animateAddToCart, product, addToCart, variantKey, defaultVariant?.name, openVariantSelection, isClosed, imageRef],
  );

  const handleIncrement = React.useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      updateQuantity(productId, 1, variantKey);
    },
    [updateQuantity, productId, variantKey],
  );

  const handleDecrement = React.useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (quantity <= 1) {
        removeFromCart(productId, variantKey);
      } else {
        updateQuantity(productId, -1, variantKey);
      }
    },
    [updateQuantity, removeFromCart, productId, variantKey, quantity],
  );

  if (isClosed) {
    return (
      <button
        disabled
        className={cn(
          "rounded-full border border-slate-300 bg-slate-100 text-slate-400 flex items-center justify-center font-bold uppercase cursor-not-allowed",
          compact ? "h-7 min-w-[58px] px-2 text-[10px]" : "h-8 sm:h-9 min-w-[70px] sm:min-w-[76px] px-2.5 text-[10px] sm:text-[11px]"
        )}
      >
        CLOSED
      </button>
    );
  }

  if (quantity > 0) {
    return (
      <div 
        className={cn(
          "flex items-center justify-between rounded-full bg-[#FF8200] text-white shadow-[0_4px_12px_rgba(255,130,0,0.3)]",
          compact ? "h-7 min-w-[68px] px-0.5 sm:h-8 sm:min-w-[76px] sm:px-1" : "h-8 sm:h-9 min-w-[74px] sm:min-w-[84px] px-0.5 sm:px-1"
        )}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
      >
        <button
          onClick={handleDecrement}
          aria-label="Decrease quantity"
          className={cn(
            "rounded-full bg-white/25 flex items-center justify-center active:bg-white/40 transition-colors",
            compact ? "w-6 h-6" : "w-6.5 h-6.5 sm:w-7 sm:h-7"
          )}
        >
          <Minus size={compact ? 13 : 14} strokeWidth={2.5} />
        </button>
        <span className={cn("font-bold tabular-nums", compact ? "text-[12px] px-1" : "text-[13px] px-1")}>
          {quantity}
        </span>
        <button 
          onClick={handleIncrement}
          aria-label="Increase quantity"
          className={cn(
            "rounded-full bg-white/25 flex items-center justify-center active:bg-white/40 transition-colors",
            compact ? "w-6 h-6" : "w-6.5 h-6.5 sm:w-7 sm:h-7"
          )}
        >
          <Plus size={compact ? 13 : 14} strokeWidth={2.5} />
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={handleAddToCart}
      className={cn(
        "rounded-full bg-[#FF8200] text-white flex items-center justify-between font-extrabold tracking-wide shadow-[0_4px_12px_rgba(255,130,0,0.3)] hover:bg-[#E67500] active:scale-95 transition-all whitespace-nowrap",
        compact
          ? "h-7 min-w-[60px] pl-2.5 pr-0.5 gap-1 text-[11px] sm:h-8 sm:min-w-[68px] sm:pl-3 sm:pr-1 sm:gap-1.5 sm:text-[12px]"
          : "h-8 min-w-[68px] pl-2.5 pr-0.5 gap-1.5 text-[12px] sm:h-9 sm:min-w-[76px] sm:pl-3 sm:pr-1 sm:gap-2 sm:text-[13px]"
      )}
      title="Add to Cart"
      aria-label={`Add ${product.name || "item"} to cart`}
    >
      ADD
      <span
        className={cn(
          "rounded-full bg-white/25 flex items-center justify-center shrink-0",
          compact ? "w-6 h-6" : "w-6.5 h-6.5 sm:w-7 sm:h-7"
        )}
      >
        <Plus size={compact ? 13 : 14} strokeWidth={3} />
      </span>
    </button>
  );
};

export default React.memo(AddToCartButton);
