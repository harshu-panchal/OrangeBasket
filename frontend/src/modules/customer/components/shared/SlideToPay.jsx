import React, { useState, useEffect, useRef } from 'react';
import { motion, useAnimation, useMotionValue, useTransform } from 'framer-motion';
import { ChevronRight, Check, ChevronsRight } from 'lucide-react';

const SlideToPay = ({
    onSuccess,
    amount,
    isLoading = false,
    disabled = false,
    text = "Slide to Pay"
}) => {
    const [isCompleted, setIsCompleted] = useState(false);
    const controls = useAnimation();
    const x = useMotionValue(0);
    const containerRef = useRef(null);
    const knobRef = useRef(null);
    const [containerWidth, setContainerWidth] = useState(0);
    const [sliderWidth, setSliderWidth] = useState(56);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const measure = () => {
            setContainerWidth(el.offsetWidth);
            if (knobRef.current) setSliderWidth(knobRef.current.offsetWidth);
        };
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // Maximum drag distance
    const maxDrag = Math.max(0, containerWidth - sliderWidth - 8); // 8px padding

    // Transform x to background opacity or color if needed
    const textOpacity = useTransform(x, [0, maxDrag * 0.5 || 1], [1, 0]);
    const shimmerOpacity = useTransform(x, [0, maxDrag * 0.3 || 1], [1, 0]);

    // Rotation transform based on drag position
    const rotate = useTransform(x, [0, maxDrag || 1], [0, 360]);
    // Opacity for the arrows to fade out as it completes
    const arrowsOpacity = useTransform(x, [0, maxDrag * 0.8 || 1], [1, 0]);
    // Opacity for the checkmark to fade in
    const checkOpacity = useTransform(x, [maxDrag * 0.5 || 0.5, maxDrag || 1], [0, 1]);

    // Background fill progress
    const fillWidth = useTransform(x, [0, maxDrag || 1], [0, containerWidth]);

    const handleDragEnd = async () => {
        if (maxDrag <= 0 || disabled) {
            controls.start({ x: 0 });
            return;
        }
        const currentX = x.get();
        if (currentX >= maxDrag * 0.9) {
            setIsCompleted(true);
            controls.start({ x: maxDrag });
            if (onSuccess) {
                try {
                    await onSuccess();
                } finally {
                    setIsCompleted(false);
                    controls.start({ x: 0 });
                }
            } else {
                setIsCompleted(false);
                controls.start({ x: 0 });
            }
        } else {
            controls.start({ x: 0 });
        }
    };

    return (
        <div
            ref={containerRef}
            className="relative h-14 sm:h-16 w-full rounded-full overflow-hidden select-none touch-none bg-linear-to-r from-primary via-primary to-primary shadow-[0_14px_32px_rgba(4,120,87,0.28)] border border-white/10"
        >
            {/* Progress Fill */}
            <motion.div
                className="absolute inset-y-0 left-0 bg-white/15"
                style={{ width: fillWidth }}
            />

            {/* Shimmer Effect Background (continuous sweep) */}
            <motion.div
                className="absolute inset-0 overflow-hidden pointer-events-none"
                style={{ opacity: shimmerOpacity }}
            >
                <motion.div
                    className="absolute inset-y-0 -inset-x-1 bg-linear-to-r from-transparent via-white/35 to-transparent skew-x-[-20deg]"
                    initial={{ x: "-100%" }}
                    animate={{ x: "100%" }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
                />
            </motion.div>

            {/* Text Label */}
            <motion.div
                className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none pl-12 pr-8"
                style={{ opacity: textOpacity }}
            >
                <span className="text-white font-black text-xs sm:text-sm tracking-[0.16em] sm:tracking-[0.22em] uppercase flex items-center gap-1.5 sm:gap-2 truncate">
                    {text} <span className="text-white/40">|</span> <span className="text-brand-50 font-extrabold tabular-nums">₹{amount}</span>
                </span>

                <div className="absolute right-3.5 animate-pulse text-white/70">
                    <ChevronsRight size={18} />
                </div>
            </motion.div>

            {/* Success State Text */}
            {isCompleted && (
                <motion.div
                    className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none"
                >
                    <span className="text-white font-black text-base sm:text-lg tracking-wide uppercase flex items-center gap-2">
                        Processing <span className="animate-pulse">...</span>
                    </span>
                </motion.div>
            )}

            {/* Draggable Circle */}
            <motion.div
                ref={knobRef}
                className="absolute left-1 top-1 bottom-1 w-12 h-12 sm:w-14 sm:h-14 bg-white rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing z-20 shadow-[0_6px_18px_rgba(15,118,110,0.35)] border border-brand-100"
                drag={!isCompleted && !isLoading && !disabled ? "x" : false}
                dragConstraints={{ left: 0, right: maxDrag }}
                dragElastic={0.05}
                dragMomentum={false}
                onDragEnd={handleDragEnd}
                animate={controls}
                style={{ x }}
                whileTap={{ scale: 0.95 }}
                whileHover={{ scale: 1.05 }}
            >
                {isLoading || isCompleted ? (
                    <motion.div
                        className="h-5 w-5 sm:h-6 sm:w-6 border-2 border-primary border-t-transparent rounded-full animate-spin"
                    />
                ) : (
                    <motion.div
                        className="relative w-full h-full flex items-center justify-center"
                        style={{ rotate }}
                    >
                        <motion.div className="text-primary" style={{ opacity: arrowsOpacity }}>
                            <ChevronRight size={24} strokeWidth={3} />
                        </motion.div>
                        <motion.div
                            className="absolute inset-0 flex items-center justify-center text-primary"
                            style={{ opacity: checkOpacity }}
                        >
                            <Check size={22} strokeWidth={3} />
                        </motion.div>
                    </motion.div>
                )}
            </motion.div>
        </div>
    );
};

export default SlideToPay;


