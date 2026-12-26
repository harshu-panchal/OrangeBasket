import React, { useEffect, useState } from "react";
import { Tag, Sparkles, Clock, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { customerApi } from "../services/customerApi";

const OffersPage = () => {
  const [legacyOffers, setLegacyOffers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        const offersRes = await customerApi.getOffers().catch(() => ({ data: {} }));
        const offersList =
          offersRes.data?.results ||
          offersRes.data?.result ||
          offersRes.data ||
          [];
        setLegacyOffers(Array.isArray(offersList) ? offersList : []);
      } catch (e) {
        console.error("Failed to load offers", e);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const styleToBg = {
    blue: "bg-black ",
    green: "bg-primary",
    orange: "bg-orange-500",
  };
  const iconFor = (icon) => {
    if (icon === "clock") return <Clock className="text-white" size={32} />;
    if (icon === "tag") return <Tag className="text-white" size={32} />;
    return <Sparkles className="text-white" size={32} />;
  };

  const handleOfferClick = async (offer) => {
    const code = String(offer?.code || "").trim();
    if (!code) {
      toast.info("This offer is auto-applied at checkout.");
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Coupon "${code}" copied! Apply it at checkout.`);
    } catch {
      toast.info(`Use coupon code "${code}" at checkout.`);
    }
  };

  const sortedLegacyOffers = [...legacyOffers]
    .filter((o) => o.status === "active")
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  return (
    <div className="relative z-10 pt-4 pb-16 md:py-8 w-full max-w-7xl mx-auto px-4 md:px-8 lg:px-[50px]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-6 md:mb-8 text-left"
      >
        <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black tracking-tight text-primary mb-2">
          Best Offers for You
        </h1>
        <p className="text-gray-500 text-sm sm:text-base md:text-lg font-medium">
          Grab these exclusive deals before they expire!
        </p>
      </motion.div>

      {isLoading && (
        <div className="mt-12 text-center text-slate-400 text-sm font-bold">
          Loading offers...
        </div>
      )}

      {/* Legacy offer cards (promo codes / first-order type) */}
      {!isLoading && sortedLegacyOffers.length > 0 && (
        <div className="mt-6 md:mt-10">
          <h3 className="text-lg sm:text-xl font-black text-slate-800 mb-4">
            Coupon deals
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            {sortedLegacyOffers.map((offer) => (
              <div
                key={offer._id}
                onClick={() => handleOfferClick(offer)}
                className="relative overflow-hidden rounded-3xl group cursor-pointer shadow-lg hover:shadow-2xl transition-all duration-500 hover:-translate-y-1"
              >
                <div
                  className={`${styleToBg[offer.style] || styleToBg.blue
                    } p-5 sm:p-7 h-full flex flex-col justify-between text-white relative z-10`}
                >
                  <div>
                    <div className="bg-white/20 p-3 rounded-2xl w-fit mb-5 backdrop-blur-md">
                      {iconFor(offer.icon)}
                    </div>
                    <h2 className="text-xl sm:text-2xl lg:text-3xl font-black mb-2 leading-tight">
                      {offer.title}
                    </h2>
                    <p className="text-white/85 text-sm sm:text-base font-medium mb-6 leading-relaxed">
                      {offer.description}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mt-auto">
                    <div className="flex flex-col items-start gap-1.5 min-w-0">
                      <div className="bg-black/25 px-3.5 py-2 rounded-xl font-mono font-bold tracking-wider text-sm sm:text-base break-all">
                        {offer.code || "AUTO-APPLIED"}
                      </div>
                      {offer.appliesOnOrderNumber && (
                        <span className="text-xs font-bold text-white/80">
                          Applies on order #{offer.appliesOnOrderNumber}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOfferClick(offer);
                      }}
                      aria-label={`Apply ${offer.title}`}
                      className="h-11 w-11 shrink-0 bg-white rounded-full flex items-center justify-center text-primary transform transition-transform group-hover:rotate-[-45deg]"
                    >
                      <ArrowRight size={20} />
                    </button>
                  </div>
                </div>
                <div className="absolute top-[-10%] right-[-10%] w-40 h-40 bg-white/10 rounded-full blur-3xl group-hover:bg-white/20 transition-all duration-700" />
              </div>
            ))}
          </div>
        </div>
      )}

      {!isLoading &&
        sortedLegacyOffers.length === 0 && (
          <div className="mt-10 p-6 sm:p-10 bg-slate-50 rounded-3xl border border-slate-200 text-center">
            <h3 className="text-xl sm:text-2xl font-bold text-slate-800 mb-3">
              No active offers right now
            </h3>
            <p className="text-slate-500 text-sm sm:text-base mb-2 max-w-md mx-auto">
              Check back soon. Our team is curating fresh deals for you.
            </p>
          </div>
        )}
    </div>
  );
};

export default OffersPage;

