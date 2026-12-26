import React, { useState, useMemo, useRef, useEffect } from "react";
import Card from "@shared/components/ui/Card";
import Badge from "@shared/components/ui/Badge";
import JsBarcode from "jsbarcode";
import {
  HiOutlinePlus,
  HiOutlineCube,
  HiOutlineMagnifyingGlass,
  HiOutlineFunnel,
  HiOutlineTrash,
  HiOutlinePencilSquare,
  HiOutlineEye,
  HiOutlinePhoto,
  HiOutlineArchiveBox,
  HiOutlineTag,
  HiOutlineCurrencyDollar,
  HiOutlineScale,
  HiOutlineArrowPath,
  HiOutlineXMark,
  HiOutlineChevronRight,
  HiOutlineCheckCircle,
  HiOutlineExclamationCircle,
  HiOutlineFolderOpen,
  HiOutlineSwatch,
  HiOutlineSquaresPlus,
  HiOutlineSparkles,
  HiOutlineQrCode,
  HiOutlineBuildingStorefront,
} from "react-icons/hi2";
import { HiOutlinePhotograph } from "react-icons/hi";
import { PRESET_HIGHLIGHT_ICONS } from "./AddProduct";
import Button from "@shared/components/ui/Button";
import Modal from "@shared/components/ui/Modal";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { warehouseApi } from "../services/warehouseApi";
import HighlightsToggle from "../components/products/HighlightsToggle";
import {
  useMarginData,
  BrandSelect,
  MarginPricingPanel,
  validateMarginPricing,
} from "../components/products/MarginPricing";
import { toast } from "sonner";
import Pagination from "@shared/components/ui/Pagination";

// Auto-generates a Code128-safe, human-scannable barcode value.
// Mirrors the backend fallback in productController.js so the preview
// shown before saving matches the value the server will persist.
const makeBarcode = () => {
  const timestampPart = Date.now().toString(36).toUpperCase();
  const randomPart = Math.floor(100 + Math.random() * 900).toString();
  return `PD${timestampPart}${randomPart}`;
};

