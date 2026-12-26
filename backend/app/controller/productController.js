import { applyMarginPricing, MarginError } from "../services/marginService.js";
import Product from "../models/product.js";
import Order from "../models/order.js";
import Review from "../models/review.js";
import Category from "../models/category.js";
import { handleResponse } from "../utils/helper.js";
import { applyTypoCorrection } from "../utils/searchUtils.js";
import https from "https";

// Helper function to translate input search terms to English dynamically
function translateToEnglish(text) {
  return new Promise((resolve) => {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(text)}`;
    https.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed && parsed[0] && parsed[0][0] && parsed[0][0][0]) {
            resolve(parsed[0][0][0].trim());
            return;
          }
        } catch (e) {
          // ignore
        }
        resolve(text);
      });
    }).on('error', (err) => {
      logger.error("Translation helper error in products search: " + err.message);
      resolve(text);
    });
  });
}

const SYNONYMS = {
  "lentil": ["dal", "pulse", "pulses"],
  "lentils": ["dal", "pulse", "pulses"],
  "pulse": ["dal", "lentil", "lentils"],
  "pulses": ["dal", "lentil", "lentils"],
  "dal": ["lentil", "lentils", "pulse", "pulses"],
  "oil": ["tel", "oil"],
  "tel": ["oil", "tel"],
  "flour": ["atta", "flour"],
  "atta": ["flour", "atta", "wheat flour"],
  "potato": ["aloo", "potato", "potatoes"],
  "potatoes": ["aloo", "potato", "potatoes"],
  "aloo": ["potato", "potatoes", "aloo"],
  "onion": ["pyaz", "onion", "onions"],
  "onions": ["pyaz", "onion", "onions"],
  "pyaz": ["onion", "onions", "pyaz"],
  "tomato": ["tamatar", "tomato", "tomatoes"],
  "tomatoes": ["tamatar", "tomato", "tomatoes"],
  "tamatar": ["tomato", "tomatoes", "tamatar"],
  "ginger": ["adrak", "ginger"],
  "adrak": ["ginger", "adrak"],
  "garlic": ["lahsun", "garlic"],
  "lahsun": ["garlic", "lahsun"],
  "rice": ["chawal", "rice"],
  "chawal": ["rice", "chawal"],
  "milk": ["doodh", "milk"],
  "doodh": ["milk", "doodh"],
  "cottage cheese": ["paneer", "cottage cheese"],
  "paneer": ["cottage cheese", "paneer"],
  "blessings": ["aashirvaad", "aashirwad", "blessings"],
  "blessing": ["aashirvaad", "aashirwad", "blessing"],
  "bless": ["aashirvaad", "aashirwad", "bless"],
  "aashirvaad": ["blessings", "blessing", "aashirwad", "aashirvaad"],
  "aashirwad": ["blessings", "blessing", "aashirvaad", "aashirwad"]
};

function buildSearchRegexWithSynonyms(word) {
  const normalized = word.toLowerCase().trim();
  const list = [word];
  if (SYNONYMS[normalized]) {
    list.push(...SYNONYMS[normalized]);
  }
  const escapedList = list.map(item => item.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = escapedList.length > 1 ? `(${escapedList.join("|")})` : escapedList[0];
  return {
    $regex: pattern,
    $options: "i"
  };
}

import { slugify } from "../utils/slugify.js";
import getPagination from "../utils/pagination.js";
import {
  parseCustomerCoordinates,
  getNearbySellerIdsForCustomer,
} from "../services/customerVisibilityService.js";
import {
  enqueueProductIndex,
  enqueueProductRemoval,
} from "../services/searchSyncService.js";
import { buildKey, getOrSet, getTTL, invalidate } from "../services/cacheService.js";
import { uploadToCloudinary } from "../services/mediaService.js";
import logger from "../services/logger.js";
import { resolveCategoryName, resolveSellerName, resolveWarehouseName } from "../services/entityNameCache.js";
import {
  PRODUCT_APPROVAL_STATUS,
  getProductApprovalConfig,
  getApprovedOrLegacyFilter,
  buildApprovalStatusFilter,
  normalizeProductModerationFields,
  sanitizeApprovalNote,
  resolveProductApprovalStatus,
} from "../services/productModerationService.js";
import { buildSearchRegex } from "../utils/regex.js";

// Warehouse margin fields: only the owning warehouse may read/write them.
const WAREHOUSE_ONLY_FIELDS = [
  "purchasePrice",
  "brandId",
  "marginType",
  "individualMargin",
  "appliedMargin",
  "marginSource",
];

// Variants carry their own margin data; drop it for customer-facing output / non-warehouse input.
function stripVariantMarginFields(variant) {
  const rest = { ...(variant || {}) };
  for (const field of ["purchasePrice", "marginType", "individualMargin", "appliedMargin", "marginSource"]) {
    delete rest[field];
  }
  return rest;
}

function stripWarehouseOnlyInput(payload) {
  for (const field of WAREHOUSE_ONLY_FIELDS) delete payload[field];
  if (Array.isArray(payload.variants)) {
    payload.variants = payload.variants.map((v) => {
      const rest = stripVariantMarginFields(v);
      return rest;
    });
  }
}

// Removes distributor purchase price + margin details from customer-facing output.
function stripWarehouseOnlyOutput(product) {
  if (!product) return product;
  const out = { ...product };
  for (const field of WAREHOUSE_ONLY_FIELDS) delete out[field];
  if (Array.isArray(out.variants)) {
    out.variants = out.variants.map((v) => {
      const rest = stripVariantMarginFields(v);
      return rest;
    });
  }
  return out;
}

// Phase 3 P3-5: when search term is reasonably specific and the env flag
// is enabled, prefer Mongo's `name + tags` text index over case-insensitive
// regex. Default OFF — keeps existing substring-search semantics so the
// behavior of the customer-facing search bar is unchanged unless explicitly
// opted in by ops.
function isProductTextSearchEnabled() {
  return (
    String(process.env.PRODUCT_SEARCH_USE_TEXT || "false").toLowerCase() === "true"
  );
}

function buildProductListKey(queryParams) {
  const sorted = Object.keys(queryParams)
    .sort()
    .reduce((acc, k) => {
      acc[k] = String(queryParams[k] ?? "").trim().toLowerCase();
      return acc;
    }, {});
  return buildKey("catalog", "productList", JSON.stringify(sorted));
}

function isCustomerVisibilityRequest(req) {
  const role = String(req.user?.role || "").toLowerCase();
  // Admin and seller should not be subject to location filtering
  return !role || (role !== "admin" && role !== "seller" && role !== "delivery");
}

function parseSellerIdFilters({ sellerId, sellerIds }) {
  if (typeof sellerIds === "string" && sellerIds.trim()) {
    return sellerIds
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
      .map(String);
  }

  if (sellerId) {
    return [String(sellerId)];
  }

  return [];
}

function makeProductSku(name, index = 1) {
  const prefix = String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 5) || "item";
  return `${prefix}-${String(index).padStart(3, "0")}`;
}

// Generates a Code128-safe, human-scannable barcode value.
// Format: <2-letter prefix><timestamp base36><3-digit random> e.g. "PD1D2K3F4G7X2"
function generateBarcode() {
  const timestampPart = Date.now().toString(36).toUpperCase();
  const randomPart = Math.floor(100 + Math.random() * 900).toString();
  return `PD${timestampPart}${randomPart}`;
}

function parseJsonIfString(value) {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed) return value;
  try {
    return JSON.parse(trimmed);
  } catch {
    return value;
  }
}

function normalizeUrl(value) {
  const normalized = String(value || "").trim();
  if (!/^https?:\/\//i.test(normalized)) return "";
  return normalized;
}

function parseImageList(input) {
  const candidate = parseJsonIfString(input);
  if (Array.isArray(candidate)) {
    return candidate.map((item) => normalizeUrl(item)).filter(Boolean);
  }
  if (typeof candidate === "string" && candidate.includes(",")) {
    return candidate
      .split(",")
      .map((item) => normalizeUrl(item))
      .filter(Boolean);
  }
  const single = normalizeUrl(candidate);
  return single ? [single] : [];
}

function applyMediaFields(productData) {
  const hasExplicitEmptyMainImage =
    Object.prototype.hasOwnProperty.call(productData, "mainImage") &&
    productData.mainImage === "";
  const explicitMainImage = normalizeUrl(productData.mainImage || productData.mainImageUrl);
  const galleryImages = parseImageList(productData.galleryImages);
  const genericImages = parseImageList(productData.images);

  const mergedGallery = [...galleryImages, ...genericImages].filter(Boolean);
  if (explicitMainImage) {
    productData.mainImage = explicitMainImage;
  } else if (mergedGallery.length > 0) {
    productData.mainImage = mergedGallery[0];
    mergedGallery.shift();
  } else if (hasExplicitEmptyMainImage) {
    productData.mainImage = "";
  } else {
    delete productData.mainImage;
  }

  if (mergedGallery.length > 0) {
    productData.galleryImages = mergedGallery;
  } else if (!Array.isArray(productData.galleryImages)) {
    productData.galleryImages = [];
  }
}

function mergeVariantImages(existingImages, uploadedEntries = []) {
  const merged = Array.isArray(existingImages) ? [...existingImages] : [];
  const legacyEntries = [];

  for (const entry of uploadedEntries) {
    if (entry && Number.isInteger(entry.imgIndex) && entry.imgIndex >= 0) {
      merged[entry.imgIndex] = entry.url;
    } else if (entry?.url) {
      legacyEntries.push(entry.url);
    }
  }

  return [...merged, ...legacyEntries]
    .map((item) => normalizeUrl(item))
    .filter(Boolean);
}

const RESTRICTED_MODERATION_FIELDS = [
  "approvalStatus",
  "approvalRequestedAt",
  "approvalReviewedAt",
  "approvalReviewedBy",
  "approvalNote",
  "lastSubmittedByRole",
];

function stripRestrictedModerationFields(payload = {}) {
  for (const field of RESTRICTED_MODERATION_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      delete payload[field];
    }
  }
}

function normalizeProductDocumentModeration(product) {
  if (!product) return product;
  return normalizeProductModerationFields(product);
}

function normalizeProductListModeration(items = []) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => normalizeProductDocumentModeration(item));
}

function buildSellerPendingModerationUpdate() {
  return {
    approvalStatus: PRODUCT_APPROVAL_STATUS.PENDING,
    approvalRequestedAt: new Date(),
    approvalReviewedAt: null,
    approvalReviewedBy: null,
    approvalNote: "",
    lastSubmittedByRole: "seller",
  };
}

function buildSellerApprovedModerationUpdate() {
  return {
    approvalStatus: PRODUCT_APPROVAL_STATUS.APPROVED,
    approvalRequestedAt: null,
    approvalReviewedAt: null,
    approvalReviewedBy: null,
    approvalNote: "",
    lastSubmittedByRole: "seller",
  };
}

function buildAdminApprovedModerationUpdate(adminId, note = "") {
  return {
    approvalStatus: PRODUCT_APPROVAL_STATUS.APPROVED,
    approvalRequestedAt: null,
    approvalReviewedAt: new Date(),
    approvalReviewedBy: adminId || null,
    approvalNote: sanitizeApprovalNote(note),
    lastSubmittedByRole: "admin",
  };
}

function buildAdminRejectedModerationUpdate(adminId, note = "") {
  return {
    approvalStatus: PRODUCT_APPROVAL_STATUS.REJECTED,
    approvalRequestedAt: null,
    approvalReviewedAt: new Date(),
    approvalReviewedBy: adminId || null,
    approvalNote: sanitizeApprovalNote(note),
    lastSubmittedByRole: "admin",
  };
}

/* ===============================
   GET ALL PRODUCTS (Public/Admin)
================================ */
export const getProducts = async (req, res) => {
  try {
    const {
      search,
      category,
      subcategory,
      header,
      status,
      approvalStatus,
      sellerId,
      featured,
      categoryId,
      subcategoryId,
      headerId,
      categoryIds,
      sellerIds,
      sort,
      lat,
      lng,
      minPrice,
      maxPrice,
      brand,
      inStockOnly,
      ids,
    } = req.query;
    const enforceRadius = isCustomerVisibilityRequest(req);

    const query = {};
    if (search) {
      const term = String(search).trim();
      if (term) {
        if (isProductTextSearchEnabled() && term.length >= 3) {
          query.$text = { $search: term };
        } else {
          const englishTerm = await translateToEnglish(term);
          const originalWords = term.split(/\s+/).filter(Boolean);
          const englishWords = englishTerm.split(/\s+/).filter(Boolean);
          const orClauses = [];

          if (originalWords.length > 0) {
            orClauses.push({
              $and: originalWords.map((word) => {
                const regex = buildSearchRegexWithSynonyms(word);
                return {
                  $or: [
                    { name: regex },
                    { tags: regex },
                    { description: regex }
                  ]
                };
              })
            });
          }

          if (englishWords.length > 0 && englishTerm.toLowerCase() !== term.toLowerCase()) {
            orClauses.push({
              $and: englishWords.map((word) => {
                const regex = buildSearchRegexWithSynonyms(word);
                return {
                  $or: [
                    { name: regex },
                    { tags: regex },
                    { description: regex }
                  ]
                };
              })
            });
          }

          if (orClauses.length > 1) {
            query.$or = orClauses;
          } else if (orClauses.length === 1) {
            Object.assign(query, orClauses[0]);
          }
        }
      }
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }

    if (brand) {
      query.brand = { $regex: new RegExp(brand, "i") };
    }

    if (inStockOnly === "true") {
      query.stock = { $gt: 0 };
    }

    // Support both field names for flexibility (backward compatibility)
    const finalHeaderId = header || headerId;
    const finalCategoryId = category || categoryId;
    const finalSubcategoryId = subcategory || subcategoryId;

    if (finalHeaderId && finalHeaderId !== "all") query.headerId = finalHeaderId;
    if (finalCategoryId && finalCategoryId !== "all") query.categoryId = finalCategoryId;
    if (finalSubcategoryId && finalSubcategoryId !== "all") query.subcategoryId = finalSubcategoryId;

    const requestedSellerIds = parseSellerIdFilters({ sellerId, sellerIds });
    const coords = parseCustomerCoordinates({ lat, lng });
    const shouldApplyLocationFilter = enforceRadius || coords.valid;
    if (enforceRadius && !coords.valid) {
      return handleResponse(
        res,
        400,
        "lat and lng are required for customer product visibility",
      );
    }
    if (shouldApplyLocationFilter) {
      const nearbySellerIds = await getNearbySellerIdsForCustomer(
        coords.lat,
        coords.lng,
      );

      const nearbySet = new Set(nearbySellerIds.map(String));
      const finalSellerIds = requestedSellerIds.length
        ? requestedSellerIds.filter((id) => nearbySet.has(String(id)))
        : nearbySellerIds;

      if (requestedSellerIds.length > 0) {
        // If specific sellers were requested but none are nearby, return empty
        if (!finalSellerIds.length) {
          return handleResponse(res, 200, "No products available in your area", {
            items: [],
            page: 1,
            limit: 24,
            total: 0,
            totalPages: 1,
          });
        }
        if (query.$or) {
          query.$and = query.$and || [];
          query.$and.push({ $or: query.$or });
          delete query.$or;
          query.$and.push({
            $or: [
              { sellerId: { $in: finalSellerIds } },
              { warehouseId: { $in: finalSellerIds } }
            ]
          });
        } else {
          query.$or = [
            { sellerId: { $in: finalSellerIds } },
            { warehouseId: { $in: finalSellerIds } }
          ];
        }
      } else {
        // Nearby sellers + warehouses only (monthly kits included via warehouseId)
        if (!finalSellerIds.length) {
          return handleResponse(res, 200, "No products available in your area", {
            items: [],
            page: 1,
            limit: 24,
            total: 0,
            totalPages: 1,
          });
        }
        if (query.$or) {
          query.$and = query.$and || [];
          query.$and.push({ $or: query.$or });
          delete query.$or;
          query.$and.push({
            $or: [
              { sellerId: { $in: finalSellerIds } },
              { warehouseId: { $in: finalSellerIds } },
            ]
          });
        } else {
          query.$or = [
            { sellerId: { $in: finalSellerIds } },
            { warehouseId: { $in: finalSellerIds } },
          ];
        }
      }
    }

    if (categoryIds && typeof categoryIds === "string") {
      const idsArr = categoryIds
        .split(",")
        .map((id) => id.trim())
        .filter((id) => id && id !== "all");
      if (idsArr.length) query.categoryId = { $in: idsArr };
    }
    if (ids && typeof ids === "string") {
      const parsedIds = ids
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);
      if (parsedIds.length) query._id = { $in: parsedIds };
    }
    // Multiple sellers: sellerIds=id1,id2 (or single sellerId)
    if (!enforceRadius && !query.sellerId) {
      if (sellerIds && typeof sellerIds === "string") {
        const ids = sellerIds
          .split(",")
          .map((id) => id.trim())
          .filter((id) => id && id !== "all");
        if (ids.length) query.sellerId = { $in: ids };
      } else if (sellerId) {
        query.sellerId = sellerId;
      }
    }

    if (featured !== undefined) query.isFeatured = featured === "true";

    let finalQuery = { ...query };
    if (enforceRadius) {
      finalQuery.status = "active";
      finalQuery = { $and: [finalQuery, getApprovedOrLegacyFilter()] };
    } else {
      if (status && status !== "all") {
        finalQuery.status = status;
      }
      if (approvalStatus && String(approvalStatus).trim().toLowerCase() !== "all") {
        const moderationFilter = buildApprovalStatusFilter(approvalStatus);
        if (Object.keys(moderationFilter).length > 0) {
          finalQuery = { $and: [finalQuery, moderationFilter] };
        }
      }
    }

    const { page, limit, skip } = getPagination(req, {
      defaultLimit: 24,
      maxLimit: 100,
    });

    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      "name-asc": { name: 1, createdAt: -1 },
      "name-desc": { name: -1, createdAt: -1 },
      "price-asc": { price: 1, createdAt: -1 },
      "price-desc": { price: -1, createdAt: -1 },
      "stock-asc": { stock: 1, createdAt: -1 },
      "stock-desc": { stock: -1, createdAt: -1 },
      "relevance": { stock: -1, createdAt: -1 },
      "popular": { rating: -1, createdAt: -1 },
      "discount": { salePrice: 1, price: -1 },
    };
    const sortQuery = sortMap[String(sort || "relevance").toLowerCase()] || sortMap.relevance;

    const fetchFn = async () => {
      const [rawProducts, total] = await Promise.all([
        Product.find(finalQuery)
          .select(
            "name slug description sku price salePrice stock brand weight shelfLife countryOfOrigin fssaiLicense mainImage galleryImages headerId categoryId subcategoryId sellerId warehouseId status approvalStatus approvalRequestedAt approvalReviewedAt approvalReviewedBy approvalNote lastSubmittedByRole isFeatured variants tags highlights showHighlights createdAt",
          )
          // No .populate() — names resolved via cache-backed entityNameCache
          .sort(sortQuery)
          .skip(skip)
          .limit(limit)
          .lean(),
        Product.countDocuments(finalQuery),
      ]);

      // Collect unique category IDs (headerId, categoryId, subcategoryId) and seller IDs
      const categoryIdSet = new Set();
      const sellerIdSet = new Set();
      const warehouseIdSet = new Set();
      for (const p of rawProducts) {
        if (p.headerId) categoryIdSet.add(String(p.headerId));
        if (p.categoryId) categoryIdSet.add(String(p.categoryId));
        if (p.subcategoryId) categoryIdSet.add(String(p.subcategoryId));
        if (p.sellerId) sellerIdSet.add(String(p.sellerId));
        if (p.warehouseId) warehouseIdSet.add(String(p.warehouseId));
      }

      // Resolve names in parallel via cache-backed service
      const [categoryEntries, sellerEntries, warehouseEntries] = await Promise.all([
        Promise.all(
          [...categoryIdSet].map(async (id) => [id, await resolveCategoryName(id)]),
        ),
        Promise.all(
          [...sellerIdSet].map(async (id) => [id, await resolveSellerName(id)]),
        ),
        Promise.all(
          [...warehouseIdSet].map(async (id) => [id, await resolveWarehouseName(id)]),
        ),
      ]);

      const nameMap = Object.fromEntries([...categoryEntries, ...sellerEntries, ...warehouseEntries]);

      // Enrich products to match the shape previously returned by .populate()
      const products = rawProducts.map((p) => ({
        ...p,
        headerId: p.headerId
          ? { _id: p.headerId, name: nameMap[String(p.headerId)] ?? null }
          : null,
        categoryId: p.categoryId
          ? { _id: p.categoryId, name: nameMap[String(p.categoryId)] ?? null }
          : null,
        subcategoryId: p.subcategoryId
          ? { _id: p.subcategoryId, name: nameMap[String(p.subcategoryId)] ?? null }
          : null,
        sellerId: p.sellerId
          ? { _id: p.sellerId, shopName: nameMap[String(p.sellerId)] ?? null }
          : null,
        warehouseId: p.warehouseId
          ? { _id: p.warehouseId, name: nameMap[String(p.warehouseId)] ?? null }
          : null,
      }));

      return {
        items: normalizeProductListModeration(products).map(stripWarehouseOnlyOutput),
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      };
    };

    const role = String(req.user?.role || "").toLowerCase();
    const shouldCache = !role || (role !== "admin" && role !== "seller");

    const result = shouldCache
      ? await getOrSet(buildProductListKey(req.query), fetchFn, getTTL("productList"))
      : await fetchFn();

    return handleResponse(res, 200, "Products fetched successfully", result);
  } catch (error) {
    return handleResponse(res, 500, error.message);
  }
};

/* ===============================
   GET SELLER PRODUCTS
================================ */
export const getSellerProducts = async (req, res) => {
  try {
    const sellerId = req.user.id;
    const { stockStatus, sort, approvalStatus, search, category, status, minPrice, maxPrice } = req.query;
    const { page, limit, skip } = getPagination(req, {
      defaultLimit: 20,
      maxLimit: 100,
    });

    const role = String(req.user?.role || "").toLowerCase();
    const baseSellerQuery = role === "warehouse" ? { warehouseId: sellerId } : { sellerId };
    const query = { ...baseSellerQuery };
    
    if (search && String(search).trim()) {
      const safe = buildSearchRegex(String(search).trim(), { anchored: false });
      query.$or = [
        { name: safe },
        { sku: safe },
        { barcode: safe },
      ];
    }
    
    if (category && category !== "all") {
      query.$or = [
        ...(query.$or || []),
        { categoryId: category },
        { headerId: category },
        { subcategoryId: category }
      ];
      // If we already had an $or from search, we actually need $and
      if (search && String(search).trim()) {
         const searchOr = query.$or.splice(0, 3);
         const categoryOr = query.$or.splice(0, 3);
         query.$and = [ { $or: searchOr }, { $or: categoryOr } ];
         delete query.$or;
      }
    }
    
    if (status && status !== "all") {
       if (status === "active") query.status = "active";
       // 'low stock' etc handled via stockStatus or passed in directly
    }

    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }

    if (stockStatus === "in") {
      query.stock = { $gt: 0 };
    } else if (stockStatus === "out" || Number(req.query.stock) === 0) {
      query.stock = 0;
    }

    if (approvalStatus && String(approvalStatus).trim().toLowerCase() !== "all") {
      const approvalFilter = buildApprovalStatusFilter(approvalStatus);
      if (Object.keys(approvalFilter).length > 0) {
        Object.assign(query, approvalFilter);
      }
    }

    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      "name-asc": { name: 1, createdAt: -1 },
      "name-desc": { name: -1, createdAt: -1 },
      "price-asc": { price: 1, createdAt: -1 },
      "price-desc": { price: -1, createdAt: -1 },
      "stock-asc": { stock: 1, createdAt: -1 },
      "stock-desc": { stock: -1, createdAt: -1 },
    };
    const sortQuery = sortMap[String(sort || "newest").toLowerCase()] || sortMap.newest;

    const [
      products,
      total,
      totalAll,
      activeCount,
      lowStockCount,
      outOfStockCount,
      pendingCount,
      approvedCount,
      rejectedCount,
    ] = await Promise.all([
      Product.find(query)
        .select(
          "name slug description sku barcode rackId price salePrice purchasePrice brandId marginType individualMargin appliedMargin marginSource stock lowStockAlert brand weight shelfLife countryOfOrigin fssaiLicense mainImage galleryImages headerId categoryId subcategoryId sellerId warehouseId status approvalStatus approvalRequestedAt approvalReviewedAt approvalReviewedBy approvalNote lastSubmittedByRole isFeatured variants tags highlights showHighlights createdAt",
        )
        .populate("headerId", "name")
        .populate("categoryId", "name")
        .populate("subcategoryId", "name")
        .populate("sellerId", "shopName")
        .populate("warehouseId", "name")
        .populate("rackId", "rackCode name")
        .sort(sortQuery)
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(query),
      Product.countDocuments(baseSellerQuery),
      Product.countDocuments({ ...baseSellerQuery, status: "active" }),
      Product.countDocuments({
        ...baseSellerQuery,
        $expr: {
          $and: [
            {
              $gt: [
                {
                  $convert: {
                    input: "$stock",
                    to: "double",
                    onError: 0,
                    onNull: 0,
                  },
                },
                0,
              ],
            },
            {
              $lte: [
                {
                  $convert: {
                    input: "$stock",
                    to: "double",
                    onError: 0,
                    onNull: 0,
                  },
                },
                {
                  $let: {
                    vars: {
                      rawThreshold: {
                        $convert: {
                          input: "$lowStockAlert",
                          to: "double",
                          onError: 0,
                          onNull: 0,
                        },
                      },
                    },
                    in: {
                      $cond: [{ $gt: ["$$rawThreshold", 0] }, "$$rawThreshold", 5],
                    },
                  },
                },
              ],
            },
          ],
        },
      }),
      Product.countDocuments({ ...baseSellerQuery, stock: 0 }),
      Product.countDocuments({
        ...baseSellerQuery,
        approvalStatus: PRODUCT_APPROVAL_STATUS.PENDING,
      }),
      Product.countDocuments({
        ...baseSellerQuery,
        $and: [
          { ...baseSellerQuery },
          buildApprovalStatusFilter(PRODUCT_APPROVAL_STATUS.APPROVED),
        ],
      }),
      Product.countDocuments({
        ...baseSellerQuery,
        approvalStatus: PRODUCT_APPROVAL_STATUS.REJECTED,
      }),
    ]);

    return handleResponse(res, 200, "Seller products fetched", {
      items: normalizeProductListModeration(products),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      summary: {
        total: totalAll,
        active: activeCount,
        lowStock: lowStockCount,
        outOfStock: outOfStockCount,
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
      },
    });
  } catch (error) {
    return handleResponse(res, 500, error.message);
  }
};

/* ===============================
   CREATE PRODUCT
================================ */
export const createProduct = async (req, res) => {
  try {
    const role = String(req.user?.role || "").toLowerCase();
    const productData = { ...req.body };
    stripRestrictedModerationFields(productData);

    if (role === "admin") {
      if (!productData.sellerId) {
        return handleResponse(res, 400, "sellerId is required for admin-created products");
      }
    } else if (role === "warehouse") {
      productData.warehouseId = req.user.id;
    } else {
      productData.sellerId = req.user.id;
    }

    // Handle multipart files (mainImage, image, galleryImages, and variantImage_*)
    const files = req.files || [];
    const variantImagesMap = {};
    let uploadedMainImage = null;
    const uploadedGalleryImages = [];

    if (files.length > 0) {
      for (const file of files) {
        try {
          if (file.fieldname.startsWith("variantImage_")) {
            // expected format: variantImage_{variantIndex}_{imageIndex} or variantImage_{variantIndex}
            const parts = file.fieldname.split("_");
            const vIndex = parts[1];
            const imgIndex = parts.length >= 3 && /^\d+$/.test(parts[2]) ? Number(parts[2]) : null;
            
            const url = await uploadToCloudinary(file.buffer, "products/variants", {
              mimeType: file.mimetype,
              resourceType: "image",
              originalName: file.originalname,
            });
            
            if (!variantImagesMap[vIndex]) {
              variantImagesMap[vIndex] = [];
            }
            variantImagesMap[vIndex].push({ imgIndex, url });
          } else if (file.fieldname === "mainImage" || file.fieldname === "image") {
            uploadedMainImage = await uploadToCloudinary(file.buffer, "products", {
              mimeType: file.mimetype,
              resourceType: "image",
              originalName: file.originalname,
            });
          } else if (file.fieldname === "galleryImages" || file.fieldname.startsWith("galleryImage_")) {
            const url = await uploadToCloudinary(file.buffer, "products/gallery", {
              mimeType: file.mimetype,
              resourceType: "image",
              originalName: file.originalname,
            });
            uploadedGalleryImages.push(url);
          }
        } catch (err) {
          logger.error("Cloudinary upload failed", {
            scope: "createProduct",
            error: err,
          });
        }
      }
    }

    if (uploadedMainImage) {
      productData.mainImage = uploadedMainImage;
    }
    if (uploadedGalleryImages.length > 0) {
      productData.galleryImages = [
        ...(Array.isArray(productData.galleryImages) ? productData.galleryImages : []),
        ...uploadedGalleryImages,
      ];
    }

    // Parse JSON fields if they come as strings from FormData
    if (typeof productData.variants === "string") {
      try {
        productData.variants = JSON.parse(productData.variants);
      } catch (e) {
        logger.error("Failed to parse variants JSON", {
          scope: "createProduct",
          error: e,
        });
        productData.variants = [];
      }
    }

    if (Array.isArray(productData.variants)) {
      productData.variants = productData.variants.map((v, idx) => {
        const baseImages = Array.isArray(v.images)
          ? v.images
          : typeof v.image === "string" && v.image
            ? [v.image]
            : [];
        v.images = mergeVariantImages(baseImages, variantImagesMap[idx] || []);

        // Auto-populate product-level mainImage and galleryImages from the first variant if not explicitly uploaded
        if (idx === 0 && v.images.length > 0 && !productData.mainImage) {
          productData.mainImage = v.images[0];
          if (v.images.length > 1 && (!productData.galleryImages || productData.galleryImages.length === 0)) {
            productData.galleryImages = v.images.slice(1);
          }
        }
        return v;
      });
    }

    if (typeof productData.tags === "string" && productData.tags.startsWith("[")) {
      try {
        productData.tags = JSON.parse(productData.tags);
      } catch (e) {
        // Not JSON, keep as is
      }
    }
    if (typeof productData.highlights === "string") {
      try {
        productData.highlights = JSON.parse(productData.highlights);
      } catch (e) {
        // Not JSON
      }
    }

    if (!productData.name) {
      return handleResponse(res, 400, "Product name is required");
    }

    // Auto-generate slug
    if (!productData.slug || productData.slug.trim() === "") {
      productData.slug = slugify(productData.name);
    } else {
      productData.slug = slugify(productData.slug);
    }

    productData.description =
      typeof productData.description === "string"
        ? productData.description.trim()
        : productData.description || "";

    // Auto-generate product SKU if missing
    if (!productData.sku || String(productData.sku).trim() === "") {
      productData.sku = makeProductSku(productData.name, 1);
    }

    // Auto-generate barcode if missing
    if (!productData.barcode || String(productData.barcode).trim() === "") {
      productData.barcode = generateBarcode();
    } else {
      productData.barcode = String(productData.barcode).trim().toUpperCase();
    }

    // Rack location is optional — avoid CastError on empty string
    if (!productData.rackId || String(productData.rackId).trim() === "") {
      delete productData.rackId;
    }

    applyMediaFields(productData);

    // Handle tags if string
    if (typeof productData.tags === "string") {
      productData.tags = productData.tags.split(",").map((tag) => tag.trim());
    }

    if (Array.isArray(productData.variants)) {
      productData.variants = productData.variants.map((variant, idx) => ({
        ...variant,
        sku:
          variant?.sku && String(variant.sku).trim()
            ? variant.sku
            : makeProductSku(productData.name, idx + 1),
      }));
    }

    if (role === "warehouse") {
      // Selling price = distributor purchase price + resolved margin (server-authoritative)
      await applyMarginPricing(productData, req.user.id);
    } else {
      stripWarehouseOnlyInput(productData);
    }

    let moderationUpdate = {};
    let successMessage = "Product created successfully";

    if (role === "admin") {
      moderationUpdate = buildAdminApprovedModerationUpdate(req.user?.id || null);
    } else {
      const approvalConfig = await getProductApprovalConfig();
      if (approvalConfig.sellerCreateRequiresApproval) {
        moderationUpdate = buildSellerPendingModerationUpdate();
        successMessage = "Product submitted for admin approval";
      } else {
        moderationUpdate = buildSellerApprovedModerationUpdate();
      }
    }
    Object.assign(productData, moderationUpdate);

    const product = await Product.create(productData);

    if (product && product._id) {
      // Enqueue search indexing asynchronously
      await enqueueProductIndex(product._id.toString());
      await invalidate(`cache:catalog:product:${product._id.toString()}`);
    }

    try {
      await invalidate(buildKey("catalog", "productList", "*"));
      await invalidate(buildKey("catalog", "categories", "*"));
      await invalidate("cache:offersections:public:*");
    } catch (cacheErr) {
      logger.error("Cache invalidation error", {
        scope: "createProduct",
        error: cacheErr,
      });
    }

    return handleResponse(
      res,
      201,
      successMessage,
      normalizeProductDocumentModeration(product?.toObject?.() || product),
    );
  } catch (error) {
    if (error instanceof MarginError) {
      return handleResponse(res, 400, error.message);
    }
    logger.error("Create Product Error", { scope: "createProduct", error });
    if (error.code === 11000) {
      return handleResponse(res, 400, "Slug or SKU already exists");
    }
    return handleResponse(res, 500, error.message);
  }
};

/* ===============================
   UPDATE PRODUCT
================================ */
export const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const sellerId = req.user.id;
    const role = String(req.user.role || "").toLowerCase();
    const productData = { ...req.body };
    stripRestrictedModerationFields(productData);
    if (Object.prototype.hasOwnProperty.call(productData, "sellerId")) {
      delete productData.sellerId;
    }

    // Admin bypasses sellerId check
    const query = role === "admin" ? { _id: id } : role === "warehouse" ? { _id: id, warehouseId: sellerId } : { _id: id, sellerId };
    const product = await Product.findOne(query);

    if (!product) {
      return handleResponse(res, 404, "Product not found or unauthorized");
    }

    // Handle multipart files (mainImage, image, galleryImages, and variantImage_*)
    const files = req.files || [];
    const variantImagesMap = {};
    let uploadedMainImage = null;
    const uploadedGalleryImages = [];
    const hasBodyMainImage =
      Object.prototype.hasOwnProperty.call(req.body || {}, "mainImage") ||
      Object.prototype.hasOwnProperty.call(req.body || {}, "mainImageUrl");
    const hasBodyGalleryImages =
      Object.prototype.hasOwnProperty.call(req.body || {}, "galleryImages") ||
      Object.prototype.hasOwnProperty.call(req.body || {}, "images");
    const oldFirstVariantImages = Array.isArray(product.variants?.[0]?.images)
      ? product.variants[0].images.map((u) => normalizeUrl(u)).filter(Boolean)
      : [];

    if (files.length > 0) {
      for (const file of files) {
        try {
          if (file.fieldname.startsWith("variantImage_")) {
            // expected format: variantImage_{variantIndex}_{imageIndex} or variantImage_{variantIndex}
            const parts = file.fieldname.split("_");
            const vIndex = parts[1];
            const imgIndex = parts.length >= 3 && /^\d+$/.test(parts[2]) ? Number(parts[2]) : null;
            
            const url = await uploadToCloudinary(file.buffer, "products/variants", {
              mimeType: file.mimetype,
              resourceType: "image",
              originalName: file.originalname,
            });
            
            if (!variantImagesMap[vIndex]) {
              variantImagesMap[vIndex] = [];
            }
            variantImagesMap[vIndex].push({ imgIndex, url });
          } else if (file.fieldname === "mainImage" || file.fieldname === "image") {
            uploadedMainImage = await uploadToCloudinary(file.buffer, "products", {
              mimeType: file.mimetype,
              resourceType: "image",
              originalName: file.originalname,
            });
          } else if (file.fieldname === "galleryImages" || file.fieldname.startsWith("galleryImage_")) {
            const url = await uploadToCloudinary(file.buffer, "products/gallery", {
              mimeType: file.mimetype,
              resourceType: "image",
              originalName: file.originalname,
            });
            uploadedGalleryImages.push(url);
          }
        } catch (err) {
          logger.error("Cloudinary upload failed during update", {
            scope: "updateProduct",
            error: err,
          });
        }
      }
    }

    if (uploadedMainImage) {
      productData.mainImage = uploadedMainImage;
    }
    if (uploadedGalleryImages.length > 0) {
      productData.galleryImages = [
        ...(Array.isArray(productData.galleryImages) ? productData.galleryImages : (product.galleryImages || [])),
        ...uploadedGalleryImages,
      ];
    }

    // Parse JSON fields
    if (typeof productData.variants === "string") {
      try {
        productData.variants = JSON.parse(productData.variants);
      } catch (e) {
        logger.error("Failed to parse variants JSON during update", {
          scope: "updateProduct",
          error: e,
        });
        productData.variants = product.variants || [];
      }
    }

    const hadExplicitMainImage = Boolean(uploadedMainImage) || hasBodyMainImage;
    const hadExplicitGalleryImages = uploadedGalleryImages.length > 0 || hasBodyGalleryImages;

    if (Array.isArray(productData.variants)) {
      productData.variants = productData.variants.map((v, idx) => {
        const baseImages = Array.isArray(v.images)
          ? v.images
          : typeof v.image === "string" && v.image
            ? [v.image]
            : product.variants?.[idx]?.images || [];

        v.images = mergeVariantImages(baseImages, variantImagesMap[idx] || []);
        
        // Keep product-level mainImage/galleryImages in sync with the first variant when images aren't sent separately
        if (idx === 0 && !hadExplicitMainImage) {
          const oldMainUrl = normalizeUrl(product.mainImage);
          const mainCameFromFirstVariant =
            !oldMainUrl || oldFirstVariantImages.includes(oldMainUrl);

          if (role === "warehouse" || mainCameFromFirstVariant) {
            if (v.images.length > 0) {
              productData.mainImage = v.images[0];
              if (!hadExplicitGalleryImages) {
                productData.galleryImages = v.images.slice(1);
              }
            } else {
              productData.mainImage = "";
              if (!hadExplicitGalleryImages) {
                productData.galleryImages = [];
              }
            }
          }
        }
        
        return v;
      });
    }

    if (typeof productData.tags === "string" && productData.tags.startsWith("[")) {
      try {
        productData.tags = JSON.parse(productData.tags);
      } catch (e) {
        // Not JSON, keep as is
      }
    }
    if (typeof productData.highlights === "string") {
      try {
        productData.highlights = JSON.parse(productData.highlights);
      } catch (e) {
        // Not JSON
      }
    }

    if (productData.name) {
      if (!productData.slug || productData.slug.trim() === "") {
        productData.slug = slugify(productData.name);
      } else {
        productData.slug = slugify(productData.slug);
      }
    }

    if (productData.description !== undefined) {
      productData.description =
        typeof productData.description === "string"
          ? productData.description.trim()
          : productData.description || "";
    }

    const skuBaseName = productData.name || product.name;
    if (!productData.sku || String(productData.sku).trim() === "") {
      productData.sku = product.sku || makeProductSku(skuBaseName, 1);
    }

    if (!productData.barcode || String(productData.barcode).trim() === "") {
      productData.barcode = product.barcode || generateBarcode();
    } else {
      productData.barcode = String(productData.barcode).trim().toUpperCase();
    }

    if (Object.prototype.hasOwnProperty.call(productData, "rackId") && !String(productData.rackId || "").trim()) {
      productData.rackId = null;
    }

    if (productData.mainImage === undefined && product.mainImage) {
      productData.mainImage = product.mainImage;
    }

    applyMediaFields(productData);

    if (typeof productData.tags === "string") {
      productData.tags = productData.tags.split(",").map((tag) => tag.trim());
    }

    if (typeof productData.variants === "string") {
      try {
        productData.variants = JSON.parse(productData.variants);
      } catch (e) {
        // keep existing if invalid?
      }
    }

    if (Array.isArray(productData.variants)) {
      productData.variants = productData.variants.map((variant, idx) => ({
        ...variant,
        sku:
          variant?.sku && String(variant.sku).trim()
            ? variant.sku
            : makeProductSku(skuBaseName, idx + 1),
      }));
    }

    if (role === "warehouse") {
      await applyMarginPricing(productData, sellerId, product);
    } else {
      stripWarehouseOnlyInput(productData);
    }

    let moderationUpdate = {};
    let successMessage = "Product updated successfully";

    if (role === "admin") {
      moderationUpdate = buildAdminApprovedModerationUpdate(req.user?.id || null);
    } else {
      const approvalConfig = await getProductApprovalConfig();
      if (approvalConfig.sellerEditRequiresApproval) {
        moderationUpdate = buildSellerPendingModerationUpdate();
        successMessage = "Product changes submitted for admin approval";
      } else {
        moderationUpdate = buildSellerApprovedModerationUpdate();
      }
    }
    Object.assign(productData, moderationUpdate);

    const updatedProduct = await Product.findByIdAndUpdate(
      id,
      { $set: productData },
      { new: true, runValidators: true },
    );

    // Enqueue search indexing asynchronously
    await enqueueProductIndex(id);
    await invalidate(`cache:catalog:product:${id}`);

    try {
      await invalidate(buildKey("catalog", "productList", "*"));
      await invalidate(buildKey("catalog", "categories", "*"));
      await invalidate("cache:offersections:public:*");
    } catch (cacheErr) {
      logger.error("Cache invalidation error", {
        scope: "updateProduct",
        error: cacheErr,
      });
    }

    return handleResponse(
      res,
      200,
      successMessage,
      normalizeProductDocumentModeration(updatedProduct?.toObject?.() || updatedProduct),
    );
  } catch (error) {
    if (error instanceof MarginError) {
      return handleResponse(res, 400, error.message);
    }
    logger.error("Update Product Error", { scope: "updateProduct", error });
    if (error.name === "ValidationError") {
      return handleResponse(
        res,
        400,
        Object.values(error.errors)
          .map((e) => e.message)
          .join(", "),
      );
    }
    if (error.name === "CastError") {
      return handleResponse(res, 400, `Invalid ${error.path}: ${error.value}`);
    }
    if (error.code === 11000) {
      return handleResponse(res, 400, "Slug or SKU already exists");
    }
    return handleResponse(res, 500, error.message);
  }
};

/* ===============================
   DELETE PRODUCT
================================ */
export const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const sellerId = req.user.id;
    const role = req.user.role;

    const query = role === "admin" ? { _id: id } : role === "warehouse" ? { _id: id, warehouseId: sellerId } : { _id: id, sellerId };
    const product = await Product.findOneAndDelete(query);

    if (!product) {
      return handleResponse(res, 404, "Product not found or unauthorized");
    }

    // Enqueue search index removal asynchronously
    await enqueueProductRemoval(id);
    await invalidate(`cache:catalog:product:${id}`);

    try {
      await invalidate(buildKey("catalog", "productList", "*"));
      await invalidate(buildKey("catalog", "categories", "*"));
      await invalidate("cache:offersections:public:*");
    } catch (cacheErr) {
      logger.error("Cache invalidation error", {
        scope: "deleteProduct",
        error: cacheErr,
      });
    }

    return handleResponse(res, 200, "Product deleted successfully");
  } catch (error) {
    return handleResponse(res, 500, error.message);
  }
};

/* ===============================
   GET SINGLE PRODUCT
================================ */
export const getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(id);
    const enforceRadius = isCustomerVisibilityRequest(req);

    let nearbySellerSet = null;
    const coords = parseCustomerCoordinates(req.query || {});
    if (enforceRadius) {
      if (!coords.valid) {
        return handleResponse(
          res,
          400,
          "lat and lng are required for customer product visibility",
        );
      }
      const nearbySellerIds = await getNearbySellerIdsForCustomer(
        coords.lat,
        coords.lng,
      );
      nearbySellerSet = new Set(nearbySellerIds.map(String));
    }

    const cacheKey = buildKey("catalog", "product", id);
    const product = await getOrSet(
      cacheKey,
      async () => {
        const query = isObjectId ? { _id: id } : { slug: id };
        return Product.findOne(query)
          .select(
            "name slug description sku price salePrice purchasePrice brandId marginType individualMargin appliedMargin marginSource stock lowStockAlert brand weight shelfLife countryOfOrigin fssaiLicense mainImage galleryImages headerId categoryId subcategoryId sellerId warehouseId isMonthlyKit status approvalStatus approvalRequestedAt approvalReviewedAt approvalReviewedBy approvalNote lastSubmittedByRole isFeatured variants tags highlights showHighlights createdAt",
          )
          .populate("headerId", "name")
          .populate("categoryId", "name")
          .populate("subcategoryId", "name")
          .populate("sellerId", "shopName")
          .populate("warehouseId", "name")
          .lean();
      },
      getTTL("product"),
    );

    if (!product) {
      return handleResponse(res, 404, "Product not found");
    }

    if (enforceRadius) {
      const approvalState = resolveProductApprovalStatus(product);
      if (product.status !== "active" || approvalState !== PRODUCT_APPROVAL_STATUS.APPROVED) {
        return handleResponse(res, 404, "Product not found");
      }
    }

    if (enforceRadius) {
      let sellerIdForProduct = product?.sellerId?._id
        ? String(product.sellerId._id)
        : product?.sellerId
          ? String(product.sellerId)
          : null;
      let warehouseIdForProduct = product?.warehouseId?._id
        ? String(product.warehouseId._id)
        : product?.warehouseId
          ? String(product.warehouseId)
          : null;

      if (
        (!sellerIdForProduct || sellerIdForProduct === "null") &&
        (!warehouseIdForProduct || warehouseIdForProduct === "null")
      ) {
        const rawProduct = await Product.findOne(isObjectId ? { _id: id } : { slug: id })
          .select("sellerId warehouseId")
          .lean();
        if (rawProduct?.sellerId) sellerIdForProduct = String(rawProduct.sellerId);
        if (rawProduct?.warehouseId) warehouseIdForProduct = String(rawProduct.warehouseId);
      }

      const fulfillmentId = sellerIdForProduct || warehouseIdForProduct;
      if (!nearbySellerSet || !fulfillmentId || !nearbySellerSet.has(String(fulfillmentId))) {
        return handleResponse(res, 404, "Product not available in your area");
      }
    }

    const requesterRole = String(req.user?.role || "").toLowerCase();
    const productWarehouseId = String(product?.warehouseId?._id || product?.warehouseId || "");
    const isOwnerWarehouse =
      requesterRole === "warehouse" && productWarehouseId && productWarehouseId === String(req.user.id);
    const normalized = normalizeProductDocumentModeration(product);
    const payload =
      isOwnerWarehouse || requesterRole === "admin" ? normalized : stripWarehouseOnlyOutput(normalized);

    if (req.user) {
      const userId = req.user.id;
      const purchase = await Order.findOne({
        customer: userId,
        "items.product": product._id,
        $or: [
          { orderStatus: { $regex: /^delivered$/i } },
          { status: { $regex: /^delivered$/i } }
        ]
      });
      payload.hasPurchased = !!purchase;

      const existingReview = await Review.findOne({
        userId,
        productId: id
      });
      payload.hasReviewed = !!existingReview;
    }

    return handleResponse(
      res,
      200,
      "Product details fetched",
      payload,
    );
  } catch (error) {
    return handleResponse(res, 500, error.message);
  }
};

/* ===============================
   ADMIN MODERATION LIST
================================ */
export const getModerationProducts = async (req, res) => {
  try {
    const {
      approvalStatus = "all",
      status = "all",
      search = "",
      sellerId,
      category,
      categoryId,
      subcategory,
      subcategoryId,
      header,
      headerId,
      sort = "newest",
    } = req.query;
    const { page, limit, skip } = getPagination(req, {
      defaultLimit: 25,
      maxLimit: 100,
    });

    const baseQuery = {};
    if (status && status !== "all") {
      baseQuery.status = status;
    }
    if (sellerId && sellerId !== "all") {
      baseQuery.sellerId = sellerId;
    }

    const finalHeaderId = header || headerId;
    const finalCategoryId = category || categoryId;
    const finalSubcategoryId = subcategory || subcategoryId;
    if (finalHeaderId && finalHeaderId !== "all") {
      baseQuery.headerId = finalHeaderId;
    }
    if (finalCategoryId && finalCategoryId !== "all") {
      baseQuery.categoryId = finalCategoryId;
    }
    if (finalSubcategoryId && finalSubcategoryId !== "all") {
      baseQuery.subcategoryId = finalSubcategoryId;
    }

    if (search && String(search).trim()) {
      const term = String(search).trim();
      if (isProductTextSearchEnabled() && term.length >= 3) {
        baseQuery.$text = { $search: term };
      } else {
        // P3-5: same substring semantics, now safely escaped.
        const safe = buildSearchRegex(term, { anchored: false });
        baseQuery.$or = [
          { name: safe },
          { slug: safe },
          { sku: safe },
        ];
      }
    }

    let moderatedQuery = { ...baseQuery };
    const approvalFilter = buildApprovalStatusFilter(approvalStatus);
    if (Object.keys(approvalFilter).length > 0) {
      moderatedQuery = { $and: [moderatedQuery, approvalFilter] };
    }

    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      "name-asc": { name: 1, createdAt: -1 },
      "name-desc": { name: -1, createdAt: -1 },
      "price-asc": { price: 1, createdAt: -1 },
      "price-desc": { price: -1, createdAt: -1 },
    };
    const sortQuery = sortMap[String(sort || "newest").toLowerCase()] || sortMap.newest;

    const [items, total, allCount, pendingCount, approvedCount, rejectedCount] =
      await Promise.all([
        Product.find(moderatedQuery)
          .select(
            "name slug description sku price salePrice stock lowStockAlert brand weight shelfLife countryOfOrigin fssaiLicense mainImage galleryImages headerId categoryId subcategoryId sellerId status approvalStatus approvalRequestedAt approvalReviewedAt approvalReviewedBy approvalNote lastSubmittedByRole isFeatured variants tags highlights showHighlights createdAt",
          )
          .populate("headerId", "name")
          .populate("categoryId", "name")
          .populate("subcategoryId", "name")
          .populate("sellerId", "shopName name")
          .populate("warehouseId", "name")
          .populate("approvalReviewedBy", "name email")
          .sort(sortQuery)
          .skip(skip)
          .limit(limit)
          .lean(),
        Product.countDocuments(moderatedQuery),
        Product.countDocuments(baseQuery),
        Product.countDocuments({
          ...baseQuery,
          approvalStatus: PRODUCT_APPROVAL_STATUS.PENDING,
        }),
        Product.countDocuments({
          $and: [
            { ...baseQuery },
            buildApprovalStatusFilter(PRODUCT_APPROVAL_STATUS.APPROVED),
          ],
        }),
        Product.countDocuments({
          ...baseQuery,
          approvalStatus: PRODUCT_APPROVAL_STATUS.REJECTED,
        }),
      ]);

    return handleResponse(res, 200, "Moderation products fetched", {
      items: normalizeProductListModeration(items),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      counts: {
        all: allCount,
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
      },
    });
  } catch (error) {
    return handleResponse(res, 500, error.message);
  }
};

/* ===============================
   ADMIN MODERATION ACTIONS
================================ */
export const approveProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const note = req.body?.approvalNote ?? req.body?.note ?? "";
    const moderationUpdate = buildAdminApprovedModerationUpdate(
      req.user?.id || null,
      note,
    );

    const updated = await Product.findByIdAndUpdate(
      id,
      { $set: moderationUpdate },
      { new: true, runValidators: true },
    )
      .populate("headerId", "name")
      .populate("categoryId", "name")
      .populate("subcategoryId", "name")
      .populate("sellerId", "shopName name")
      .populate("warehouseId", "name")
      .populate("approvalReviewedBy", "name email");

    if (!updated) {
      return handleResponse(res, 404, "Product not found");
    }

    await enqueueProductIndex(id);
    await invalidate(`cache:catalog:product:${id}`);
    await invalidate(buildKey("catalog", "productList", "*"));
    await invalidate("cache:offersections:public:*");

    return handleResponse(
      res,
      200,
      "Product approved successfully",
      normalizeProductDocumentModeration(updated?.toObject?.() || updated),
    );
  } catch (error) {
    return handleResponse(res, 500, error.message);
  }
};

export const rejectProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const note = req.body?.approvalNote ?? req.body?.note ?? "";
    const moderationUpdate = buildAdminRejectedModerationUpdate(
      req.user?.id || null,
      note,
    );

    const updated = await Product.findByIdAndUpdate(
      id,
      { $set: moderationUpdate },
      { new: true, runValidators: true },
    )
      .populate("headerId", "name")
      .populate("categoryId", "name")
      .populate("subcategoryId", "name")
      .populate("sellerId", "shopName name")
      .populate("warehouseId", "name")
      .populate("approvalReviewedBy", "name email");

    if (!updated) {
      return handleResponse(res, 404, "Product not found");
    }

    await enqueueProductIndex(id);
    await invalidate(`cache:catalog:product:${id}`);
    await invalidate(buildKey("catalog", "productList", "*"));
    await invalidate("cache:offersections:public:*");

    return handleResponse(
      res,
      200,
      "Product rejected successfully",
      normalizeProductDocumentModeration(updated?.toObject?.() || updated),
    );
  } catch (error) {
    return handleResponse(res, 500, error.message);
  }
};

export const getSearchSuggestions = async (req, res) => {
  try {
    const { search, lat, lng } = req.query;
    if (!search || search.trim().length < 2) {
      return handleResponse(res, 200, "Success", { products: [], categories: [], brands: [] });
    }

    const enforceRadius = isCustomerVisibilityRequest(req);
    const coords = parseCustomerCoordinates({ lat, lng });
    
    let baseProductQuery = { status: "active" };
    
    if (enforceRadius) {
      if (!coords.valid) {
        return handleResponse(res, 200, "Success", { products: [], categories: [], brands: [] });
      }
      
      const nearbySellerIds = await getNearbySellerIdsForCustomer(coords.lat, coords.lng);
      if (!nearbySellerIds.length) {
        return handleResponse(res, 200, "Success", { products: [], categories: [], brands: [] });
      }
      
      if (baseProductQuery.$or) {
        baseProductQuery.$and = baseProductQuery.$and || [];
        baseProductQuery.$and.push({ $or: baseProductQuery.$or });
        delete baseProductQuery.$or;
        baseProductQuery.$and.push({
          $or: [
            { sellerId: { $in: nearbySellerIds } },
            { warehouseId: { $in: nearbySellerIds } }
          ]
        });
      } else {
        baseProductQuery.$or = [
          { sellerId: { $in: nearbySellerIds } },
          { warehouseId: { $in: nearbySellerIds } }
        ];
      }
      baseProductQuery = { $and: [baseProductQuery, getApprovedOrLegacyFilter()] };
    }

    const term = applyTypoCorrection(String(search).trim());
    const regex = new RegExp(term, 'i');

    // Fetch Products (Top 5 exact/starts-with or contains matches)
    const productQuery = { ...baseProductQuery, name: regex };
    const products = await Product.find(productQuery)
      .select('name image mainImage price salePrice stock originalPrice variants')
      .limit(5)
      .lean();

    // Fetch Categories
    const categories = await Category.find({ name: regex, status: "active" })
      .select('name image slug')
      .limit(5)
      .lean();

    // Fetch Brands (Distinct from Products matching query)
    const brands = await Product.distinct("brand", {
      ...baseProductQuery,
      brand: regex
    });

    const formattedProducts = products.map(p => {
        const variant0 = p.variants?.[0];
        const mrp = p.price ?? variant0?.price ?? 0;
        const sale = (p.salePrice && p.salePrice > 0) ? p.salePrice : (variant0?.salePrice && variant0.salePrice > 0 ? variant0.salePrice : mrp);
        return {
            ...p,
            id: p._id,
            image: p.mainImage || (variant0?.images?.[0]) || p.image || p.images?.[0] || "",
            price: mrp,
            salePrice: sale
        };
    });

    return handleResponse(res, 200, "Success", {
      products: formattedProducts,
      categories: categories.map(c => ({ id: c._id, name: c.name, image: c.image, slug: c.slug })),
      brands: brands.slice(0, 5).filter(Boolean)
    });

  } catch (error) {
    return handleResponse(res, 500, error.message);
  }
};

/* ===============================
   RELATED PRODUCTS FOR SEARCH ("Show more")
   Given the ids of the products a search returned, find other nearby
   products that share brand / subcategory / category / name keywords.
================================ */
const RELATED_STOP_WORDS = new Set(["the", "and", "for", "with", "pack", "of", "in", "gm", "kg", "ml", "ltr"]);

export const getRelatedSearchProducts = async (req, res) => {
  try {
    const { ids, search, lat, lng } = req.query;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 30);
    const emptyResult = { items: [] };

    const baseIds = String(ids || "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
      .slice(0, 50);
    if (!baseIds.length) return handleResponse(res, 200, "Success", emptyResult);

    const enforceRadius = isCustomerVisibilityRequest(req);
    const coords = parseCustomerCoordinates({ lat, lng });
    if (enforceRadius && !coords.valid) {
      return handleResponse(res, 200, "Success", emptyResult);
    }

    const matched = await Product.find({ _id: { $in: baseIds } })
      .select("name brand categoryId subcategoryId")
      .lean();
    if (!matched.length) return handleResponse(res, 200, "Success", emptyResult);

    const brands = [...new Set(matched.map((p) => String(p.brand || "").trim()).filter(Boolean))];
    const categoryIds = [...new Set(matched.map((p) => p.categoryId && String(p.categoryId)).filter(Boolean))];
    const subcategoryIds = [...new Set(matched.map((p) => p.subcategoryId && String(p.subcategoryId)).filter(Boolean))];
    const keywords = [
      ...new Set(
        `${search || ""} ${matched[0].name || ""}`
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length >= 3 && !RELATED_STOP_WORDS.has(w) && !/^\d/.test(w)),
      ),
    ].slice(0, 6);

    const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const relatedOr = [];
    if (brands.length) {
      relatedOr.push({ brand: { $in: brands.map((b) => new RegExp(`^${escapeRe(b)}$`, "i")) } });
    }
    if (subcategoryIds.length) relatedOr.push({ subcategoryId: { $in: subcategoryIds } });
    if (categoryIds.length) relatedOr.push({ categoryId: { $in: categoryIds } });
    if (keywords.length) {
      relatedOr.push({ name: new RegExp(keywords.map(escapeRe).join("|"), "i") });
    }
    if (!relatedOr.length) return handleResponse(res, 200, "Success", emptyResult);

    const conditions = [{ _id: { $nin: baseIds } }, { $or: relatedOr }, { status: "active" }];
    if (enforceRadius) {
      const nearbySellerIds = await getNearbySellerIdsForCustomer(coords.lat, coords.lng);
      if (!nearbySellerIds.length) return handleResponse(res, 200, "Success", emptyResult);
      conditions.push({
        $or: [{ sellerId: { $in: nearbySellerIds } }, { warehouseId: { $in: nearbySellerIds } }],
      });
      conditions.push(getApprovedOrLegacyFilter());
    }

    // Over-fetch, then rank in memory by how closely each product relates.
    const candidates = await Product.find({ $and: conditions })
      .select(
        "name slug sku price salePrice stock brand weight mainImage galleryImages headerId categoryId subcategoryId sellerId warehouseId status approvalStatus isFeatured variants tags createdAt",
      )
      .limit(limit * 4)
      .lean();

    const brandSet = new Set(brands.map((b) => b.toLowerCase()));
    const subSet = new Set(subcategoryIds);
    const catSet = new Set(categoryIds);
    const score = (p) => {
      let s = 0;
      if (p.brand && brandSet.has(String(p.brand).trim().toLowerCase())) s += 4;
      if (p.subcategoryId && subSet.has(String(p.subcategoryId))) s += 3;
      if (p.categoryId && catSet.has(String(p.categoryId))) s += 1;
      const name = String(p.name || "").toLowerCase();
      s += keywords.filter((k) => name.includes(k)).length * 0.5;
      if (p.stock > 0) s += 0.25;
      return s;
    };

    const items = candidates
      .map((p) => ({ p, s: score(p) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, limit)
      .map(({ p }) => stripWarehouseOnlyOutput(p));

    return handleResponse(res, 200, "Success", { items });
  } catch (error) {
    return handleResponse(res, 500, error.message);
  }
};