const ProductManagement = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const qFromUrl = searchParams.get("q") || "";

  const [products, setProducts] = useState([]);
  const [dbCategories, setDbCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [summaryStats, setSummaryStats] = useState(null);

  const [searchTerm, setSearchTerm] = useState(qFromUrl);
  const [debouncedSearch, setDebouncedSearch] = useState(qFromUrl);

  React.useEffect(() => {
    if (qFromUrl !== searchTerm) setSearchTerm(qFromUrl);
  }, [qFromUrl]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const [filterCategory, setFilterCategory] = useState("all");
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterApproval, setFilterApproval] = useState("all"); // all | approved | pending | rejected
  const [sortBy, setSortBy] = useState("newest");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterDropdownRef = useRef(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [viewingVariants, setViewingVariants] = useState(null);
  const [isVariantsViewModalOpen, setIsVariantsViewModalOpen] = useState(false);
  const [variantImageFiles, setVariantImageFiles] = useState({});
  const [editingItem, setEditingItem] = useState(null);
  const [modalTab, setModalTab] = useState("general");
  const [racks, setRacks] = useState([]);
  const [isLoadingRacks, setIsLoadingRacks] = useState(true);
  const [newRackCode, setNewRackCode] = useState("");
  const [isCreatingRack, setIsCreatingRack] = useState(false);
  const barcodeSvgRef = useRef(null);

  const fetchCategories = async () => {
    try {
      const res = await warehouseApi.getCategoryTree();
      if (res.data.success) {
        setDbCategories(res.data.results || res.data.result || []);
      }
    } catch (error) {
      // fail silently
    }
  };

  React.useEffect(() => {
    fetchCategories();
  }, []);

  const categories = dbCategories;

  const fetchProducts = async (requestedPage = 1) => {
    setIsLoading(true);
    try {
      const params = {
        page: requestedPage,
        limit: pageSize,
        sort: sortBy,
      };
      
      if (debouncedSearch) params.search = debouncedSearch.trim();
      if (filterApproval !== "all") params.approvalStatus = filterApproval;
      if (filterCategory !== "all") params.category = filterCategory;
      if (priceMin) params.minPrice = priceMin;
      if (priceMax) params.maxPrice = priceMax;
      
      if (filterStatus === "Active") params.status = "active";
      if (filterStatus === "Out of Stock") params.stock = 0; // If backend supports it, otherwise it's just passed
      
      const res = await warehouseApi.getProducts(params);
      if (res.data.success) {
        // Backend returns handleResponse(..., { items, page, limit, total, totalPages })
        const payload = res.data.result || {};
        const rawProducts = Array.isArray(payload.items)
          ? payload.items
          : (res.data.results || []);
        const safe = Array.isArray(rawProducts) ? rawProducts : [];
        setProducts(safe);
        if (typeof payload.total === "number") {
          setTotal(payload.total);
        } else {
          setTotal(safe.length);
        }
        if (payload.summary && typeof payload.summary === "object") {
          setSummaryStats({
            total: Number(payload.summary.total) || 0,
            active: Number(payload.summary.active) || 0,
            lowStock: Number(payload.summary.lowStock) || 0,
            outOfStock: Number(payload.summary.outOfStock) || 0,
          });
        } else {
          setSummaryStats(null);
        }
        if (typeof payload.page === "number") {
          setPage(payload.page);
        } else {
          setPage(requestedPage);
        }
      }
    } catch (error) {
      toast.error("Failed to fetch products");
    } finally {
      setIsLoading(false);
    }
  };

  const loadRacks = async () => {
    try {
      setIsLoadingRacks(true);
      const res = await warehouseApi.getRacks();
      if (res.data.success) {
        setRacks(res.data.results || res.data.result || []);
      }
    } catch (error) {
      toast.error("Failed to load racks");
    } finally {
      setIsLoadingRacks(false);
    }
  };

  useEffect(() => {
    loadRacks();
  }, []);

  const handleCreateRack = async () => {
    if (!newRackCode.trim()) {
      toast.error("Enter a rack code, e.g. A1");
      return;
    }
    setIsCreatingRack(true);
    try {
      const res = await warehouseApi.createRack({ rackCode: newRackCode.trim() });
      if (res.data.success) {
        toast.success(`Rack "${res.data.result.rackCode}" created`);
        setNewRackCode("");
        await loadRacks();
        setFormData((prev) => ({ ...prev, rackId: res.data.result._id }));
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to create rack");
    } finally {
      setIsCreatingRack(false);
    }
  };

  const makeSku = (name, index = 1) => {
    const prefix = String(name || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 5) || "item";
    return `${prefix}-${String(index).padStart(3, "0")}`;
  };

  const isAutoSku = (sku, name, index = 1) =>
    String(sku || "").toLowerCase() === makeSku(name, index);

  const displaySku = (product) =>
    product.sku ||
    (Array.isArray(product.variants) && product.variants.length > 0 && product.variants[0]?.sku) ||
    makeSku(product.name, 1);

  const resolveLowStockThreshold = (product) => {
    const parsed = Number(product?.lowStockAlert);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 5;
  };

  const handleModalScrollWheel = (event) => {
    const container = event.currentTarget;
    if (container.scrollHeight <= container.clientHeight) return;
    container.scrollTop += event.deltaY;
    event.preventDefault();
    event.stopPropagation();
  };

  React.useEffect(() => {
    if (!isProductModalOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isProductModalOpen]);

  // Close filter dropdown on outside click
  React.useEffect(() => {
    if (!isFilterOpen) return;
    const handleClickOutside = (event) => {
      if (
        filterDropdownRef.current &&
        !filterDropdownRef.current.contains(event.target)
      ) {
        setIsFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isFilterOpen]);

  React.useEffect(() => {
    fetchProducts(1);
  }, [debouncedSearch, filterCategory, filterStatus, filterApproval, sortBy, pageSize, priceMin, priceMax]);

  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    sku: "",
    barcode: "",
    rackId: "",
    description: "",
    price: "",
    salePrice: "",
    purchasePrice: "",
    marginType: "auto",
    individualMargin: "",
    stock: "",
    lowStockAlert: 5,
    category: "",
    header: "",
    subcategory: "",
    status: "active",
    tags: "",
    weight: "",
    brand: "",
    brandId: "",
    shelfLife: "",
    countryOfOrigin: "",
    fssaiLicense: "",
    showHighlights: true,
    mainImage: null,
    galleryImages: [],
    highlights: [
      { icon: "leaf", label: "100% Natural" },
      { icon: "avocado", label: "Farm Fresh" },
      { icon: "zap", label: "High Protein" },
      { icon: "sprout", label: "Source of Fiber" },
    ],
    variants: [
      { id: Date.now(), name: "", price: "", salePrice: "", purchasePrice: "", marginType: "auto", individualMargin: "", stock: "", sku: "" },
    ],
  });

  // Render the scannable barcode image whenever the code changes
  useEffect(() => {
    if (!isProductModalOpen || !formData.barcode || !barcodeSvgRef.current) return;
    try {
      JsBarcode(barcodeSvgRef.current, formData.barcode, {
        format: "CODE128",
        width: 2,
        height: 60,
        displayValue: true,
        fontSize: 14,
        margin: 8,
      });
    } catch {
      // Invalid characters for Code128 (shouldn't happen with the auto format)
    }
  }, [formData.barcode, isProductModalOpen, modalTab]);

  const safeProducts = useMemo(
    () => (Array.isArray(products) ? products : []),
    [products]
  );

  // Filtering is now handled by the backend

  const stats = useMemo(
    () => ({
      total: summaryStats?.total ?? total,
      lowStock:
        summaryStats?.lowStock ??
        safeProducts.filter(
          (p) =>
            (p.stock ?? 0) > 0 &&
            (p.stock ?? 0) <= resolveLowStockThreshold(p),
        ).length,
      outOfStock:
        summaryStats?.outOfStock ??
        safeProducts.filter((p) => (p.stock ?? 0) === 0).length,
      active:
        summaryStats?.active ??
        safeProducts.filter((p) => p.status === "active").length,
    }),
    [safeProducts, summaryStats, total],
  );

  const ApprovalBadge = ({ approvalStatus }) => {
    const normalized = String(approvalStatus || "approved").toLowerCase();
    if (normalized === "pending") {
      return <Badge variant="warning" className="text-[10px] px-2 py-0.5">Pending Approval</Badge>;
    }
    if (normalized === "rejected") {
      return <Badge variant="error" className="text-[10px] px-2 py-0.5">Rejected</Badge>;
    }
    return <Badge variant="success" className="text-[10px] px-2 py-0.5">Approved</Badge>;
  };

  const { brands, config: marginConfig, resolvedVariants } = useMarginData(formData, setFormData);

  const handleSave = async () => {
    try {
      if (!formData.name || !formData.header || !formData.category || !formData.subcategory) {
        toast.error("Please fill all required fields, including categories");
        return;
      }

      const firstVariant = formData.variants[0] || {};
      if (!firstVariant.price || !firstVariant.stock) {
        toast.error("Main variant must have price and stock");
        return;
      }

      const invalidVariant = formData.variants?.find((v) => v.salePrice && Number(v.salePrice) > Number(v.price));
      if (invalidVariant) {
        toast.error(`Sale Price cannot be greater than Price for variant: ${invalidVariant.name || 'Main Variant'}`);
        return;
      }

      const marginError = validateMarginPricing(formData, resolvedVariants);
      if (marginError) {
        toast.error(marginError);
        return;
      }

      const data = new FormData();
      data.append("name", formData.name);
      data.append("slug", formData.slug);
      data.append("sku", formData.sku);
      data.append("barcode", formData.barcode);
      data.append("rackId", formData.rackId || "");
      data.append("description", formData.description);
      
      // Map top-level price/stock from first variant
      data.append("price", firstVariant.price);
      data.append("salePrice", firstVariant.salePrice || 0);
      data.append("stock", firstVariant.stock);
      data.append("headerId", formData.header);
      data.append("categoryId", formData.category);
      data.append("subcategoryId", formData.subcategory);
      data.append("status", formData.status);
      data.append("brand", formData.brand);
      data.append("brandId", formData.brandId || "");
      data.append("weight", formData.weight);
      data.append("tags", formData.tags);
      data.append("shelfLife", formData.shelfLife);
      data.append("countryOfOrigin", formData.countryOfOrigin);
      data.append("fssaiLicense", formData.fssaiLicense);
      data.append("showHighlights", formData.showHighlights !== false ? "true" : "false");
      data.append("variants", JSON.stringify(formData.variants));
      data.append("highlights", JSON.stringify(formData.highlights || []));

      // Append variant image files
      Object.keys(variantImageFiles).forEach((vIndex) => {
        const filesArray = variantImageFiles[vIndex];
        if (Array.isArray(filesArray)) {
           filesArray.forEach((file, imgIndex) => {
              if (file) {
                 data.append(`variantImage_${vIndex}_${imgIndex}`, file);
              }
           });
        } else if (filesArray instanceof File || (filesArray && typeof filesArray === 'object' && filesArray.name)) {
           data.append(`variantImage_${vIndex}_0`, filesArray);
        }
      });

      if (editingItem) {
        const response = await warehouseApi.updateProduct(editingItem._id || editingItem.id, data);
        const approvalStatus = response?.data?.result?.approvalStatus;
        if (approvalStatus === "pending") {
          toast.success("Product changes submitted for admin approval");
        } else {
          toast.success(response?.data?.message || "Product updated successfully");
        }
      } else {
        const response = await warehouseApi.createProduct(data);
        const approvalStatus = response?.data?.result?.approvalStatus;
        if (approvalStatus === "pending") {
          toast.success("Product submitted for admin approval");
        } else {
          toast.success(response?.data?.message || "Product created successfully");
        }
      }

      setIsProductModalOpen(false);
      setEditingItem(null);
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save product");
    }
  };

  const handleRemoveVariantImage = (variantIdx, imgIdx) => {
    setVariantImageFiles((prev) => {
      const current = prev[variantIdx];
      if (!Array.isArray(current)) return prev;
      const next = [...current];
      next[imgIdx] = null;
      return { ...prev, [variantIdx]: next };
    });

    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, idx) => {
        if (idx !== variantIdx) return variant;
        if (!Array.isArray(variant.images) || !variant.images[imgIdx]) return variant;
        const nextImages = [...variant.images];
        nextImages[imgIdx] = "";
        return { ...variant, images: nextImages };
      }),
    }));
  };

  const handleImageUpload = (e, type) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        if (type === "main") {
          setFormData({ ...formData, mainImage: reader.result, mainImageFile: file });
        } else {
          setFormData({
            ...formData,
            galleryImages: [...formData.galleryImages, reader.result],
            galleryFiles: [...(formData.galleryFiles || []), file]
          });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const exportProducts = () => {
    console.log("Exporting products...");
    alert("Exporting " + safeProducts.length + " products as CSV (Simulation)");
  };

  const handleDeleteClick = (product) => {
    setItemToDelete(product);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    try {
      await warehouseApi.deleteProduct(itemToDelete._id || itemToDelete.id);
      toast.success("Product deleted successfully");
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
      fetchProducts();
    } catch (error) {
      toast.error("Failed to delete product");
    }
  };

  const openEditModal = (item = null) => {
    if (item) {
      setFormData({
        name: item.name || "",
        slug: item.slug || "",
        sku: item.sku || "",
        barcode: item.barcode || makeBarcode(),
        rackId: item.rackId?._id || item.rackId || "",
        description: item.description || "",
        price: item.price || "",
        salePrice: item.salePrice || "",
        purchasePrice: item.purchasePrice ?? "",
        stock: item.stock || "",
        lowStockAlert: item.lowStockAlert || 5,
        header: item.headerId?._id || item.headerId || "",
        category: item.categoryId?._id || item.categoryId || "",
        subcategory: item.subcategoryId?._id || item.subcategoryId || "",
        status: item.status || "active",
        tags: Array.isArray(item.tags) ? item.tags.join(", ") : item.tags || "",
        weight: item.weight || "",
        brand: item.brand || "",
        brandId: item.brandId?._id || item.brandId || "",
        marginType: item.marginType || "auto",
        individualMargin: item.individualMargin ?? "",
        shelfLife: item.shelfLife || "",
        countryOfOrigin: item.countryOfOrigin || "",
        fssaiLicense: item.fssaiLicense || "",
        showHighlights: item.showHighlights !== false,
        mainImage: item.mainImage || null,
        galleryImages: item.galleryImages || [],
        highlights: (Array.isArray(item.highlights) && item.highlights.length > 0)
          ? item.highlights
          : [
              { icon: "leaf", label: "100% Natural" },
              { icon: "avocado", label: "Farm Fresh" },
              { icon: "zap", label: "High Protein" },
              { icon: "sprout", label: "Source of Fiber" },
            ],
        variants: (item.variants && item.variants.length > 0) ? item.variants.map(v => ({ ...v, images: Array.isArray(v.images) ? [...v.images] : [], id: v._id || Date.now() })) : [
          {
            id: Date.now(),
            name: "",
            price: item.price || "",
            salePrice: item.salePrice || "",
            purchasePrice: item.purchasePrice ?? "",
            stock: item.stock || "",
            sku: item.sku || "",
          },
        ],
      });
      setEditingItem(item);
      setVariantImageFiles({});
    } else {
      setFormData({
        name: "",
        slug: "",
        sku: "",
        barcode: makeBarcode(),
        rackId: "",
        description: "",
        price: "",
        salePrice: "",
        purchasePrice: "",
        marginType: "auto",
        individualMargin: "",
        stock: "",
        lowStockAlert: 5,
        category: "",
        header: "",
        subcategory: "",
        status: "active",
        tags: "",
        weight: "",
        brand: "",
        brandId: "",
        shelfLife: "",
        countryOfOrigin: "",
        fssaiLicense: "",
        showHighlights: true,
        mainImage: null,
        galleryImages: [],
        highlights: [
          { icon: "leaf", label: "100% Natural" },
          { icon: "avocado", label: "Farm Fresh" },
          { icon: "zap", label: "High Protein" },
          { icon: "sprout", label: "Source of Fiber" },
        ],
        variants: [
          {
            id: Date.now(),
            name: "",
            price: "",
            salePrice: "",
            purchasePrice: "",
            marginType: "auto",
            individualMargin: "",
            stock: "",
            sku: "",
          },
        ],
      });
      setEditingItem(null);
      setVariantImageFiles({});
    }
    setModalTab("general");
    setIsProductModalOpen(true);
  };

  return (
    <div className="space-y-6 pb-16">

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Warehouse Products
          </h1>
          <p className="text-xs font-semibold text-slate-600 mt-1">
            Manage your inventory, prices, variants and product approvals.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/warehouse/products/add")}
            className="flex items-center space-x-2 bg-primary text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-primary/20 hover:bg-primary-600 transition-all active:scale-95 cursor-pointer">
            <HiOutlinePlus className="h-4 w-4" />
            <span>ADD NEW PRODUCT</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Total Items",
            value: stats.total,
            icon: HiOutlineCube,
            color: "text-blue-500",
            bg: "bg-blue-50",
          },
          {
            label: "Active Listings",
            value: stats.active,
            icon: HiOutlineCheckCircle,
            color: "text-emerald-500",
            bg: "bg-emerald-50",
          },
          {
            label: "Low Stock Alert",
            value: stats.lowStock,
            icon: HiOutlineExclamationCircle,
            color: "text-amber-500",
            bg: "bg-amber-50",
          },
          {
            label: "Out of Stock",
            value: stats.outOfStock,
            icon: HiOutlineArchiveBox,
            color: "text-rose-500",
            bg: "bg-rose-50",
          },
        ].map((item, idx) => (
          <Card
            key={idx}
            className="p-5 border-none shadow-xl ring-1 ring-slate-100 rounded-xl relative overflow-hidden group">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  {item.label}
                </p>
                <h3 className="text-2xl font-bold text-slate-900 tracking-tight">
                  {item.value}
                </h3>
              </div>
              <div
                className={cn(
                  "p-3 rounded-2xl transition-transform group-hover:scale-110",
                  item.bg,
                  item.color,
                )}>
                <item.icon className="h-6 w-6" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-[10px] font-bold text-slate-600">
              <span className="text-emerald-600 flex items-center mr-1">
                Live Data
              </span>
              <span>Updated recently</span>
            </div>
          </Card>
        ))}
      </div>

      {/* Search & Filters */}
      <Card className="p-4 border-none shadow-xl ring-1 ring-slate-100 rounded-xl">
        <div className="flex flex-col lg:flex-row gap-4 justify-between">
          <div className="flex-1 relative">
            <HiOutlineMagnifyingGlass className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search products by title, SKU..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border-none rounded-xl text-xs font-semibold focus:ring-2 focus:ring-primary/5 outline-none transition-all placeholder:text-slate-400"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="flex-1 lg:flex-none px-4 py-2.5 bg-white ring-1 ring-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:ring-2 focus:ring-primary/5 outline-none appearance-none cursor-pointer"
            >
              <option value="all">All Categories</option>
              {categories.map((h) => (
                <optgroup key={h._id || h.id} label={h.name}>
                  <option value={h._id || h.id}>All {h.name}</option>
                  {(h.children || []).map((c) => (
                    <React.Fragment key={c._id || c.id}>
                      <option value={c._id || c.id}>
                        {c.name}
                      </option>
                      {(c.children || []).map((sc) => (
                        <option key={sc._id || sc.id} value={sc._id || sc.id}>
                          &nbsp;&nbsp;&nbsp;↳ {sc.name}
                        </option>
                      ))}
                    </React.Fragment>
                  ))}
                </optgroup>
              ))}
            </select>
            <select
              value={filterApproval}
              onChange={(e) => setFilterApproval(e.target.value)}
              className="flex-1 lg:flex-none px-4 py-2.5 bg-white ring-1 ring-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:ring-2 focus:ring-primary/5 outline-none appearance-none cursor-pointer"
              aria-label="Filter by approval status"
              title="Approval"
            >
              <option value="all">All Approvals</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
            <button
              onClick={() => setIsFilterOpen((prev) => !prev)}
              className="flex items-center space-x-2 px-4 py-2.5 bg-white ring-1 ring-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all"
            >
              <HiOutlineFunnel className="h-4 w-4" />
              <span>Filters</span>
            </button>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="flex-1 lg:flex-none px-4 py-2.5 bg-white ring-1 ring-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:ring-2 focus:ring-primary/5 outline-none appearance-none cursor-pointer"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name-asc">Name A-Z</option>
              <option value="name-desc">Name Z-A</option>
              <option value="price-asc">Price Low-High</option>
              <option value="price-desc">Price High-Low</option>
              <option value="stock-asc">Stock Low-High</option>
              <option value="stock-desc">Stock High-Low</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Product Table */}
      <Card className="border-none shadow-xl ring-1 ring-slate-100 overflow-hidden rounded-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-6 py-3 text-left text-[10px] font-semibold text-gray-600 uppercase tracking-wider">
                  Product
                </th>
                <th className="px-6 py-3 text-left text-[10px] font-semibold text-gray-600 uppercase tracking-wider">
                  Product Code
                </th>
                <th className="px-6 py-3 text-left text-[10px] font-semibold text-gray-600 uppercase tracking-wider">
                  Header
                </th>
                <th className="px-6 py-3 text-left text-[10px] font-semibold text-gray-600 uppercase tracking-wider">
                  Category
                </th>
                <th className="px-6 py-3 text-left text-[10px] font-semibold text-gray-600 uppercase tracking-wider">
                  Subcategory
                </th>
                <th className="px-6 py-3 text-center text-[10px] font-semibold text-gray-600 uppercase tracking-wider">
                  Variant
                </th>
                <th className="px-6 py-3 text-center text-[10px] font-semibold text-gray-600 uppercase tracking-wider">
                  Approval
                </th>
                <th className="px-6 py-3 text-right text-[10px] font-semibold text-gray-600 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {safeProducts.map((p) => (
                <tr
                  key={p._id || p.id}
                  className="hover:bg-gray-50/50 transition-colors group border-b border-gray-100 last:border-b-0">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      <div className="h-14 w-14 rounded-lg overflow-hidden bg-slate-100 ring-1 ring-slate-200">
                        <img
                          src={
                            p.mainImage ||
                            p.image ||
                            p.variants?.[0]?.images?.[0] ||
                            "https://images.unsplash.com/photo-1550989460-0adf9ea622e2?auto=format&fit=crop&q=80&w=400&h=400"
                          }
                          alt={p.name}
                          className="h-full w-full object-cover group-hover:scale-110 transition-transform duration-500"
                        />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {p.name}
                        </p>
                        {String(p.approvalStatus || "").toLowerCase() === "pending" ? (
                          <p className="text-[10px] font-medium text-amber-600">
                            Hidden from customers until admin approval.
                          </p>
                        ) : null}
                        {String(p.approvalStatus || "").toLowerCase() === "rejected" ? (
                          <p className="text-[10px] font-medium text-rose-600">
                            {p.approvalNote ? `Rejected: ${p.approvalNote}` : "Rejected by admin. Update and resubmit."}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm font-medium text-slate-900">
                      {displaySku(p)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-left">
                    <div className="flex flex-col">
                      <span className="text-xs font-medium text-slate-900 uppercase tracking-tight bg-slate-100 px-3 py-0.5 rounded-full w-fit">
                        {p.headerId?.name || "N/A"}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-left">
                    <div className="flex flex-col">
                      <span className="text-xs font-medium text-slate-900 uppercase tracking-tight bg-slate-100 px-3 py-0.5 rounded-full w-fit">
                        {p.categoryId?.name || "N/A"}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-left">
                    <div className="flex flex-col">
                      <span className="text-xs font-medium text-slate-900 uppercase tracking-tight bg-slate-100 px-3 py-0.5 rounded-full w-fit">
                        {p.subcategoryId?.name || "N/A"}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-center">
                    {p.variants?.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setViewingVariants(p);
                          setIsVariantsViewModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
                        title="View variant details"
                      >
                        <span className="font-semibold text-brand-600">
                          {p.variants.length} VARIANTS
                        </span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-600 font-medium">1 Variant</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <ApprovalBadge approvalStatus={p.approvalStatus} />
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end space-x-1">
                      <button
                        onClick={() => openEditModal(p)}
                        className="p-2 text-gray-600 hover:text-black hover:bg-gray-100 rounded-md transition-colors"
                        title="Edit">
                        <HiOutlinePencilSquare className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(p)}
                        className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        title="Delete">
                        <HiOutlineTrash className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-4 border-t border-slate-100">
          <Pagination
            page={page}
            total={total}
            totalPages={Math.ceil(total / pageSize) || 1}
            pageSize={pageSize}
            onPageChange={(newPage) => {
              setPage(newPage);
              fetchProducts(newPage);
            }}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setPage(1);
              fetchProducts(1);
            }}
          />
        </div>
      </Card>

      {/* Add / Edit Product Modal */}
      <AnimatePresence>
        {isProductModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white w-full max-w-4xl max-h-[90vh] rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-slate-100">
              {/* Modal Header */}
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
                    <HiOutlineCube className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {editingItem ? "Edit Product Details" : "Create New Product"}
                    </h3>
                    <p className="text-xs text-slate-600 font-medium">
                      Fill in the attributes and variants below.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsProductModalOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-all">
                  <HiOutlineXMark className="h-5 w-5" />
                </button>
              </div>

              {/* Modal Body with Sidebar Tabs */}
              <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
                {/* Tabs */}
                <div
                  className="lg:w-1/4 bg-slate-50/50 border-r border-slate-100 p-4 space-y-1 overflow-y-auto min-h-0"
                  onWheel={handleModalScrollWheel}>
                  {[
                    {
                      id: "general",
                      label: "General Info",
                      icon: HiOutlineTag,
                    },
                    {
                      id: "variants",
                      label: "Item Variants",
                      icon: HiOutlineSwatch,
                    },
                    {
                      id: "category",
                      label: "Groups",
                      icon: HiOutlineFolderOpen,
                    },
                    {
                      id: "pricing",
                      label: "Pricing & Margin",
                      icon: HiOutlineCurrencyDollar,
                    },
                    {
                      id: "highlights",
                      label: "Highlights",
                      icon: HiOutlineSparkles,
                    },
                    {
                      id: "barcode",
                      label: "Barcode",
                      icon: HiOutlineQrCode,
                    },
                    {
                      id: "rack",
                      label: "Rack Location",
                      icon: HiOutlineBuildingStorefront,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setModalTab(tab.id)}
                      className={cn(
                        "w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-xs font-bold transition-all text-left",
                        modalTab === tab.id
                          ? "bg-white text-primary shadow-sm ring-1 ring-slate-100"
                          : "text-slate-600 hover:bg-slate-100",
                      )}>
                      <tab.icon className="h-4 w-4" />
                      <span>{tab.label}</span>
                    </button>
                  ))}

                  <div className="pt-8 px-4">
                    <div className="p-4 bg-brand-50 rounded-2xl border border-brand-100">
                      <p className="text-[9px] font-bold text-brand-600 uppercase tracking-widest mb-1">
                        Status
                      </p>
                      <select
                        value={formData.status}
                        onChange={(e) =>
                          setFormData({ ...formData, status: e.target.value })
                        }
                        className="w-full bg-transparent border-none text-xs font-bold text-brand-700 outline-none p-0 cursor-pointer focus:ring-0">
                        <option value="active">PUBLISHED</option>
                        <option value="inactive">DRAFT</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Modal Content Area */}
                <div
                  className="flex-1 p-8 overflow-y-auto min-h-0 overscroll-contain custom-scrollbar"
                  onWheel={handleModalScrollWheel}>
                  {modalTab === "general" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-300">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-1.5 flex flex-col">
                          <label className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-widest ml-1">
                            Product Title
                          </label>
                          <input
                            value={formData.name}
                            onChange={(e) => {
                              const nextName = e.target.value;
                              setFormData((prev) => ({
                                ...prev,
                                name: nextName,
                                sku:
                                  !prev.sku || isAutoSku(prev.sku, prev.name, 1)
                                    ? makeSku(nextName, 1)
                                    : prev.sku,
                                variants: prev.variants.map((variant, idx) => {
                                  const variantIndex = idx + 1;
                                  const shouldAuto =
                                    !variant.sku ||
                                    isAutoSku(variant.sku, prev.name, variantIndex);
                                  return shouldAuto
                                    ? { ...variant, sku: makeSku(nextName, variantIndex) }
                                    : variant;
                                }),
                              }));
                            }}
                            className="w-full px-4 py-2.5 bg-slate-100 border-none rounded-xl text-sm font-semibold outline-none ring-primary/5 focus:ring-2"
                            placeholder="e.g. Premium Basmati Rice"
                          />
                        </div>
                        <BrandSelect
                          brands={brands}
                          formData={formData}
                          setFormData={setFormData}
                          className="w-full px-4 py-2.5 bg-slate-100 border-none rounded-xl text-sm font-semibold outline-none ring-primary/5 focus:ring-2"
                        />
                      </div>
                      <div className="space-y-1.5 flex flex-col">
                        <label className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-widest ml-1">
                          About this item
                        </label>
                        <textarea
                          value={formData.description}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              description: e.target.value,
                            })
                          }
                          onWheel={(e) => e.stopPropagation()}
                          onTouchMove={(e) => e.stopPropagation()}
                          className="w-full px-4 py-3 bg-slate-100 border-none rounded-2xl text-sm font-semibold min-h-[120px] max-h-[220px] outline-none transition-all focus:ring-2 focus:ring-primary/5 resize-none overflow-y-auto custom-scrollbar"
                          placeholder="Describe the product details, ingredients, usage..."
                        />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-1.5 flex flex-col">
                          <label className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-widest ml-1">
                            Search Tags
                          </label>
                          <input
                            value={formData.tags}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                tags: e.target.value,
                              })
                            }
                            className="w-full px-4 py-2.5 bg-slate-100 border-none rounded-xl text-sm font-semibold outline-none ring-primary/5 focus:ring-2"
                            placeholder="rice, basmati, grocery"
                          />
                        </div>
                        <div className="space-y-1.5 flex flex-col">
                          <label className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-widest ml-1">
                            Product Code
                          </label>
                          <input
                            value={formData.sku}
                            onChange={(e) =>
                              setFormData({ ...formData, sku: e.target.value })
                            }
                            className="w-full px-4 py-2.5 bg-slate-100 border-none rounded-xl text-sm font-mono font-bold outline-none ring-primary/5 focus:ring-2"
                            placeholder="AUTO-GENERATED"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
                        <div className="space-y-1.5 flex flex-col">
                          <label className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-widest ml-1">
                            Shelf Life
                          </label>
                          <input
                            value={formData.shelfLife}
                            onChange={(e) => setFormData({ ...formData, shelfLife: e.target.value })}
                            className="w-full px-4 py-2.5 bg-slate-100 border-none rounded-xl text-sm font-semibold outline-none ring-primary/5 focus:ring-2"
                            placeholder="e.g. 3 Days, 6 Months"
                          />
                        </div>
                        <div className="space-y-1.5 flex flex-col">
                          <label className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-widest ml-1">
                            Country of Origin
                          </label>
                          <input
                            value={formData.countryOfOrigin}
                            onChange={(e) => setFormData({ ...formData, countryOfOrigin: e.target.value })}
                            className="w-full px-4 py-2.5 bg-slate-100 border-none rounded-xl text-sm font-semibold outline-none ring-primary/5 focus:ring-2"
                            placeholder="e.g. India"
                          />
                        </div>
                        <div className="space-y-1.5 flex flex-col">
                          <label className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-widest ml-1">
                            FSSAI License
                          </label>
                          <input
                            value={formData.fssaiLicense}
                            onChange={(e) => setFormData({ ...formData, fssaiLicense: e.target.value })}
                            className="w-full px-4 py-2.5 bg-slate-100 border-none rounded-xl text-sm font-semibold outline-none ring-primary/5 focus:ring-2"
                            placeholder="e.g. 100123..."
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {modalTab === "category" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-300">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-1.5 flex flex-col">
                          <label className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-widest ml-1">
                            Main Group <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={formData.header}
                            onChange={(e) =>
                              setFormData({ ...formData, header: e.target.value, category: "", subcategory: "" })
                            }
                            className="w-full px-4 py-2.5 bg-slate-100 border-none rounded-xl text-sm font-bold outline-none cursor-pointer">
                            <option value="">Select Main Group</option>
                            {categories.map((h) => (
                              <option key={h._id || h.id} value={h._id || h.id}>
                                {h.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1.5 flex flex-col">
                          <label className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-widest ml-1">
                            Specific Category <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={formData.category}
                            onChange={(e) =>
                              setFormData({ ...formData, category: e.target.value, subcategory: "" })
                            }
                            disabled={!formData.header}
                            className="w-full px-4 py-2.5 bg-slate-100 border-none rounded-xl text-sm font-bold outline-none cursor-pointer disabled:opacity-50">
                            <option value="">Select Category</option>
                            {categories
                              .find((h) => (h._id || h.id) === formData.header)
                              ?.children?.map((c) => (
                                <option key={c._id || c.id} value={c._id || c.id}>
                                  {c.name}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>
                      <div className="space-y-1.5 flex flex-col">
                        <label className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-widest ml-1">
                          Sub-Category <span className="text-rose-500">*</span>
                        </label>
                        <select
                          value={formData.subcategory}
                          onChange={(e) =>
                            setFormData({ ...formData, subcategory: e.target.value })
                          }
                          disabled={!formData.category}
                          className="w-full px-4 py-2.5 bg-slate-100 border-none rounded-xl text-sm font-bold outline-none cursor-pointer disabled:opacity-50">
                          <option value="">Select Sub-Category</option>
                          {categories
                            .find((h) => (h._id || h.id) === formData.header)
                            ?.children?.find((c) => (c._id || c.id) === formData.category)
                            ?.children?.map((sc) => (
                              <option key={sc._id || sc.id} value={sc._id || sc.id}>
                                {sc.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {modalTab === "pricing" && (
                    <MarginPricingPanel
                      formData={formData}
                      setFormData={setFormData}
                      brands={brands}
                      config={marginConfig}
                      resolvedVariants={resolvedVariants}
                    />
                  )}

                  {modalTab === "variants" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-300">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold">Product Variants</h4>
                        <button
                          type="button"
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              variants: [
                                ...prev.variants,
                                {
                                  id: Date.now(),
                                  name: "",
                                  price: "",
                                  salePrice: "",
                                  purchasePrice: "",
                                  marginType: "auto",
                                  individualMargin: "",
                                  stock: "",
                                  sku: makeSku(prev.name, prev.variants.length + 1),
                                },
                              ],
                            }))
                          }
                          className="bg-primary/10 text-primary px-3 py-1 rounded-lg text-[10px] font-bold">+ ADD</button>
                      </div>
                      <div className="space-y-3">
                        {formData.variants.map((v, i) => (
                          <div key={v.id} className="grid grid-cols-12 gap-3 p-4 bg-slate-50/50 rounded-2xl border border-slate-100 relative group">
                            <div className="col-span-12 md:col-span-3 space-y-1 flex flex-col justify-end">
                              <label className="text-[8px] font-bold text-slate-600 uppercase tracking-widest ml-1">Variant Name</label>
                              <input value={v.name} onChange={e => {
                                const news = [...formData.variants];
                                news[i].name = e.target.value;
                                setFormData({ ...formData, variants: news });
                              }} placeholder="e.g. 1kg, 1 pack, 1 liter..." className="w-full bg-white px-3 py-2 rounded-xl text-xs ring-1 ring-slate-100 outline-none" />
                            </div>
                            <div className="col-span-6 md:col-span-2 space-y-1 flex flex-col justify-end">
                              <label className="text-[8px] font-bold text-slate-600 uppercase tracking-widest ml-1">Stock</label>
                              <input type="number" min="0" value={v.stock} onChange={e => {
                                const val = e.target.value;
                                if (val !== '' && Number(val) < 0) return;
                                const news = [...formData.variants];
                                news[i].stock = val;
                                setFormData({ ...formData, variants: news });
                              }} placeholder="Stock" className="w-full bg-white px-3 py-2 rounded-xl text-xs ring-1 ring-slate-100 outline-none" />
                            </div>
                            <div className="col-span-5 md:col-span-2 space-y-1 flex flex-col justify-end">
                              <label className="text-[8px] font-bold text-slate-600 uppercase tracking-widest ml-1">SKU</label>
                              <input value={v.sku} onChange={e => {
                                const news = [...formData.variants];
                                news[i].sku = e.target.value;
                                setFormData({ ...formData, variants: news });
                              }} placeholder="SKU" className="w-full bg-white px-3 py-2 rounded-xl text-[10px] ring-1 ring-slate-100 outline-none" />
                            </div>
                            <div className="col-span-1 flex justify-end flex-col pb-2">
                              <button type="button" onClick={() => {
                                const newImageFiles = { ...variantImageFiles };
                                delete newImageFiles[i];
                                
                                // Re-index variant images
                                const reindexedFiles = {};
                                Object.keys(newImageFiles).forEach(key => {
                                   const numKey = Number(key);
                                   if (numKey > i) {
                                      reindexedFiles[numKey - 1] = newImageFiles[key];
                                   } else {
                                      reindexedFiles[numKey] = newImageFiles[key];
                                   }
                                });
                                setVariantImageFiles(reindexedFiles);

                                setFormData((prev) => {
                                  const remaining = prev.variants
                                    .map((variant, idx) => ({ variant, oldIndex: idx + 1 }))
                                    .filter((item, idx) => idx !== i)
                                    .map((item, newIdx) => {
                                      const shouldAuto =
                                        !item.variant.sku ||
                                        isAutoSku(item.variant.sku, prev.name, item.oldIndex);
                                      return {
                                        ...item.variant,
                                        sku: shouldAuto ? makeSku(prev.name, newIdx + 1) : item.variant.sku,
                                      };
                                    });
                                  return { ...prev, variants: remaining };
                                });
                              }} className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 p-2 rounded-xl transition-all">
                                <HiOutlineTrash className="w-4 h-4" />
                              </button>
                            </div>

                            {/* Variant Images Row */}
                            <div className="col-span-12 mt-2 pt-3 border-t border-slate-200">
                                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2 block ml-1">Variant Images (Max 5)</label>
                                <div className="flex gap-2 w-full overflow-x-auto pb-2 custom-scrollbar">
                                   {[0, 1, 2, 3, 4].map(imgIdx => {
                                      const previewFile = variantImageFiles[i]?.[imgIdx];
                                      const existingUrl = v.images?.[imgIdx];
                                      const hasImage = Boolean(previewFile || existingUrl);
                                      return (
                                        <div key={imgIdx} className="relative shrink-0 pt-1.5 pr-1.5">
                                          <div className="relative h-16 w-16 rounded-xl border-2 border-dashed border-slate-200 bg-white hover:border-primary/50 overflow-hidden cursor-pointer flex items-center justify-center transition-colors">
                                             {previewFile ? (
                                                 <img src={URL.createObjectURL(previewFile)} alt="" className="h-full w-full object-cover" />
                                             ) : existingUrl ? (
                                                 <img src={existingUrl} alt="" className="h-full w-full object-cover" />
                                             ) : (
                                                 <HiOutlinePhotograph className="h-5 w-5 text-slate-300" />
                                             )}
                                             <input
                                                 type="file"
                                                 accept="image/*"
                                                 title={hasImage ? "Replace image" : "Upload image"}
                                                 className="absolute inset-0 z-10 opacity-0 cursor-pointer"
                                                 onChange={e => {
                                                     const file = e.target.files?.[0];
                                                     if (file) {
                                                         const newFiles = [...(variantImageFiles[i] || [])];
                                                         newFiles[imgIdx] = file;
                                                         setVariantImageFiles({ ...variantImageFiles, [i]: newFiles });
                                                     }
                                                     e.target.value = "";
                                                 }}
                                             />
                                          </div>
                                          {hasImage && (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                handleRemoveVariantImage(i, imgIdx);
                                              }}
                                              title="Remove image"
                                              aria-label={`Remove variant ${i + 1} image ${imgIdx + 1}`}
                                              className="absolute top-0 right-0 z-20 h-5 w-5 rounded-full bg-rose-600 text-white shadow-sm flex items-center justify-center hover:bg-rose-700 active:scale-95 transition-all cursor-pointer"
                                            >
                                              <HiOutlineXMark className="h-3.5 w-3.5 stroke-[2.5]" />
                                            </button>
                                          )}
                                        </div>
                                      );
                                   })}
                                </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {modalTab === "highlights" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-300">
                      <div>
                        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-1">
                          Product Highlight Badges (4 Slots)
                        </h3>
                        <p className="text-xs text-slate-500 font-medium">
                          Select icons and enter custom text labels to display product highlights on the product page.
                        </p>
                      </div>

                      <HighlightsToggle
                        checked={formData.showHighlights !== false}
                        onChange={(val) => setFormData((prev) => ({ ...prev, showHighlights: val }))}
                      />

                      <div
                        className={cn(
                          "grid grid-cols-1 md:grid-cols-2 gap-4 transition-opacity",
                          formData.showHighlights === false && "opacity-40 pointer-events-none",
                        )}>
                        {[0, 1, 2, 3].map((slotIdx) => {
                          const currentHighlight = formData.highlights?.[slotIdx] || { icon: "leaf", label: "" };
                          return (
                            <div key={slotIdx} className="bg-slate-50/80 p-4 rounded-2xl border border-slate-100 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                                  Highlight #{slotIdx + 1}
                                </span>
                                <span className="text-xl">
                                  {PRESET_HIGHLIGHT_ICONS.find((i) => i.id === currentHighlight.icon)?.emoji || "🌿"}
                                </span>
                              </div>

                              {/* Icon Selector Grid */}
                              <div>
                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                                  Select Icon
                                </label>
                                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1.5 bg-white rounded-xl border border-slate-200">
                                  {PRESET_HIGHLIGHT_ICONS.map((ic) => (
                                    <button
                                      key={ic.id}
                                      type="button"
                                      onClick={() => {
                                        const nextHL = [...(formData.highlights || [])];
                                        nextHL[slotIdx] = { ...currentHighlight, icon: ic.id };
                                        setFormData({ ...formData, highlights: nextHL });
                                      }}
                                      className={cn(
                                        "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all border",
                                        currentHighlight.icon === ic.id
                                          ? "bg-brand-50 border-primary text-primary shadow-xs"
                                          : "bg-slate-50 border-slate-100 text-slate-600 hover:bg-slate-100"
                                      )}
                                    >
                                      <span>{ic.emoji}</span>
                                      <span className="text-[10px]">{ic.name}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Title Input */}
                              <div>
                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                                  Heading / Title Text
                                </label>
                                <input
                                  type="text"
                                  value={currentHighlight.label}
                                  onChange={(e) => {
                                    const nextHL = [...(formData.highlights || [])];
                                    nextHL[slotIdx] = { ...currentHighlight, label: e.target.value };
                                    setFormData({ ...formData, highlights: nextHL });
                                  }}
                                  placeholder="e.g. 100% Natural"
                                  className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-primary/10"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {modalTab === "barcode" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-300">
                      <div>
                        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-1">
                          Product Barcode
                        </h3>
                        <p className="text-xs text-slate-500 font-medium">
                          Auto-generated when the product is created. Warehouse staff scan this
                          during order processing to deduct stock — print it on the product label.
                        </p>
                      </div>

                      <div className="bg-slate-50/80 p-6 rounded-2xl border border-slate-100 flex flex-col items-center gap-4">
                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                          <svg ref={barcodeSvgRef} />
                        </div>
                        <div className="flex items-center gap-2 w-full max-w-sm">
                          <input
                            value={formData.barcode}
                            readOnly
                            className="flex-1 px-4 py-2.5 bg-white ring-1 ring-slate-200 border-none rounded-md text-sm font-mono font-bold text-center outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({ ...prev, barcode: makeBarcode() }))
                            }
                            title="Regenerate barcode"
                            className="p-2.5 rounded-md bg-primary/10 text-primary hover:bg-primary/20 transition-all">
                            <HiOutlineArrowPath className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {modalTab === "rack" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-300">
                      <div>
                        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-1">
                          Rack Location
                        </h3>
                        <p className="text-xs text-slate-500 font-medium">
                          Choose where this product is physically stored in your warehouse.
                          This helps staff find items quickly while packing orders.
                        </p>
                      </div>

                      <div className="space-y-1.5 flex flex-col max-w-md">
                        <label className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-widest ml-1">
                          Select Rack
                        </label>
                        <select
                          value={formData.rackId}
                          onChange={(e) => setFormData({ ...formData, rackId: e.target.value })}
                          disabled={isLoadingRacks}
                          className="w-full px-4 py-2.5 bg-slate-100 border-none rounded-md text-sm font-bold outline-none cursor-pointer focus:ring-2 focus:ring-primary/5 transition-all disabled:opacity-50">
                          <option value="">
                            {isLoadingRacks ? "Loading racks..." : "No rack assigned"}
                          </option>
                          {racks.map((rack) => (
                            <option key={rack._id} value={rack._id}>
                              {rack.rackCode}
                              {rack.name ? ` — ${rack.name}` : ""}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-100 max-w-md space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Don't see the rack you need?
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            value={newRackCode}
                            onChange={(e) => setNewRackCode(e.target.value)}
                            placeholder="e.g. A1, B2"
                            className="flex-1 px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold uppercase outline-none focus:ring-2 focus:ring-primary/10"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            disabled={isCreatingRack}
                            onClick={handleCreateRack}
                            className="whitespace-nowrap">
                            <HiOutlinePlus className="h-4 w-4 mr-1" />
                            Add Rack
                          </Button>
                        </div>
                        <p className="text-[10px] text-slate-500 font-medium">
                          New racks can also be managed on the{" "}
                          <button
                            type="button"
                            onClick={() => navigate("/warehouse/racks")}
                            className="text-primary font-bold hover:underline">
                            Rack Management
                          </button>{" "}
                          page.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end gap-3">
                <button
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-6 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100">
                  CLOSE
                </button>
                <button
                  onClick={handleSave}
                  className="bg-slate-900 text-white px-10 py-2.5 rounded-xl text-xs font-bold shadow-xl hover:-translate-y-0.5 transition-all">
                  SAVE CHANGES
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Confirm Deletion"
        size="sm"
        footer={
          <div className="flex gap-4 justify-end w-full">
            <button
              onClick={() => setIsDeleteModalOpen(false)}
              className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-700 transition-colors">
              Cancel
            </button>
            <button
              onClick={confirmDelete}
              className="px-6 py-2.5 bg-rose-600 text-white rounded-xl text-sm font-semibold shadow-lg shadow-rose-100 hover:bg-rose-700 transition-all active:scale-95">
              Delete product
            </button>
          </div>
        }>
        <div className="px-6 py-6 flex flex-col items-center text-center space-y-5">
          <div className="h-18 w-18 md:h-20 md:w-20 bg-rose-50 rounded-full flex items-center justify-center text-rose-500">
            <HiOutlineTrash className="h-9 w-9 md:h-10 md:w-10" />
          </div>
          <div className="space-y-2 max-w-md">
            <h4 className="text-lg font-semibold text-slate-900">
              Are you absolutely sure?
            </h4>
            <p className="text-sm text-slate-600 leading-relaxed">
              This action cannot be undone. This will permanently remove{" "}
              <span className="font-semibold text-slate-900">
                {itemToDelete?.name}
              </span>{" "}
              from the catalog.
            </p>
          </div>
        </div>
      </Modal>

      {/* Viewing Variants Modal */}
      <Modal
        isOpen={isVariantsViewModalOpen}
        onClose={() => setIsVariantsViewModalOpen(false)}
        title="Product Variants Details"
        size="lg"
      >
        <div className="py-2">
          <div className="flex items-center gap-4 mb-6 p-4 bg-slate-50 rounded-2xl border border-slate-100">
            <div className="h-16 w-16 bg-white rounded-xl shadow-sm overflow-hidden flex items-center justify-center border border-slate-100">
              {viewingVariants?.mainImage || viewingVariants?.galleryImages?.[0] || viewingVariants?.image || viewingVariants?.variants?.[0]?.images?.[0] ? (
                <img src={viewingVariants.mainImage || viewingVariants.galleryImages?.[0] || viewingVariants.image || viewingVariants?.variants?.[0]?.images?.[0]} alt="" className="h-full w-full object-cover" />
              ) : (
                <HiOutlineCube className="h-8 w-8 text-slate-200" />
              )}
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 leading-tight">{viewingVariants?.name}</h3>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="primary" className="text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5">{viewingVariants?.categoryId?.name || 'Category'}</Badge>
                <span className="text-xs font-bold text-slate-600 uppercase tracking-widest">Master SKU: {viewingVariants?.sku || viewingVariants?._id?.slice(-6).toUpperCase() || 'N/A'}</span>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-100 shadow-sm bg-white">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="px-6 py-4 text-[10px] font-black text-slate-600 uppercase tracking-widest">Variant Specification</th>
                  <th className="px-6 py-4 text-[10px] font-black text-slate-600 uppercase tracking-widest text-center">Unit Price</th>
                  <th className="px-6 py-4 text-[10px] font-black text-slate-600 uppercase tracking-widest text-center">Available Stock</th>
                  <th className="px-6 py-4 text-[10px] font-black text-slate-600 uppercase tracking-widest text-right">Variant SKU</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {viewingVariants?.variants?.map((v, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/30 transition-all cursor-default">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {v.images?.[0] && (
                          <img src={v.images[0]} alt="" className="h-10 w-10 rounded-lg object-cover border border-slate-200" />
                        )}
                        <div className="flex flex-col">
                          <span className="text-xs font-black text-slate-700 group-hover:text-primary transition-colors">{v.name}</span>
                          <span className="text-[9px] text-slate-600 font-bold uppercase tracking-widest mt-0.5">Variation {idx + 1}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex flex-col items-center">
                        <span className={cn("text-xs font-bold", v.salePrice > 0 ? "text-slate-600 line-through scale-90" : "text-slate-900")}>₹{v.price}</span>
                        {v.salePrice > 0 && <span className="text-xs font-bold text-brand-600">₹{v.salePrice}</span>}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <Badge variant={v.stock === 0 ? "rose" : v.stock <= 10 ? "amber" : "emerald"} className="text-[10px] font-black uppercase tracking-widest px-2 shadow-sm">
                        {v.stock === 0 ? 'OUT OF STOCK' : `${v.stock} UNITS`}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="text-[10px] font-bold text-slate-600 font-mono tracking-tighter uppercase bg-slate-100 px-2 py-1 rounded-lg">
                        {v.sku || 'N/A'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-8 flex justify-end">
            <button
              onClick={() => setIsVariantsViewModalOpen(false)}
              className="bg-slate-900 text-white px-8 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl hover:-translate-y-0.5 transition-all active:scale-95"
            >
              CLOSE VIEWER
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ProductManagement;
